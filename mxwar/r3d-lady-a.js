/* MOTOCROSS WAR 3D - THE REPORTER, A WOMAN (team A, 2026-12-27; the owner: "Stop making people look like blocks. The interview process, like, it should be a lady standing there interviewing, lady's voice interviewing.").
   A made-up woman of about thirty, a TV reporter in the paddock, made by this file alone (no file loaded, no model downloaded, no likeness of anybody real): dark jeans, leather ankle boots, a fitted plain rain jacket over a light shirt,
   a pass on a cord, a small ear piece, the hair in a pony tail, a hand microphone with a plain flag (no marks of any company).
   THE BODY is one smooth skinned mesh lofted from cross sections measured on a real body of 1.70 m (shoulders 40 cm, chest depth 23, waist 27, hips 35, upper arm 8.5, forearm 7, wrist 5.2, hand 17 long, thigh 17, knee 11, ankle 7,
   head 22 high and 14.5 wide, neck 10.5 wide, inside leg 78): no boxes, no cylinders, no hard joints; the face has eyeballs (white, iris, pupil, a light spot) behind lids that blink, brows, a nose, lips that open with her voice, ears.
   The colours, the folds of the cloth and the soft shade are drawn by code into one sheet (at most 1024 px; 512 on the Fire TV) and into the hair's own sheet.
   createLady({THREE, lite}) -> {root, update(dt, t, st), hand, mic, ownMic, info(), dispose()}; root stands on the ground at the origin and looks along +x; st = {ask, talk, level, go, mouth:[x,y,z], nod} (r3d-interview.js);
   hand = the object the microphone hangs on (her right hand; its +z runs along the microphone toward its head); ownMic = true: she holds her own microphone (the stage then draws none).
   Draw calls: the body (skin, clothes, eyes, microphone, pass), the hair (strands, lashes) and the soft contact shade under her: 3. Triangles: about 13,500 at lite, about 36,000 otherwise. Nothing is allocated in update(). */
const PI=Math.PI, TAU=PI*2, clamp=(x,a,b)=>x<a?a:x>b?b:x, lerp=(a,b,t)=>a+(b-a)*t, sst=(a,b,x)=>{ const t=clamp((x-a)/((b-a)||1e-9),0,1); return t*t*(3-2*t); }, g1=(x,s)=>Math.exp(-0.5*(x*x)/(s*s));
function rng(seed){ let a=seed>>>0||1; return ()=>{ a=(a+0x6D2B79F5)|0; let t=Math.imul(a^a>>>15,1|a); t=(t+Math.imul(t^t>>>7,61|t))^t; return ((t^t>>>14)>>>0)/4294967296; }; }
const V=(x,y,z)=>[x,y,z], add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]], sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]], mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s], dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],
  cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], len=a=>Math.hypot(a[0],a[1],a[2]), nrm=a=>{ const l=len(a)||1; return [a[0]/l,a[1]/l,a[2]/l]; }, mix3=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];
const tick=()=>new Promise(r=>setTimeout(r,0));   /* (the building is sliced: the race's frames go on between the parts) */

/* ================= THE SKELETON (bind pose: every bone turned as the world, only moved) ================= */
const BONES=[];   /* [name, parent, x, y, z] */
const HO=[-0.012,1.600,0];   /* the head's own space: its origin at the height of the pupils, x = 0 at the ear holes; world = HO + p */
const EYE_X=0.0655, EYE_Z=0.0305, EYE_R=0.0119, LID_R=0.0134;
function skel(){
  const B=[], at={}; const b=(n,p,x,y,z)=>{ at[n]=B.length; B.push([n,p,x,y,z]); };
  b("root",null,0,0,0); b("hips","root",-0.010,0.955,0); b("spine1","hips",-0.018,1.065,0); b("spine2","spine1",-0.024,1.205,0); b("neck","spine2",-0.030,1.418,0); b("head","neck",-0.022,1.535,0);
  b("jaw","head",HO[0]+0.010,HO[1]-0.024,0);
  for(const s of [-1,1]){ const k=s<0?"L":"R"; b("eye"+k,"head",HO[0]+EYE_X,HO[1],s*EYE_Z); b("lidU"+k,"head",HO[0]+EYE_X,HO[1],s*EYE_Z); b("lidD"+k,"head",HO[0]+EYE_X,HO[1],s*EYE_Z); }
  for(const s of [-1,1]){ const k=s<0?"L":"R"; b("clav"+k,"spine2",-0.006,1.405,s*0.022); b("arm"+k,"clav"+k,-0.020,1.365,s*0.158); }
  b("foreL","armL",-0.030,1.073,-0.186); b("handL","foreL",0.002,0.842,-0.186);
  b("foreR","armR",0.048,1.090,0.178); b("handR","foreR",0.252,1.168,0.150);
  for(const s of [-1,1]){ const k=s<0?"L":"R"; b("thigh"+k,"hips",-0.005,0.875,s*0.085); b("shin"+k,"thigh"+k,0.000,0.480,s*0.090); b("foot"+k,"shin"+k,-0.015,0.095,s*0.092); }
  b("pony0","head",HO[0]-0.096,HO[1]+0.040,0); b("pony1","pony0",HO[0]-0.118,HO[1]-0.040,0); b("pony2","pony1",HO[0]-0.122,HO[1]-0.130,0);
  b("card","hips",0.070,0.948,-0.112);
  return {B,at};
}
const SK=skel(), BI=SK.at;

/* ================= THE BUILDER ================= */
function Build(){ return {p:[],n:[],uv:[],si:[],sw:[],m:[],ix:[]}; }
function wts(list){ const a=list.filter(q=>q[1]>1e-4).sort((x,y)=>y[1]-x[1]).slice(0,4); let s=0; for(const q of a) s+=q[1]; if(s<=0) return [[BI.root,1]]; return a.map(q=>[q[0],q[1]/s]); }
function vert(B,p,n,uv,W,m){ const i=B.p.length/3; B.p.push(p[0],p[1],p[2]); B.n.push(n[0],n[1],n[2]); B.uv.push(uv[0],uv[1]); const w=wts(W); for(let k=0;k<4;k++){ B.si.push(w[k]?w[k][0]:0); B.sw.push(w[k]?w[k][1]:0); } B.m.push(m?m[0]:0,m?m[1]:0); return i; }
function tri(B,a,b,c,ref){ /* winding from the normals: front faces counter-clockwise */
  const P=B.p, pa=[P[a*3],P[a*3+1],P[a*3+2]], pb=[P[b*3],P[b*3+1],P[b*3+2]], pc=[P[c*3],P[c*3+1],P[c*3+2]], g=cross(sub(pb,pa),sub(pc,pa)), N=B.n, nn=[N[a*3]+N[b*3]+N[c*3],N[a*3+1]+N[b*3+1]+N[c*3+1],N[a*3+2]+N[b*3+2]+N[c*3+2]];
  if(dot(g,ref||nn)>=0) B.ix.push(a,b,c); else B.ix.push(a,c,b); }
/* a grid of R rows and C columns (cyclic: column C-1 joins column 0); P[r*C+c]; normals from the grid itself, turned outward by out(p) (a direction that points out) */
function gridNormals(P,R,C,cyc,out,pin){
  const N=new Array(R*C);
  for(let r=0;r<R;r++) for(let c=0;c<C;c++){
    const cm=cyc?(c+C-1)%C:Math.max(0,c-1), cp=cyc?(c+1)%C:Math.min(C-1,c+1), rm=Math.max(0,r-1), rp=Math.min(R-1,r+1);
    let du=sub(P[r*C+cp],P[r*C+cm]), dv=sub(P[rp*C+c],P[rm*C+c]);
    if(len(du)<1e-7){ const r2=r>0?r-1:r+1; du=sub(P[r2*C+cp],P[r2*C+cm]); }
    if(len(dv)<1e-7) dv=[0,1,0];
    let n=nrm(cross(du,dv)); const o=out(P[r*C+c],r,c); if(dot(n,o)<0) n=mul(n,-1); N[r*C+c]=n; }
  if(pin) pin(N);
  return N; }
/* emit a grid: o = {R, C, cyc, P (positions), N (normals) | out, uv(r,c) (c may be C for the seam), w(r,c,p), m(r,c,p), split:{r, test(c), wU(c,p), wD(c,p)}, skipQuad(r,c)} */
function emitGrid(B,o){
  const {R,C,cyc,P}=o, N=o.N||gridNormals(P,R,C,cyc,o.out), Cn=cyc?C+1:C, id=new Int32Array(R*Cn), idD=o.split?new Int32Array(Cn).fill(-1):null;
  for(let r=0;r<R;r++) for(let c=0;c<Cn;c++){ const cc=c%C, p=P[r*C+cc], n=N[r*C+cc], uv=o.uv(r,c), m=o.m?o.m(r,cc,p):null;
    if(o.split&&r===o.split.r&&o.split.test(cc)){ id[r*Cn+c]=vert(B,o.split.pU?o.split.pU(cc,p):p,n,uv,o.split.wU(cc,p),m); idD[c]=vert(B,o.split.pD?o.split.pD(cc,p):p,n,o.split.uvD?o.split.uvD(r,c):uv,o.split.wD(cc,p),m); }
    else id[r*Cn+c]=vert(B,p,n,uv,o.w(r,cc,p),m); }
  for(let r=0;r<R-1;r++) for(let c=0;c<Cn-1;c++){ if(o.skipQuad&&o.skipQuad(r,c%C)) continue;
    let a=id[r*Cn+c], b=id[r*Cn+c+1], d=id[(r+1)*Cn+c], e=id[(r+1)*Cn+c+1];
    if(o.split&&r===o.split.r){ if(idD[c]>=0) a=idD[c]; if(idD[c+1]>=0) b=idD[c+1]; }   /* (the row of the lips: the quads under it take the lower copies) */
    /* the quad is cut along the diagonal whose ends turn the least (a twisted quad cut the other way shows as stripes in the light) */
    const Nn=B.n, ndot=(i,j)=>Nn[i*3]*Nn[j*3]+Nn[i*3+1]*Nn[j*3+1]+Nn[i*3+2]*Nn[j*3+2];
    if(ndot(a,e)+1e-4>=ndot(b,d)){ tri(B,a,b,e); tri(B,a,e,d); } else { tri(B,a,b,d); tri(B,b,e,d); } }
  return id; }

/* ================= THE ATLAS (one sheet for the body; regions in 0..1, y down, flipY off) ================= */
const RG={ face:[0,0,0.5,0.5], torso:[0.5,0,0.5,0.25], sleeve:[0.5,0.25,0.5,0.125], jeans:[0.5,0.375,0.5,0.125], hand:[0,0.5,0.25,0.125], boot:[0.25,0.5,0.125,0.125],
  eye:[0.375,0.5,0.0625,0.0625], lid:[0.4375,0.5,0.0625,0.0625], ear:[0.375,0.5625,0.0625,0.0625], mouth:[0.4375,0.5625,0.0625,0.0625], card:[0.5,0.5,0.125,0.1875], mic:[0.625,0.5,0.125,0.125],
  cord:[0.75,0.5,0.25,0.03125], collar:[0.75,0.53125,0.25,0.0625], neckc:[0.75,0.59375,0.25,0.03125], piece:[0.625,0.625,0.0625,0.0625] };
const WRAP={torso:1,sleeve:1,jeans:1}, GUT=0.03;   /* the cloth that goes round: a margin of itself at both ends of its region (no bleed at its seam) */
const ruv=(k,u,v)=>{ const r=RG[k]; if(WRAP[k]) u=GUT+(1-2*GUT)*clamp(u,0,1); return [r[0]+r[2]*clamp(u,0,1),r[1]+r[3]*clamp(v,0,1)]; };

/* ================= THE HEAD ================= */
/* the base cross sections of the head (no nose, no lips): y (head space), F front, W half width, B back, n squareness */
const HT=[[0.1125,0.004,0.004,0.004,2.0],[0.108,0.030,0.032,0.040,2.0],[0.100,0.052,0.050,0.066,2.05],[0.088,0.070,0.063,0.084,2.15],[0.070,0.082,0.0700,0.094,2.2],[0.050,0.088,0.0730,0.098,2.25],
  [0.030,0.091,0.0735,0.0985,2.3],[0.016,0.092,0.0728,0.097,2.35],[0.000,0.088,0.0712,0.093,2.4],[-0.016,0.089,0.0690,0.088,2.4],[-0.032,0.090,0.0648,0.081,2.25],[-0.048,0.090,0.0610,0.074,2.30],
  [-0.062,0.089,0.0552,0.068,2.30],[-0.076,0.086,0.0478,0.064,2.25],[-0.090,0.082,0.0402,0.062,2.10],[-0.100,0.077,0.0338,0.062,2.0],[-0.108,0.070,0.0276,0.062,1.95],[-0.116,0.058,0.0200,0.062,1.9],[-0.130,0.040,0.010,0.062,1.9],[-0.185,0.030,0.008,0.062,1.9]];
/* the neck: a tube up into the head; below the line of the jaw the head is the neck */
const NT=[[0.020,0.040,0.0490,0.064,2.0],[-0.060,0.040,0.0492,0.061,2.0],[-0.110,0.0415,0.0495,0.059,2.0],[-0.140,0.0425,0.0500,0.059,2.0],[-0.165,0.0440,0.0510,0.060,2.0],[-0.185,0.0450,0.0525,0.062,2.0]];
function spl(T,y,k){ /* Catmull-Rom through the table (y falling) */
  let i=0; while(i<T.length-2&&y<T[i+1][0]) i++; const a=T[Math.max(0,i-1)], b=T[i], c=T[i+1], d=T[Math.min(T.length-1,i+2)], u=clamp((b[0]-y)/((b[0]-c[0])||1e-9),0,1), u2=u*u, u3=u2*u;
  return 0.5*((2*b[k])+(-a[k]+c[k])*u+(2*a[k]-5*b[k]+4*c[k]-d[k])*u2+(-a[k]+3*b[k]-3*c[k]+d[k])*u3); }
function secAt(y){ return {F:spl(HT,y,1),W:spl(HT,y,2),B:spl(HT,y,3),n:spl(HT,y,4)}; }
function neckAt(y){ return {F:spl(NT,y,1),W:spl(NT,y,2),B:spl(NT,y,3),n:spl(NT,y,4)}; }
/* the line of the jaw (y by the angle round the head): low at the chin, rising to the angle of the jaw under the ear, the base of the skull behind */
const JL=[[0,-0.1065],[0.35,-0.1005],[0.78,-0.0880],[1.22,-0.0750],[1.48,-0.0680],[1.75,-0.0560],[2.27,-0.0430],[PI,-0.0400]];
function jawLine(th){ return spl2(JL,Math.abs(th),1); }
/* a point of the base section at angle th (0 = forward, +pi/2 = her right, +z) and its horizontal normal */
function secPt(S,th){ const c=Math.cos(th), s=Math.sin(th), e=2/S.n, x=(c>=0?S.F:S.B)*Math.sign(c)*Math.pow(Math.abs(c),e), z=S.W*Math.sign(s)*Math.pow(Math.abs(s),e);
  /* the normal of the superellipse |x/a|^n+|z/b|^n=1: (sign(x)|x/a|^(n-1)/a, sign(z)|z/b|^(n-1)/b) */
  const a=(c>=0?S.F:S.B), b=S.W, nx=Math.sign(x)*Math.pow(Math.abs(x/a),S.n-1)/a, nz=Math.sign(z)*Math.pow(Math.abs(z/b),S.n-1)/b, l=Math.hypot(nx,nz)||1; return [x,z,nx/l,nz/l]; }
/* the head's base surface at (y, th): the skull and the face above the line of the jaw, the neck below it; -> [x, z, nx, nz, face] */
function headBase(y,th,Sf,Sn){ Sf=Sf||secAt(y); Sn=Sn||neckAt(y); const f=secPt(Sf,th), n=secPt(Sn,th), j=jawLine(th), b=sst(j-0.017,j+0.0025,y);
  let nx=lerp(n[2],f[2],b), nz=lerp(n[3],f[3],b); const l=Math.hypot(nx,nz)||1; return [lerp(n[0],f[0],b),lerp(n[1],f[1],b),nx/l,nz/l,b]; }
const LIPY=-0.0715, MOUTHW=0.0232;
const SKIN=[222,174,150];   /* her skin: fair, warm */
/* the face's own relief: displacement along the section's normal (m), by height y and the side distance z (head space) */
function relief(y,z,x0,th){
  const az=Math.abs(z), front=sst(0.05,0.55,Math.cos(th));
  if(front<=0) return 0;
  let d=0;
  d+=0.0022*g1(y-0.017,0.0085)*g1(z,0.048);                                   /* brow ridge */
  d-=0.0010*g1(y-0.004,0.004)*g1(z,0.006);                                    /* the nasion's dip */
  d-=0.0085*g1(y-0.0005,0.0120)*g1(az-EYE_Z,0.0170);                          /* eye sockets */
  d-=0.0005*g1(y+0.013,0.0045)*g1(az-0.026,0.010);                            /* the soft fold under the eye */
  d+=0.0048*g1(y+0.024,0.0170)*g1(az-0.041,0.0190)+0.0034*g1(y+0.046,0.018)*g1(az-0.046,0.018);   /* cheeks (and their fullness lower down: the far side is not a flat plane) */
  d+=0.0030*g1(y+0.008,0.0100)*g1(az-0.054,0.0130);                           /* cheek bones */
  d-=0.0010*g1(y-0.026,0.014)*g1(az-0.066,0.010);                             /* temples */
  /* the nose */
  const yn=noseY(y);
  if(yn<0.006&&yn>-0.056){ const P=spl(NOSEP,yn,1), w=spl(NOSEP,yn,2), u=az/w; if(u<1) d+=P*Math.pow(1-u*u,1.35);
    const al=0.0044*g1(yn+0.0435,0.0050)*g1(az-0.0118,0.0042); d+=al; d-=0.0010*g1(yn+0.0400,0.0026)*g1(az-0.0090,0.0018); }   /* the wings; the groove above them */
  d-=0.0010*g1(yn+0.0470,0.0022)*g1(az-0.0058,0.0024);                        /* the nostrils' openings (from below) */
  /* the mouth: philtrum, lips, corners, the fold under the lower lip, the chin */
  d+=0.0011*g1(az-0.0042,0.0016)*sst(-0.047,-0.052,y)*sst(-0.066,-0.061,y); d-=0.0006*g1(z,0.002)*sst(-0.047,-0.051,y)*sst(-0.066,-0.062,y);
  const mw=MOUTHW;
  if(az<mw*1.25){ const q=clamp(az/mw,0,1.2), ce=Math.pow(Math.max(0,1-q*q),0.90);
    const ytop=-0.0605-0.0018*g1(z,0.0028)+0.0012*g1(az-0.0058,0.0024);   /* (the bow of the upper lip) */
    d+=0.0026*ce*sst(ytop+0.0012,ytop-0.0026,y)*sst(LIPY-0.0004,LIPY+0.0030,y);
    d+=0.0032*Math.pow(Math.max(0,1-Math.pow(az/(mw*0.95),2)),0.95)*sst(LIPY+0.0004,LIPY-0.0030,y)*sst(-0.0848,-0.0795,y);
    d-=0.0014*g1(y-LIPY,0.0009)*ce; }
  d-=0.0016*g1(y-LIPY,0.0030)*g1(az-(MOUTHW+0.0017),0.0028);                           /* the corners */
  d-=0.0004*g1(y+0.050-(az-0.020)*0.9,0.0022)*sst(0.016,0.022,az)*sst(0.034,0.028,az)*sst(-0.074,-0.068,y);   /* the soft line from the nose to the corners */
  d-=0.0026*g1(y+0.0885,0.0036)*g1(z,0.016);                                  /* the fold under the lower lip */
  d+=0.0050*g1(y+0.1000,0.0085)*g1(z,0.0135);                                 /* the chin */
  d+=0.0006*g1(y+0.083,0.010)*g1(az-0.045,0.010);                             /* the jaw */
  return d*front; }
function noseY(y){ return y>=0.006?y:0.006+(y-0.006)/0.92; }   /* (the nose is 0.92 of its table's length) */
const NOSEP=[[0.006,0,0.0060],[0.000,0.0010,0.0060],[-0.008,0.0036,0.0055],[-0.018,0.0072,0.0055],[-0.028,0.0113,0.0060],[-0.036,0.0156,0.0072],[-0.0405,0.0180,0.0085],[-0.0445,0.0158,0.0094],[-0.0480,0.0090,0.0096],[-0.0510,0.0026,0.0092],[-0.0560,0,0.0088]];
/* the eye openings: the skin inside is pushed far back (the eyeball and the lids are drawn there) */
function eyePush(y,z){ const s=z<0?-1:1, dz=z-s*EYE_Z, q=Math.sqrt(Math.pow(dz/0.0150,2)+Math.pow(y/0.0112,2)); return 1-sst(0.72,1.0,q); }
/* the hair line: above it the scalp is the hair's (dark), the cap of the hair covers it */
const HLT=[[0,0.059],[0.30,0.0605],[0.55,0.0640],[0.80,0.0580],[1.02,0.045],[1.17,0.029],[1.28,0.016],[1.37,0.006],[1.44,0.012],[1.52,0.032],[1.62,0.035],[1.80,0.035],[1.93,0.027],[2.02,-0.010],[2.14,-0.045],[2.50,-0.062],[PI,-0.070]];   /* (the ear spans 1.49..1.95: the line goes over it) */
function hairLine(th){ return spl2(HLT,Math.abs(th),1); }

function buildHead(B,Q){
  /* columns: dense over the face */
  const C=Q.hc, cols=[]; { const N=2000, dens=th=>0.55+3.2*g1(th,0.55)+0.9*g1(Math.abs(th)-0.53,0.18), cdf=[0]; for(let i=1;i<=N;i++){ const th=-PI+TAU*(i-0.5)/N; cdf.push(cdf[i-1]+dens(th)); }
    for(let c=0;c<C;c++){ const tgt=(c/C)*cdf[N]; let i=0; while(i<N&&cdf[i+1]<tgt) i++; const f=(tgt-cdf[i])/((cdf[i+1]-cdf[i])||1); cols.push(-PI+TAU*(i+f)/N); } }
  /* shift so that the middle of the face is a column */
  { let k=0,b=9; cols.forEach((t,i)=>{ if(Math.abs(t)<b){ b=Math.abs(t); k=i; } }); const d=cols[k]; for(let i=0;i<C;i++) cols[i]-=d; }
  /* rows: sparse on the skull, dense on the face, the lips' row exact */
  const rows=[]; { const sp=y=>y>0.040?Q.hsTop:y>-0.118?Q.hsFace:Q.hsNeck; let y=0.1125; while(y>-0.185){ rows.push(y); y-=sp(y); } rows.push(-0.185);
    let k=0,b=9; rows.forEach((v,i)=>{ if(Math.abs(v-LIPY)<b){ b=Math.abs(v-LIPY); k=i; } }); rows[k]=LIPY; }
  const R=rows.length, P=new Array(R*C), S=rows.map(secAt), SN=rows.map(neckAt), BQ=new Array(R*C);
  for(let r=0;r<R;r++){ const y=rows[r];
    for(let c=0;c<C;c++){ const th=cols[c], q=headBase(y,th,S[r],SN[r]); BQ[r*C+c]=q; let x=q[0], z=q[1]; const d=relief(y,z,x,th)*q[4], ep=Math.abs(th)<1.2?eyePush(y,z):0;
      x+=q[2]*d; z+=q[3]*d; x-=ep*0.0175;
      if(y<-0.075&&q[4]<0.5){ const lx=lerp(0.010,0.092,clamp((y+0.185)/0.13,0,1)), dx=Math.abs(th)*0.05-lx, nk=(0.0026*g1(dx,0.008)-0.0016*g1(dx+0.016,0.006)*sst(-0.12,-0.17,y))*(1-q[4]*2)*sst(-0.075,-0.095,y); x+=q[2]*nk; z+=q[3]*nk; }
      const azq=Math.abs(q[1]), smile=Math.cos(th)>0.4?0.0011*sst(0.008,0.024,azq)*(1-sst(0.032,0.044,azq))*g1(y-LIPY,0.0075):0;   /* a light smile: the corners of the mouth a little up */
      P[r*C+c]=[HO[0]+x,HO[1]+y+smile,HO[2]+z]; } }
  const N=gridNormals(P,R,C,true,(p)=>[p[0]-HO[0]+0.01,0.25*(p[1]-HO[1]),p[2]]);
  const ri=rows.findIndex(v=>v===LIPY), th0=cols;
  const jawW=(r,c)=>{ const y=rows[r], th=cols[c], a=Math.abs(th); const q=BQ[r*C+c], az=Math.abs(q[1]); const inM=1-sst(0.020,0.031,az);
    const out=sst(LIPY+0.006,LIPY-0.012,y), down=lerp(0.25,1,q[4]), side=1-sst(0.95,1.45,a); return clamp(lerp(out,y<LIPY?1:0,inM)*down*side,0,1); };
  const W=(r,c,p)=>{ const y=rows[r]; const j=jawW(r,c); const hn=sst(-0.112,-0.150,y), ns=sst(-0.150,-0.185,y); const head=1-hn;
    return [[BI.head,head*(1-j)],[BI.jaw,head*j],[BI.neck,hn*(1-ns)],[BI.spine2,hn*ns]]; };
  const mat=(r,c,p)=>{ const y=rows[r]; return [y>hairLine(cols[c])+0.004?0.2:1, lipG(y,Math.abs(BQ[r*C+c][1]),cols[c])]; };
  function lipG(y,az,th){ if(Math.cos(th)<0.6) return 0.16; if(az<0.014&&y>-0.05&&y<-0.02) return 0.30; if(az<0.035&&y>0.025&&y<0.06) return 0.26; const l=az<MOUTHW*1.1&&y<-0.060&&y>-0.084?0.26:0.16; return l; }
  emitGrid(B,{R,C,cyc:true,P,N,uv:(r,c)=>ruv("face",c/C,r/(R-1)),w:W,m:mat,
    split:{r:ri,test:c=>{ const az=Math.abs(BQ[ri*C+c][1]); return Math.cos(cols[c])>0.5&&az<MOUTHW*1.02; },wU:(c,p)=>[[BI.head,1]],wD:(c,p)=>[[BI.jaw,1]],
      pU:(c,p)=>{ const az=Math.abs(BQ[ri*C+c][1]), k=Math.max(0,1-Math.pow(az/MOUTHW,2)); return [p[0]+0.0003*k,p[1]+0.00025*k,p[2]]; }, pD:(c,p)=>{ const az=Math.abs(BQ[ri*C+c][1]), k=Math.max(0,1-Math.pow(az/MOUTHW,2)); return [p[0]-0.0002*k,p[1]-0.00025*k,p[2]]; }}});
  return {rows,cols,S,R,C}; }

/* the eyeballs: spheres with the cornea's bulge; uv = a straight look along the eye (the iris is a circle in the middle of its tile) */
function buildEyes(B,Q){
  for(const s of [-1,1]){ const k=s<0?"L":"R", c=[HO[0]+EYE_X,HO[1],s*EYE_Z], R=Q.eyeR, C=Q.eyeC, P=[], uv=[];
    for(let r=0;r<R;r++){ const pol=(r/(R-1))*PI*0.62; for(let cc=0;cc<C;cc++){ const az=cc/C*TAU, d=[Math.cos(pol),Math.sin(pol)*Math.sin(az),Math.sin(pol)*Math.cos(az)*s];
      const bulge=0.00085*Math.pow(Math.max(0,1-pol/0.52),1.6), rr=EYE_R+bulge; P.push(add(c,mul(d,rr))); } }
    const N=[]; for(let r=0;r<R;r++) for(let cc=0;cc<C;cc++){ const p=P[r*C+cc]; let n=nrm(sub(p,c)); if(r===0) n=[1,0,0]; N.push(n); }
    /* (the normals of the cornea lean with its bulge) */
    for(let r=1;r<R-1;r++) for(let cc=0;cc<C;cc++){ const a=P[(r-1)*C+cc], b=P[(r+1)*C+cc], d1=sub(b,a), q=P[r*C+(cc+1)%C], q2=P[r*C+(cc+C-1)%C], d2=sub(q,q2); let n=nrm(cross(d1,d2)); if(dot(n,sub(P[r*C+cc],c))<0) n=mul(n,-1); N[r*C+cc]=n; }
    emitGrid(B,{R,C,cyc:true,P,N,uv:(r,cc)=>{ const p=P[r*C+(cc%C)], d=nrm(sub(p,c)); return ruv("eye",0.5+0.49*d[2]*s,0.5-0.49*d[1]); },w:()=>[[BI["eye"+k],1]],m:()=>[1,1]}); } }
/* the lids: thin shells round the eyeball; the upper one moves (blink), the lower a little; the margin is the almond of the opening */
function lidMargin(al,up,s){ const tilt=0.050*clamp(al/1.30,-1,1); return up?(0.355*Math.pow(Math.max(0,1-Math.pow(al/1.33,2)),0.55)+tilt):(-0.385*Math.pow(Math.max(0,1-Math.pow(al/1.33,2)),0.70)+tilt); }
function buildLids(B,Q){
  for(const s of [-1,1]) for(const up of [true,false]){ const k=s<0?"L":"R", c=[HO[0]+EYE_X,HO[1],s*EYE_Z], C=Q.lidC, R=Q.lidR, P=[], meta=[];
    for(let r=0;r<R;r++){ const t=r/(R-1); for(let cc=0;cc<C;cc++){ const al=lerp(-1.62,1.62,cc/(C-1)), bm=lidMargin(al,up,s), be=up?lerp(bm,1.40,Math.pow(t,0.9)):lerp(bm,-1.25,Math.pow(t,0.9));
        /* the margin row is the lid's edge: it turns in toward the eyeball (its thickness) */
        let rad=LID_R; if(r===0) rad=EYE_R+0.0004;
        const d=[Math.cos(be)*Math.cos(al),Math.sin(be),Math.cos(be)*Math.sin(al)*s]; P.push(add(c,mul(d,rad))); meta.push([t,al,be]); } }
    /* row 0 (on the eyeball) then row 1 at the same angle on the lid's outer shell: the margin's face */
    const P2=[]; for(let cc=0;cc<C;cc++) P2.push(P[cc]); for(let cc=0;cc<C;cc++){ const m=meta[cc], d=[Math.cos(m[2])*Math.cos(m[1]),Math.sin(m[2]),Math.cos(m[2])*Math.sin(m[1])*s]; P2.push(add(c,mul(d,LID_R))); }
    for(let r=1;r<R;r++) for(let cc=0;cc<C;cc++) P2.push(P[r*C+cc]);
    const R2=R+1, N=gridNormals(P2,R2,C,false,(p)=>sub(p,c));
    for(let cc=0;cc<C;cc++){ const m=meta[cc], d=[Math.cos(m[2])*Math.cos(m[1]),Math.sin(m[2]),Math.cos(m[2])*Math.sin(m[1])*s]; N[cc]=nrm(add(mul(d,0.3),[0,up?-1:1,0])); N[C+cc]=nrm(add(d,[0,up?-0.5:0.5,0])); }
    const bn=BI[(up?"lidU":"lidD")+k];
    emitGrid(B,{R:R2,C,cyc:false,P:P2,N,uv:(r,cc)=>ruv("lid",cc/(C-1),up?(r===0?0.02:r===1?0.06:0.06+0.44*(r-1)/(R-1)):(1-(r===0?0.02:r===1?0.06:0.06+0.44*(r-1)/(R-1)))),
      w:(r,cc)=>{ const t=r<=1?0:(r-1)/(R-1), ww=1-sst(0.15,0.95,t); return [[bn,ww],[BI.head,1-ww]]; },m:(r)=>[1,r<=1?0.5:0.25]}); } }
/* the inside of the mouth: a dark pocket behind the lips, the upper teeth's edge */
function buildMouth(B,Q){ const c=[HO[0]+0.080,HO[1]+LIPY+0.001,0], R=8, C=14, P=[];
  for(let r=0;r<R;r++){ const v=r/(R-1), ph=lerp(0.5*PI,-0.5*PI,v); for(let cc=0;cc<C;cc++){ const az=cc/C*TAU; P.push(add(c,[0.0115*Math.cos(ph)*Math.cos(az)-0.002,0.0105*Math.sin(ph),0.0215*Math.cos(ph)*Math.sin(az)])); } }
  emitGrid(B,{R,C,cyc:true,P,out:p=>sub(c,p),uv:(r,cc)=>ruv("mouth",(cc%C)/C,r/(R-1)),w:(r)=>r<R/2?[[BI.head,1]]:[[BI.jaw,1]],m:()=>[0,0.3]}); }
/* the ears: a shell with the rim, the hollow and the lobe; the back closes onto the head */
function buildEars(B,Q){
  for(const s of [-1,1]){ const R=Q.earR, C=Q.earC, P=[], UV=[];
    const ctr=[HO[0]-0.011,HO[1]-0.004,s*0.0705];
    for(let r=0;r<R;r++){ const t=r/(R-1); for(let cc=0;cc<C;cc++){ const a=cc/C*TAU;
        /* the outline: taller than wide, the top wider than the lobe */
        const ox=Math.cos(a), oy=Math.sin(a), hy=oy>0?0.0286:0.0304, hx=(oy>0?0.0162:0.0126)*(oy<-0.6?lerp(1,0.80,(-oy-0.6)/0.4):1);
        let px, py, h;
        if(t<0.5){ const q=t/0.5, rr=1-0.62*q, sh=sst(0.25,1.0,q); px=ox*hx*rr+0.0050*sh; py=oy*hy*rr-0.0045*sh;   /* the front: rim (helix) -> hollow (concha), the hollow sits forward and low */
          const lobe=sst(-0.45,-0.75,oy), back=sst(0.55,-0.10,ox), rim=g1(q-0.09,0.08)*0.0034*(1-lobe)*(1-0.6*sst(0.35,0.9,ox)*sst(0.25,-0.4,oy)), scapha=-g1(q-0.26,0.07)*0.0012*(1-lobe)*back;
          const anti=g1(q-0.46,0.11)*0.0026*(1-lobe)*Math.max(back,0.35*sst(0.2,0.7,oy)), bowl=-sst(0.58,1.0,q)*0.0048*(1-0.7*lobe), trag=g1(q-0.62,0.10)*0.0022*sst(0.45,0.85,ox)*g1(oy+0.15,0.30);
          h=0.0032+rim+scapha+anti+bowl+trag+0.0012*lobe; }
        else { const q=(t-0.5)/0.5, rr=lerp(1.0,0.55,q); px=ox*hx*rr; py=oy*hy*rr; h=lerp(0.0028,-0.0080,Math.pow(q,0.8)); }   /* the back, down to the head */
        if(t>=0.5&&r===R-1) h=-0.010;
        /* the ear plane: turned back 12 degrees, its back edge stands off the head */
        const lx=px*Math.cos(0.21)-py*Math.sin(0.21)*0.0, ly=py, stand=0.006+0.010*sst(-0.4,1.0,-ox*0.7+oy*0.3);
        P.push([ctr[0]+lx-0.005*Math.max(0,oy),ctr[1]+ly,ctr[2]+s*(h+stand*(t<0.5?1:1-((t-0.5)/0.5)))]); UV.push([0.5+0.48*ox*(t<0.5?1-0.9*t/0.5:0.1),0.5-0.48*oy*(t<0.5?1-0.9*t/0.5:0.1)]); } }
    const N=gridNormals(P,R,C,true,(p,r)=>r<R/2?[0,0,s]:[0,0,-s]);
    emitGrid(B,{R,C,cyc:true,P,N,uv:(r,cc)=>{ const q=UV[r*C+(cc%C)]; return ruv("ear",q[0],q[1]); },w:()=>[[BI.head,1]],m:()=>[1,0.08]}); } }

/* ================= THE BODY (jacket, shirt, jeans, boots, hands) ================= */
/* the torso: rows of [y, W, F, B, n, x of the middle]; the shoulders are a curve from the chest to the neck line */
const TT=[[0.808,0.050,0.028,0.042,2.0,-0.004],[0.828,0.136,0.058,0.112,2.2,-0.006],[0.858,0.166,0.076,0.128,2.25,-0.008],[0.900,0.176,0.087,0.134,2.3,-0.010],[0.950,0.169,0.083,0.122,2.3,-0.012],
  [1.000,0.150,0.078,0.096,2.2,-0.014],[1.060,0.130,0.078,0.078,2.15,-0.016],[1.120,0.136,0.086,0.082,2.15,-0.018],[1.180,0.144,0.098,0.090,2.15,-0.020],[1.240,0.152,0.112,0.096,2.2,-0.022],[1.290,0.154,0.108,0.098,2.3,-0.024],[1.330,0.152,0.098,0.097,2.45,-0.026]];
const HEM=0.990;   /* the top of the jeans' waistband: the top is tucked in here */
function torsoRing(y,th){ const W=spl2(TT,y,1), F=spl2(TT,y,2), Bk=spl2(TT,y,3), n=spl2(TT,y,4), cx=spl2(TT,y,5); const q=secPt({F,W,B:Bk,n},th); let x=q[0]+cx, z=q[1];
  /* the bust: two full rounds; below the neckline the top goes straight across from one to the other */
  const az=Math.abs(z), fr=sst(0.0,0.45,Math.cos(th));
  if(fr>0){ const yb=1.232, fy=y>=yb?Math.pow(sst(1.350,yb,y),1.25):Math.pow(Math.max(0,1-Math.pow((yb-y)/0.077,2)),0.7);
    let g=Math.pow(Math.max(0,1-Math.pow((az-0.078)/0.070,2)),0.8); const cov=1-sst(VTOP-0.012,VTOP+0.018,y); if(az<0.078) g=lerp(g,1-0.18*(1-az/0.078),cov);
    const bu=0.055*fy*g*fr; x+=q[2]*bu; z+=q[3]*bu; }
  /* the seat: two full rounds in the jeans */
  { const bk=sst(0.0,0.5,-Math.cos(th)); if(bk>0){ const yg=0.886, gy=y>=yg?Math.pow(sst(1.010,yg,y),1.3):Math.pow(Math.max(0,1-Math.pow((yg-y)/0.086,2)),0.6), gz=Math.pow(Math.max(0,1-Math.pow((az-0.052)/0.064,2)),0.7), gl=0.026*gy*gz*bk; x+=q[2]*gl; z+=q[3]*gl; } }
  /* the waistband stands a little proud, the top blouses a little over it */
  const jk=0.0012*sst(HEM-0.040,HEM-0.036,y)*(1-sst(HEM-0.0015,HEM+0.0005,y))+0.0018*g1(y-(HEM+0.008),0.007); x+=q[2]*jk; z+=q[3]*jk;
  const sb=0.005*g1(y-1.27,0.05)*g1(az-0.07,0.03)*sst(0.0,0.4,-Math.cos(th)); x+=q[2]*sb; z+=q[3]*sb;
  return [x,y,z]; }
function spl2(T,y,k){ let i=0; while(i<T.length-2&&y>T[i+1][0]) i++; const a=T[Math.max(0,i-1)], b=T[i], c=T[i+1], d=T[Math.min(T.length-1,i+2)], u=clamp((y-b[0])/((c[0]-b[0])||1e-9),0,1), u2=u*u, u3=u2*u;
  return 0.5*((2*b[k])+(-a[k]+c[k])*u+(2*a[k]-5*b[k]+4*c[k]-d[k])*u2+(-a[k]+3*b[k]-3*c[k]+d[k])*u3); }
function neckRing(th){ const c=Math.cos(th), s=Math.sin(th); return [-0.012+(c>0?0.030:0.056)*c,1.437+0.003*Math.abs(c),0.048*s]; }   /* (inside the neck: the neck's skin goes on over it) */
function shoulderCtl(th){ const c=Math.cos(th), s=Math.sin(th), as=Math.abs(s); return [-0.026+(c>0?0.074:0.106)*c,1.398+0.010*s*s-0.006*c,Math.sign(s)*0.200*Math.pow(as,0.75)]; }
const VTOP=1.262;   /* the top's neckline: a V from the base of the neck down to here */
/* the neckline: < 0 inside it (skin: the V, the cleavage, the base of the neck), the distance to its edge (m) */
function necklineD(x,y,z){ const az=Math.abs(z), vz=y>VTOP?0.074*Math.pow(clamp((y-VTOP)/(1.405-VTOP),0,1),0.9):-0.01, dV=x>-0.02&&y<1.45?az-vz:1, dx=x+0.012, ro=Math.hypot(dx/(dx>0?0.072:0.084),z/0.080), dN=Math.max((ro-1)*0.075,1.33-y); return Math.min(dV,dN); }
/* a point of the torso's surface by its row height (above 1.33: the shoulders' curve to the neck) and angle */
function topPoint(yy,th){ if(yy<=1.330) return torsoRing(yy,th); const s=(yy-1.330)/0.090, A=torsoRing(1.330,th), Cc=shoulderCtl(th), Nk=neckRing(th), a=(1-s)*(1-s), b=2*s*(1-s), d=s*s; return [a*A[0]+b*Cc[0]+d*Nk[0],a*A[1]+b*Cc[1]+d*Nk[1],a*A[2]+b*Cc[2]+d*Nk[2]]; }
function buildTorso(B,Q){
  const C=Q.tc, ys0=[]; for(let i=0;i<TT.length;i++){ ys0.push(TT[i][0]); if(i<TT.length-1){ const n=TT[i][0]<0.86?2:Q.tsub; for(let k=1;k<n;k++) ys0.push(lerp(TT[i][0],TT[i+1][0],k/n)); } }
  const ys=ys0.filter(y=>Math.abs(y-HEM)>0.006&&Math.abs(y-(HEM-0.037))>0.005).concat([HEM-0.040,HEM-0.035,HEM-0.004,HEM-0.0008,HEM-0.0002,HEM+0.006]).sort((a,b)=>a-b);
  /* the columns: closer over the front and the back (the bust, the seat), wider at the sides */
  const TH=c=>{ const t=-PI+TAU*c/C; return t-0.30*Math.sin(2*t)/2; };
  const nS=Q.tsh, R=ys.length+nS, P=new Array(R*C), info=[];
  for(let c=0;c<C;c++){ const th=TH(c);
    for(let r=0;r<ys.length;r++){ P[r*C+c]=torsoRing(ys[r],th); }
    const A=torsoRing(1.330,th), Cc=shoulderCtl(th), Nk=neckRing(th);
    for(let k=1;k<=nS;k++){ const s=k/nS, a=(1-s)*(1-s), b=2*s*(1-s), d=s*s; P[(ys.length-1+k)*C+c]=[a*A[0]+b*Cc[0]+d*Nk[0],a*A[1]+b*Cc[1]+d*Nk[1],a*A[2]+b*Cc[2]+d*Nk[2]]; } }
  /* the skin inside the neckline (for the light); the folds at the waist (the cloth gathers a little where it is fitted) */
  const SKN=new Uint8Array(R*C);
  for(let r=0;r<R;r++) for(let c=0;c<C;c++){ const p=P[r*C+c], th=TH(c), y=p[1];
    SKN[r*C+c]=necklineD(p[0],p[1],p[2])<0.004?1:0;
    const fold=0.0008*Math.sin((p[2]*95)+y*40)*g1(y-1.065,0.035)*sst(0.2,0.9,Math.abs(Math.sin(th))); p[0]+=fold*Math.cos(th); p[2]+=fold*Math.sin(th); }
  const ctr=(p)=>[p[0]+0.02,0.4*(p[1]-1.1),p[2]];
  const N=gridNormals(P,R,C,true,(p)=>ctr(p));
  const rowY=r=>r<ys.length?ys[r]:lerp(1.330,1.420,(r-ys.length+1)/nS);
  emitGrid(B,{R,C,cyc:true,P,N,uv:(r,c)=>ruv("torso",(TH(c)+PI)/TAU,(1.42-rowY(r))/0.61),
    w:(r,c,p)=>{ const y=p[1], az=Math.abs(p[2]), s=p[2]<0?"L":"R";
      const hs1=sst(0.98,1.12,y), s12=sst(1.13,1.27,y), top=sst(1.30,1.40,y), sh=sst(0.10,0.17,az)*sst(1.28,1.36,y), nk=sst(1.40,1.43,y)*(1-sst(0.07,0.10,az));
      const wH=1-hs1, w1=hs1*(1-s12), w2=hs1*s12;
      return [[BI.hips,wH],[BI.spine1,w1],[BI.spine2,w2*(1-sh*0.75)*(1-nk*0.5)],[BI["clav"+s],w2*sh*0.75],[BI.neck,w2*nk*0.5]]; },
    m:(r,c,p)=>SKN[r*C+(c%C)]?[1,0.18]:[0,0.10]});
  return {ys,R,C,P}; }
/* a limb: rings along a path (points with their distance), radius by distance (oval a x b), the ring's front by a reference direction */
function limb(B,o){
  const path=o.path, L=[0]; for(let i=1;i<path.length;i++) L.push(L[i-1]+len(sub(path[i],path[i-1])));
  const at=d=>{ let i=0; while(i<path.length-2&&d>L[i+1]) i++; const u=(d-L[i])/((L[i+1]-L[i])||1e-9); return [mix3(path[i],path[i+1],u),nrm(sub(path[i+1],path[i]))]; };
  const ds=o.ds, R=ds.length, C=o.C, P=new Array(R*C), frames=[]; let prevU=null;
  for(let r=0;r<R;r++){ const d=ds[r]; let [p,T]=at(clamp(d,0,L[L.length-1])); if(d<0){ const [p0,T0]=at(0); p=add(p0,mul(T0,d)); T=T0; } if(d>L[L.length-1]){ const [p1,T1]=at(L[L.length-1]); p=add(p1,mul(T1,d-L[L.length-1])); T=T1; }
    /* smooth tangents over the joints */
    const [pa,Ta]=at(clamp(d-0.03,0,L[L.length-1])), [pb,Tb]=at(clamp(d+0.03,0,L[L.length-1])); T=nrm(add(Ta,Tb));
    let U=prevU||o.ref; U=nrm(sub(U,mul(T,dot(U,T)))); prevU=U; const Vv=cross(T,U); frames.push([p,T,U,Vv]);
    const rad=o.rad(d), ov=o.oval?o.oval(d):[1,1], off=o.off?o.off(d):[0,0];
    for(let c=0;c<C;c++){ const a=c/C*TAU, ca=Math.cos(a), sa=Math.sin(a); let rr=rad*(o.wob?1+o.wob(d,a):1);
      P[r*C+c]=add(add(p,mul(U,ca*rr*ov[0]+off[0])),mul(Vv,sa*rr*ov[1]+off[1])); } }
  const N=gridNormals(P,R,C,true,(q,r)=>sub(q,frames[r][0]));
  if(o.inner) for(const r of o.inner) for(let c=0;c<C;c++) N[r*C+c]=mul(N[r*C+c],-1);
  emitGrid(B,{R,C,cyc:true,P,N,uv:(r,c)=>o.uv(r,c/C,ds[r]),w:(r,c,p)=>o.w(ds[r],p),m:(r,c,p)=>o.m?o.m(ds[r]):[0,0.15]});
  return {frames,L}; }
function bonePos(n){ const q=SK.B[BI[n]]; return [q[2],q[3],q[4]]; }
function buildArms(B,Q){ const out={};
  for(const s of [-1,1]){ const k=s<0?"L":"R", S=bonePos("arm"+k), E=bonePos("fore"+k), Wr=bonePos("hand"+k), lu=len(sub(E,S)), lf=len(sub(Wr,E)), tot=lu+lf;
    const ds=[]; const push=(a,b,n)=>{ for(let i=0;i<n;i++) ds.push(lerp(a,b,i/n)); };
    push(-0.012,0,2); push(0,lu-0.04,Q.armA); push(lu-0.04,lu+0.04,Q.armE); push(lu+0.04,tot-0.022,Q.armF); ds.push(tot-0.022);
    const cuff=tot-0.022, ref=s<0?[1,0,0]:[0.2,0.9,0.1];
    const rad=d=>d<0?lerp(0.008,0.016,sst(-0.012,0,d)):d<0.06?lerp(0.016,0.0420,Math.sqrt(sst(0,0.06,d))):d<lu?lerp(0.0420,0.0362,sst(0.06,lu,d)):d<lu+0.05?lerp(0.0362,0.0368,sst(lu,lu+0.05,d)):lerp(0.0368,0.0300,sst(lu+0.05,cuff,d));
    const wob=(d,a)=>{ /* the folds of the sleeve: at the inner elbow, gathered at the cuff */
      const el=g1(d-lu,0.035)*(0.5+0.5*Math.cos(a-PI*0.0))*0.10*Math.sin(d*160+a*2.0), cu=g1(d-(cuff-0.025),0.02)*0.05*Math.sin(a*5+d*90); return (s>0?el:el*0.5)+cu; };
    const fr=limb(B,{path:[S,E,Wr],ds,C:Q.armC,ref,rad,wob,uv:(r,u,d)=>ruv("sleeve",u,d/tot),
      w:(d,p)=>{ const cl=1-sst(-0.03,0.02,d), e=sst(lu-0.045,lu+0.045,d), h=sst(cuff-0.03,cuff+0.01,d)*0.4;
        return [[BI.spine2,cl*0.35],[BI["clav"+k],cl*0.65],[BI["arm"+k],(1-cl)*(1-e)],[BI["fore"+k],(1-cl)*e*(1-h)],[BI["hand"+k],(1-cl)*e*h]]; },m:()=>[0,0.12]});
    /* the cuff's inside: a short ring turned in */
    { const f=fr.frames[fr.frames.length-1], C=Q.armC, P=[]; for(let r=0;r<2;r++) for(let c=0;c<C;c++){ const a=c/C*TAU, rr=r===0?0.0355:0.030, back=r===0?0:-0.025; P.push(add(add(add(f[0],mul(f[1],back)),mul(f[2],Math.cos(a)*rr)),mul(f[3],Math.sin(a)*rr))); }
      emitGrid(B,{R:2,C,cyc:true,P,out:(p)=>sub(f[0],p),uv:(r,c)=>ruv("sleeve",c/C,0.98),w:()=>[[BI["fore"+k],0.7],[BI["hand"+k],0.3]],m:()=>[0,0.1]}); }
    out[k]={S,E,Wr,lu,lf,tot,frames:fr.frames}; }
  return out; }
function buildLegs(B,Q){
  for(const s of [-1,1]){ const k=s<0?"L":"R", H=bonePos("thigh"+k), K=bonePos("shin"+k), A=bonePos("foot"+k), lt=len(sub(K,H)), ls=len(sub(A,K)), tot=lt+ls;
    const ds=[]; const push=(a,b,n)=>{ for(let i=0;i<n;i++) ds.push(lerp(a,b,i/n)); };
    push(-0.075,0,2); push(0,lt-0.05,Q.legT); push(lt-0.05,lt+0.05,Q.legK); push(lt+0.05,tot-0.03,Q.legS); ds.push(tot-0.03);
    const hem=tot-0.03;
    const rad=d=>d<0?lerp(0.052,0.085,sst(-0.075,0,d)):d<lt?lerp(0.085,0.0560,Math.pow(sst(0,lt,d),0.95)):d<lt+0.13?lerp(0.0555,0.058,sst(lt,lt+0.13,d)):lerp(0.058,0.046,sst(lt+0.13,hem-0.05,d));
    const wob=(d,a)=>{ const kn=g1(d-lt,0.03)*0.05*Math.sin(a*3+1)*(Math.cos(a)>0?1:0.3), st=g1(d-hem,0.05)*0.09*Math.sin(d*120+a*3)*sst(-0.2,0.4,Math.cos(a)), th=g1(d-0.05,0.05)*0.03*Math.sin(a*4+d*50); return kn+st+th; };
    const off=d=>[d>lt?-0.006*g1(d-lt-0.12,0.06):-0.015*g1(d-0.035,0.055), d<lt?-s*0.004*g1(d-0.12,0.1):0];   /* (the calf; the seat's lower curve on the thigh's top) */
    limb(B,{path:[H,K,A],ds,C:Q.legC,ref:[1,0,0],rad,wob,off,oval:d=>d<lt?[lerp(0.92,0.97,sst(0.02,0.16,d)),1.02]:[1.0,0.92],uv:(r,u,d)=>ruv("jeans",u,d/tot),
      w:(d,p)=>{ const hp=1-sst(-0.06,0.05,d), kn=sst(lt-0.05,lt+0.05,d), an=sst(hem-0.06,hem,d)*0.3; return [[BI.hips,hp],[BI["thigh"+k],(1-hp)*(1-kn)],[BI["shin"+k],(1-hp)*kn*(1-an)],[BI["foot"+k],(1-hp)*kn*an]]; },m:()=>[0,0.1]});
    /* the hem's inside */
    { const A0=A, P=[], C=Q.legC, T=nrm(sub(A,K)); const U=nrm(sub([1,0,0],mul(T,dot([1,0,0],T)))), Vv=cross(T,U), base=add(K,mul(T,hem-lt));
      for(let r=0;r<2;r++) for(let c=0;c<C;c++){ const a=c/C*TAU, rr=r===0?0.0465:0.041, back=r===0?0:-0.03; P.push(add(add(add(base,mul(T,back)),mul(U,Math.cos(a)*rr)),mul(Vv,Math.sin(a)*rr*0.92))); }
      emitGrid(B,{R:2,C,cyc:true,P,out:(p)=>sub(base,p),uv:(r,c)=>ruv("jeans",c/C,0.99),w:()=>[[BI["shin"+k],0.7],[BI["foot"+k],0.3]],m:()=>[0,0.1]}); void A0; }
    buildBoot(B,Q,s,A); } }
function buildBoot(B,Q,s,A){ const k=s<0?"L":"R", out=0.10*s;   /* (the toes turned a little out) */
  const co=Math.cos(out), so=Math.sin(out), loc=(x,y,z)=>[A[0]+x*co-z*so*0,y,A[2]+z+x*so];
  /* the shaft: from inside the jeans down to the ankle */
  { const C=Q.bootC, ys=[0.165,0.140,0.115,0.095,0.075], P=[]; for(const y of ys) for(let c=0;c<C;c++){ const a=c/C*TAU; P.push(loc(-0.002+0.046*Math.cos(a)*(y<0.1?1.05:1),y,0.040*Math.sin(a))); }
    emitGrid(B,{R:ys.length,C,cyc:true,P,out:(p)=>[p[0]-A[0],0,p[2]-A[2]],uv:(r,c)=>ruv("boot",c/C*0.5,r/(ys.length-1)*0.4),w:(r)=>r<1?[[BI["shin"+k],0.5],[BI["foot"+k],0.5]]:[[BI["foot"+k],1]],m:()=>[0,0.35]}); }
  /* the foot: stations from the heel to the toe; each a round-topped section on a flat sole */
  const X=[-0.078,-0.072,-0.060,-0.040,-0.015,0.015,0.045,0.075,0.105,0.135,0.160,0.178,0.190,0.196], C=Q.bootF, P=[];
  const hw=x=>x<-0.07?lerp(0.010,0.030,sst(-0.078,-0.07,x)):x<0.0?lerp(0.031,0.034,sst(-0.07,0,x)):x<0.11?lerp(0.034,0.046,sst(0.0,0.11,x)):lerp(0.046,0.006,Math.pow(sst(0.11,0.196,x),1.6));
  const ht=x=>x<-0.06?lerp(0.050,0.078,sst(-0.078,-0.06,x)):x<0.0?0.100:x<0.07?lerp(0.100,0.072,sst(0.0,0.07,x)):x<0.15?lerp(0.072,0.050,sst(0.07,0.15,x)):lerp(0.050,0.022,sst(0.15,0.196,x));
  for(let i=0;i<X.length;i++){ const x=X[i], w=hw(x), h=ht(x); for(let c=0;c<C;c++){ const a=c/C*TAU, ca=Math.cos(a), sa=Math.sin(a);
      /* a superellipse: flat bottom (the sole), round top */
      const yy=sa>0?0.006+(h-0.006)*Math.pow(sa,0.85):0.006+0.006*sa, zz=w*Math.sign(ca)*Math.pow(Math.abs(ca),0.55)*(sa<0?1.06:1); P.push(loc(x+0.03,yy,zz)); } }
  const N=gridNormals(P,X.length,C,true,(p,r)=>{ const q=[p[0]-A[0]-0.03-X[r],p[1]-0.04,p[2]-A[2]]; return r===0?add(q,[-0.05,0,0]):r===X.length-1?add(q,[0.05,0,0]):q; });
  emitGrid(B,{R:X.length,C,cyc:true,P,N,uv:(r,c)=>ruv("boot",0.5+0.5*(c/C),r/(X.length-1)),w:()=>[[BI["foot"+k],1]],m:(r,c,p)=>[0,p[1]<0.014?0.1:0.45]}); }

/* the hands: palm and fingers from cross sections, in the hand's own frame (x along the hand, y its back, l toward the thumb), then set on the wrist */
function buildHand(B,Q,s,grip,frame,bone){
  const [O,X,Y,Lt]=frame;   /* world origin (the wrist), the hand's length axis, its back, its thumb side */
  const W=(p)=>add(add(add(O,mul(X,p[0])),mul(Y,p[1])),mul(Lt,p[2]));
  const wv=[[BI[bone],1]];
  /* the palm: x from the wrist to the knuckles */
  { const xs=[-0.022,-0.006,0.010,0.030,0.050,0.070,0.084,0.093], C=Q.palmC, P=[];
    for(const x of xs){ const t=clamp((x+0.006)/0.099,0,1), hw=lerp(0.0255,0.0395,Math.pow(t,0.6)), ht=lerp(0.0185,0.0125,t)*(x<0?1.05:1); for(let c=0;c<C;c++){ const a=c/C*TAU, ca=Math.cos(a), sa=Math.sin(a);
        let l=hw*Math.sign(ca)*Math.pow(Math.abs(ca),0.7), y=ht*Math.sign(sa)*Math.pow(Math.abs(sa),0.8);
        if(sa<0) y-=0.004*g1(l-0.016,0.012)*sst(0.0,0.6,t)*(1-sst(0.7,1,t));   /* the ball of the thumb */
        if(grip&&sa<0) y+=0.004*t;   /* (the cupped palm of a grip) */
        P.push(W([x,y,l])); } }
    emitGrid(B,{R:xs.length,C,cyc:true,P,out:(p,r)=>sub(p,W([xs[r],0,0])),uv:(r,c)=>ruv("hand",0.5+0.5*(c/C),r/(xs.length-1)*0.5),w:(r)=>r===0?[[BI[bone],0.6],[BI["fore"+(s<0?"L":"R")],0.4]]:wv,m:()=>[1,0.18]}); }
  /* the fingers: index, middle, ring, little; [knuckle l, x, lengths, radius]; curl per joint */
  const F=[[0.026,0.093,[0.040,0.024,0.020],0.0078],[0.008,0.096,[0.044,0.027,0.021],0.0081],[-0.011,0.092,[0.041,0.026,0.020],0.0075],[-0.028,0.083,[0.032,0.020,0.018],0.0064]];
  const curl=grip?[[1.20,1.55,0.85],[1.25,1.60,0.80],[1.30,1.55,0.80],[1.35,1.45,0.75]]:[[0.32,0.50,0.24],[0.38,0.58,0.27],[0.45,0.64,0.30],[0.52,0.70,0.32]];
  F.forEach((f,i)=>{ const pts=[], ang=curl[i]; let p=[f[1]-0.012,0,f[0]], dir=[1,0,grip?-0.012*(i-1.2):0.030*(i-1.5)], a=0; pts.push(p); p=add(p,mul(dir,0.012)); pts.push(p);
    for(let j=0;j<3;j++){ const a0=a; a+=ang[j]; const n=4; for(let k=1;k<=n;k++){ const ak=lerp(a0,a,Math.min(1,(k-0.5)/2)), d=[Math.cos(ak)*dir[0],-Math.sin(ak),dir[2]]; p=add(p,mul(nrm(d),f[2][j]/n)); pts.push(p); } }
    finger(B,Q,pts,f[3],W,wv,i); });
  /* the thumb */
  { const pts=[]; let p=[0.012,-0.006,0.022], d=grip?nrm([0.55,-0.55,0.62]):nrm([0.80,-0.40,0.40]); pts.push(p);   /* (at rest it lies along the index finger) */
    const seg=[0.040,0.032,0.026], bend=grip?[0.25,0.55,0.45]:[0.18,0.30,0.25];
    for(let j=0;j<3;j++){ const n=j===0?3:4; for(let k=1;k<=n;k++){ if(j>0&&k<=2) d=nrm(add(d,mul([0.3,-0.6,-0.4],bend[j-1]*0.5))); p=add(p,mul(d,seg[j]/n)); pts.push(p); } }
    finger(B,Q,pts,0.0095,W,wv,4); } }
function finger(B,Q,pts,r0,W,wv,fi){ const C=Q.fingC, R=pts.length+2, P=[], ctr=[];
  const L=[0]; for(let i=1;i<pts.length;i++) L.push(L[i-1]+len(sub(pts[i],pts[i-1]))); const tot=L[L.length-1];
  let U=[0,1,0];
  for(let r=0;r<R;r++){ const i=Math.min(pts.length-1,r), t=L[i]/tot; const T=nrm(sub(pts[Math.min(pts.length-1,i+1)],pts[Math.max(0,i-1)])); U=nrm(sub(U,mul(T,dot(U,T)))); const Vv=cross(T,U);
    let rad=r0*lerp(1.0,0.80,t)*(fi===4?lerp(1.15,0.85,t):1), base=pts[i];
    if(r>=pts.length){ const q=r-pts.length+1; base=add(pts[pts.length-1],mul(T,0.0035*q)); rad=rad*(q===1?0.72:0.22); }
    ctr.push(base); for(let c=0;c<C;c++){ const a=c/C*TAU; const fl=Math.sin(a)>0?1:0.92; P.push(W(add(add(base,mul(U,Math.sin(a)*rad*fl)),mul(Vv,Math.cos(a)*rad*1.08)))); } }
  emitGrid(B,{R,C,cyc:true,P,out:(p,r)=>sub(p,W(ctr[r])),uv:(r,c)=>ruv("hand",0.5*(c/C),Math.min(1,r/(R-1))),w:()=>wv,m:(r)=>[1,r>=R-4?0.35:0.18]}); }

/* the microphone, in her right hand: handle, flag, ball head (in the hand's frame: along +MA) */
const MA=[0.28,-0.25,0.93];
function buildMic(B,Q,frame){ const [O,X,Y,Lt]=frame, W=(p)=>add(add(add(O,mul(X,p[0])),mul(Y,p[1])),mul(Lt,p[2])), wv=[[BI.handR,1]];
  const ax=nrm(MA), g0=[0.058,-0.029,0.004];   /* where the fist holds it */
  let up=nrm(cross(ax,[1,0,0])); const sd=cross(ax,up);
  const at=(t,a,r)=>add(add(add(g0,mul(ax,t)),mul(up,Math.cos(a)*r)),mul(sd,Math.sin(a)*r));
  /* handle: t from -0.09 to 0.07 */
  { const ts=[-0.092,-0.088,-0.05,0.0,0.04,0.062,0.070], rs=[0.010,0.0145,0.0155,0.0168,0.0178,0.0185,0.016], C=Q.micC, P=[]; for(let i=0;i<ts.length;i++) for(let c=0;c<C;c++) P.push(W(at(ts[i],c/C*TAU,rs[i])));
    emitGrid(B,{R:ts.length,C,cyc:true,P,out:(p,r)=>sub(p,W(at(ts[r],0,0))),uv:(r,c)=>ruv("mic",c/C*0.5,0.5+0.5*r/(ts.length-1)),w:()=>wv,m:()=>[0,0.5]}); }
  /* the ball: a sphere above the handle */
  { const cc=0.098, R=Q.micR, C=Q.micC, P=[]; for(let r=0;r<R;r++){ const ph=lerp(-PI/2,PI/2,r/(R-1)); for(let c=0;c<C;c++){ const a=c/C*TAU; P.push(W(at(cc+Math.sin(ph)*0.026,a,Math.max(0.0005,Math.cos(ph)*0.0255)))); } }
    emitGrid(B,{R,C,cyc:true,P,out:(p)=>sub(p,W(at(cc,0,0))),uv:(r,c)=>ruv("mic",0.5+0.5*c/C,r/(R-1)*0.5),w:()=>wv,m:()=>[0,0.7]}); }
  /* the flag: a box round the handle under the head, its corners a little round */
  { const t0=0.036, t1=0.088, h=0.031, C=16, P=[], R=6; for(let r=0;r<R;r++){ const t=[t0,t0,t0+0.004,t1-0.004,t1,t1][r], k=[0,1,1,1,1,0][r]; for(let c=0;c<C;c++){ const a=c/C*TAU+PI/C, ca=Math.cos(a), sa=Math.sin(a), sq=Math.max(Math.abs(ca),Math.abs(sa)), e=k?h:0.016;
        P.push(W(add(add(add(g0,mul(ax,t)),mul(up,ca/sq*e*0.96+ca*e*0.04)),mul(sd,sa/sq*e*0.96+sa*e*0.04)))); } }
    emitGrid(B,{R,C,cyc:true,P,out:(p,r)=>{ const q=sub(p,W(at(lerp(t0,t1,0.5),0,0))); return r===0?sub(q,mul(nrm(sub(W(ax),W([0,0,0]))),0.03)):r===R-1?add(q,mul(nrm(sub(W(ax),W([0,0,0]))),0.03)):q; },uv:(r,c)=>ruv("mic",(((c+2)%4)/3)*0.5*0.96+0.01,[0.25,0.01,0.03,0.47,0.49,0.25][r]),w:()=>wv,m:()=>[0,0.45]}); }
  return {g0,ax}; }
/* the pass on its cord: two bands from the collar down the chest, the card in its sleeve */
function buildPass(B,Q){
  /* a short strap from the waistband, the card turned with the round of the hip */
  const card=bonePos("card"), ph=0.38, cp=Math.cos(ph), sp=Math.sin(ph), rot=v=>[v[0]*cp+v[2]*sp,v[1],-v[0]*sp+v[2]*cp], at=v=>add(card,rot(v));
  { const P=[], n=3; for(let i=0;i<=n;i++){ const t=i/n, x=lerp(-0.014,0.000,t), y=lerp(0.044,0.002,t); P.push(at([x,y,-0.006]),at([x,y,0.006])); }
    emitGrid(B,{R:n+1,C:2,cyc:false,P,out:()=>rot([1,0,0]),uv:(r,c)=>ruv("cord",r/n,c),w:()=>[[BI.card,1]],m:()=>[0,0.3]}); }
  const w=0.032, h=0.046, th=0.0025, tilt=-0.06;
  const corner=(u,v,f)=>at([-v*h*Math.sin(tilt)+f*th,-v*h*Math.cos(tilt),u*w]);
  const fr=[], bk=[]; for(const [u,v] of [[-1,0],[1,0],[-1,1],[1,1]]){ fr.push(corner(u,v,1)); bk.push(corner(u,v,-1)); }
  const nf=rot(nrm([Math.cos(tilt),-Math.sin(tilt),0])), nZ=rot([0,0,1]);
  const quad=(a,b,c,d,n,uv)=>{ const i0=vert(B,a,n,uv[0],[[BI.card,1]],[0,0.6]), i1=vert(B,b,n,uv[1],[[BI.card,1]],[0,0.6]), i2=vert(B,c,n,uv[2],[[BI.card,1]],[0,0.6]), i3=vert(B,d,n,uv[3],[[BI.card,1]],[0,0.6]); tri(B,i0,i1,i2,n); tri(B,i0,i2,i3,n); };
  const e=k=>[ruv("card",k[0],k[1]),ruv("card",k[0],k[1]),ruv("card",k[0],k[1]),ruv("card",k[0],k[1])];
  quad(fr[0],fr[1],fr[3],fr[2],nf,[ruv("card",1,0),ruv("card",0,0),ruv("card",0,1),ruv("card",1,1)]);
  quad(bk[1],bk[0],bk[2],bk[3],mul(nf,-1),e([1,1]));
  quad(fr[0],bk[0],bk[1],fr[1],[0,1,0],e([0.5,0.01]));
  quad(fr[1],bk[1],bk[3],fr[3],nZ,e([0.99,0.5]));
  quad(fr[2],fr[3],bk[3],bk[2],[0,-1,0],e([0.5,0.99]));
  quad(bk[0],fr[0],fr[2],bk[2],mul(nZ,-1),e([0.01,0.5])); }
/* the ear piece: a small bean in her left ear, its clear cord behind the ear into the collar */
function buildPiece(B,Q){ const c=[HO[0]-0.004,HO[1]-0.010,-0.0705], R=5, C=8, P=[];
  for(let r=0;r<R;r++){ const ph=lerp(-PI/2,PI/2,r/(R-1)); for(let cc=0;cc<C;cc++){ const a=cc/C*TAU; P.push(add(c,[Math.cos(ph)*Math.cos(a)*0.0055,Math.cos(ph)*Math.sin(a)*0.0060,Math.sin(ph)*0.0040-0.002])); } }
  emitGrid(B,{R,C,cyc:true,P,out:(p)=>sub(p,c),uv:(r,cc)=>ruv("piece",0.25,0.25),w:()=>[[BI.head,1]],m:()=>[0,0.8]});
  const pts=[[c[0]-0.004,c[1]-0.004,c[2]-0.004],[HO[0]-0.020,HO[1]-0.040,-0.072],[HO[0]-0.030,HO[1]-0.085,-0.064],[-0.048,1.450,-0.052],[-0.058,1.425,-0.037]], n=10, P2=[];
  for(let i=0;i<=n;i++){ const t=i/n*(pts.length-1), k=Math.min(pts.length-2,Math.floor(t)), u=t-k, p=mix3(pts[k],pts[k+1],u), T=nrm(sub(pts[k+1],pts[k])), side=nrm(cross(T,[0,0,1])); P2.push(add(p,mul(side,-0.0012)),add(p,mul(side,0.0012))); }
  emitGrid(B,{R:n+1,C:2,cyc:false,P:P2,out:()=>[0,0,-1],uv:()=>ruv("piece",0.75,0.75),w:(r)=>{ const t=r/n; return [[BI.head,1-sst(0.3,0.8,t)],[BI.neck,sst(0.3,0.8,t)]]; },m:()=>[0,0.9]}); }

/* ================= THE HAIR (its own mesh: the cap of strands, the pony tail, loose strands, the lashes) ================= */
const HC=[HO[0]-0.004,HO[1]+0.004,0];   /* the head's middle for the hair */
function scalp(dir){ /* the skin of the skull along a direction from HC: found on the base sections */
  let lo=0.03, hi=0.16; for(let i=0;i<22;i++){ const m=(lo+hi)/2, p=add(HC,mul(dir,m)), y=p[1]-HO[1]; if(y>0.1125){ hi=m; continue; } if(y<-0.185){ lo=m; continue; }
    const th=Math.atan2(p[2],p[0]-HO[0]), q=headBase(y,th), rIn=Math.hypot(q[0],q[1]), rP=Math.hypot(p[0]-HO[0],p[2]); if(rP<rIn) lo=m; else hi=m; }
  return (lo+hi)/2; }
const TIE=[HO[0]-0.094,HO[1]+0.040,0];
function buildHair(H,Q){
  /* the cap: lines from the hair line (a, round the head) to the tie (b) */
  const A=Q.capA, Bn=Q.capB, P=[], meta=[];
  const tdir=nrm(sub(TIE,HC));
  for(let j=0;j<=Bn;j++){ const b=j/Bn; for(let i=0;i<A;i++){ const a=i/A, th=-PI+TAU*a+PI, thn=((th+PI)%TAU)-PI;
      const yl=hairLine(thn)-0.002, q=headBase(yl,thn), h0=[HO[0]+q[0],HO[1]+yl,q[1]];
      let d0=nrm(sub(h0,HC));
      /* the way over the head: slerp from the hair line to the tie, lifted over the crown */
      const om=Math.acos(clamp(dot(d0,tdir),-1,1)); let d;
      if(om<1e-3) d=d0; else { const s0=Math.sin((1-b)*om)/Math.sin(om), s1=Math.sin(b*om)/Math.sin(om); d=nrm(add(mul(d0,s0),mul(tdir,s1))); }
      /* the front lines go over the top: bend the way upward */
      const fr=Math.max(0,Math.cos(thn)); d=nrm(add(d,mul([0,1,0],0.55*fr*Math.sin(b*PI)*(1-0.4*b))));
      const r0=scalp(d), thick=0.0016+0.0085*Math.pow(Math.sin(Math.min(1,b*1.25)*PI*0.5),0.8)*(1-0.55*sst(0.75,1,b))+0.0035*fr*Math.sin(b*PI);
      const ridge=0.0018*sst(0.04,0.30,b)*(1-0.6*sst(0.8,1,b))*Math.pow(0.5+0.5*Math.sin(a*TAU*Math.round(Q.capA/2.7)+2.2*Math.sin(a*TAU*3)+b*2.0),1.5);   /* locks of hair: the cap is not moulded smooth */
      P.push(add(HC,mul(d,r0+thick+ridge))); meta.push([a,b,thn]); } }
  const R=Bn+1, C=A;
  const N=gridNormals(P,R,C,true,(p)=>sub(p,HC));
  emitGrid(H,{R,C,cyc:true,P,N,uv:(r,c)=>[c/C*4,r/(R-1)*0.5],w:(r,c,p)=>{ const b=r/(R-1); return [[BI.head,1-0.6*sst(0.85,1,b)],[BI.pony0,0.6*sst(0.85,1,b)]]; },m:(r)=>[0,0]});
  /* the tie: the band round the root of the tail */
  /* the pony tail: a tube of strands hanging from the tie, falling on the collar */
  { const p0=bonePos("pony0"), p1=bonePos("pony1"), p2=bonePos("pony2"), tip=[p2[0]+0.010,p2[1]-0.080,0.004], pts=[add(p0,[0.012,0.004,0]),add(p0,[-0.010,-0.020,0]),p1,mix3(p1,p2,0.5),p2,tip];
    const n=Q.ponyN, C=Q.ponyC, P2=[], ds=[]; const L=[0]; for(let i=1;i<pts.length;i++) L.push(L[i-1]+len(sub(pts[i],pts[i-1]))); const tot=L[L.length-1];
    for(let i=0;i<=n;i++){ const t=i/n*tot; let k=0; while(k<pts.length-2&&t>L[k+1]) k++; const u=(t-L[k])/(L[k+1]-L[k]), p=mix3(pts[k],pts[k+1],u), T=nrm(sub(pts[k+1],pts[k])), U=nrm(cross(T,[0,0,1])), Vv=cross(T,U), f=t/tot;
      const rad=f<0.06?lerp(0.010,0.019,f/0.06):f<0.35?lerp(0.019,0.025,(f-0.06)/0.29):lerp(0.025,0.011,Math.pow((f-0.35)/0.65,1.6)); ds.push(f);
      for(let c=0;c<C;c++){ const a=c/C*TAU, wv=1+0.18*Math.sin(a*3+f*9); P2.push(add(add(p,mul(U,Math.cos(a)*rad*wv*0.85)),mul(Vv,Math.sin(a)*rad*wv*1.1))); } }
    const R2=n+1;
    emitGrid(H,{R:R2,C,cyc:true,P:P2,out:(p,r)=>{ const i=r, t=ds[i]*tot; let k=0; while(k<pts.length-2&&t>L[k+1]) k++; return sub(p,mix3(pts[k],pts[k+1],(t-L[k])/(L[k+1]-L[k]))); },uv:(r,c)=>[0.25+c/C*0.5,0.5+0.5*ds[r]],
      w:(r)=>{ const f=ds[r]; const w0=1-sst(0,0.35,f), w2=sst(0.45,0.9,f), w1=1-w0-w2; return [[BI.pony0,w0],[BI.pony1,Math.max(0,w1)],[BI.pony2,w2]]; },m:()=>[0,0]}); }
  /* the band */
  { const c=bonePos("pony0"), C=10, P=[], ax=nrm([-0.4,-0.9,0]); const U=nrm(cross(ax,[0,0,1])), Vv=cross(ax,U); for(let r=0;r<3;r++) for(let k=0;k<C;k++){ const a=k/C*TAU, rr=r===1?0.0125:0.0105, o=(r-1)*0.005; P.push(add(add(add(add(c,[0.004,0.002,0]),mul(ax,o)),mul(U,Math.cos(a)*rr)),mul(Vv,Math.sin(a)*rr))); }
    emitGrid(H,{R:3,C,cyc:true,P:P.slice(-3*C),out:(p)=>sub(p,c),uv:()=>[0.93,0.95],w:()=>[[BI.pony0,1]],m:()=>[0,0]}); }
  /* loose strands by the face: thin bands from the temple down past the ear */
  for(const s of [-1,1]) for(let k=0;k<Q.wisps;k++){ const th0=s*(1.10+0.10*k), n=8, P2=[];
    for(let i=0;i<=n;i++){ const t=i/n, th=th0+s*(0.10*t+0.04*k*t), y=hairLine(th0)+0.002-(0.080+0.012*k)*t, q=headBase(y,th), off=0.0028+0.0035*t+0.0015*Math.sin(t*5+k);
      const p=[HO[0]+q[0]+q[2]*off,HO[1]+y,q[1]+q[3]*off], tg=[-q[3]*s,0,q[2]*s], w=lerp(0.0016,0.0007,t);
      P2.push(add(p,mul(tg,-w)),add(p,mul(tg,w))); }
    emitGrid(H,{R:n+1,C:2,cyc:false,P:P2,out:()=>[0.3,0,s],uv:(r,c)=>[0.31+0.03*c+0.05*k,0.56+0.41*r/n],w:()=>[[BI.head,1]],m:()=>[0,0]}); }
  /* the upper lashes: a curved band on each upper lid's edge */
  for(const s of [-1,1]){ const k=s<0?"L":"R", c=[HO[0]+EYE_X,HO[1],s*EYE_Z], n=10, P2=[];
    for(let i=0;i<=n;i++){ const al=lerp(-1.20,1.20,i/n), be=lidMargin(al,true,s), d=[Math.cos(be)*Math.cos(al),Math.sin(be),Math.cos(be)*Math.sin(al)*s], root=add(c,mul(d,LID_R+0.0002)), ln=0.0066*Math.pow(Math.max(0,1-Math.pow(al/1.3,2)),0.5)*lerp(0.65,1.15,sst(-0.9,0.9,al)), tip=add(root,add(mul(d,ln*0.60),[0,ln*0.72,0]));
      P2.push(root,tip); }
    emitGrid(H,{R:n+1,C:2,cyc:false,P:P2,out:()=>[1,0.5,0],uv:(r,cc)=>[0.82+0.06*cc,0.60+0.30*r/n],w:(r,cc)=>[[BI["lidU"+k],1]],m:()=>[0,0]}); } }

/* ================= THE SHEETS (drawn by code) ================= */
function canvas(w,h){ const c=document.createElement("canvas"); c.width=w; c.height=h; return c; }
function srgb(c){ return "rgb("+Math.round(c[0])+","+Math.round(c[1])+","+Math.round(c[2])+")"; }
/* the face: drawn texel by texel in the head's own space (the same rows and columns as the mesh) */
function paintFace(ctx,X,Y,S,head,rnd){
  const {rows,cols,S:secs,R,C}=head, img=ctx.createImageData(S,S), d=img.data;
  const rowY=v=>{ const f=v*(R-1), i=Math.min(R-2,Math.floor(f)), u=f-i; return lerp(rows[i],rows[i+1],u); }, colT=u=>{ const f=u*C, i=Math.floor(f)%C, j=(i+1)%C, uu=f-Math.floor(f); let a=cols[i], b=cols[j]; if(b<a) b+=TAU; return lerp(a,b,uu); };
  const SK0=SKIN, CHEEK=[222,144,136], LIP=[204,126,128], LIPD=[184,104,110], BROW=[132,104,76], HAIRC=[186,168,138], SHAD=[164,120,104];
  const noise=new Float32Array(64*64); for(let i=0;i<noise.length;i++) noise[i]=rnd()-0.5;
  const nz=(x,y)=>{ const xi=Math.floor(x)&63, yi=Math.floor(y)&63, xf=x-Math.floor(x), yf=y-Math.floor(y), a=noise[yi*64+xi], b=noise[yi*64+((xi+1)&63)], c=noise[((yi+1)&63)*64+xi], e=noise[((yi+1)&63)*64+((xi+1)&63)]; return lerp(lerp(a,b,xf),lerp(c,e,xf),yf); };
  for(let py=0;py<S;py++){ const y=rowY((py+0.5)/S), sec=secAt(y), sn=neckAt(y);
    for(let px=0;px<S;px++){ const th=colT((px+0.5)/S), q=headBase(y,th,sec,sn), z=q[1], az=Math.abs(z), fr=Math.cos(th), yn=noseY(y);
      let c=[SK0[0],SK0[1],SK0[2]];
      /* the skin's own unevenness */
      const jl0=jawLine(th), uj=sst(jl0+0.003,jl0-0.002,y)*(1-sst(jl0-0.016,jl0-0.030,y)), gu=th*0.075*S/0.30, gv=-y*S/0.30, n1=(nz(gu*0.09,gv*0.09)*0.024+nz(gu*0.35,gv*0.35)*0.012+nz(gu*1.3,gv*1.3)*0.012)*(1-0.85*uj); c=mul(c,1+n1);
      if(fr>0.1){ c=mix3(c,[226,182,152],0.20*sst(0.0,0.05,y)*g1(z,0.05)); c=mix3(c,[214,140,128],0.16*g1(yn+0.030,0.022)*g1(z,0.020)); c=mix3(c,[200,160,156],0.10*g1(y+0.014,0.006)*g1(az-0.030,0.012)); c=mix3(c,[200,150,130],0.08*sst(-0.06,-0.10,y)*sst(0.02,0.05,az)); }
      if(fr>0.2){
        c=mix3(c,CHEEK,0.30*g1(y+0.024,0.018)*g1(az-0.043,0.018));                           /* cheeks */
        c=mix3(c,CHEEK,0.10*g1(yn+0.038,0.007)*g1(z,0.011));                                  /* the nose's tip */
        c=mix3(c,[205,150,135],0.08*g1(y+0.098,0.010)*g1(z,0.016));                          /* the chin */
        c=mix3(c,[206,166,156],0.08*g1(y+0.0125,0.0045)*g1(az-0.029,0.011));                 /* under the eyes */
        c=mix3(c,[196,150,146],0.30*g1(y-0.0080,0.0050)*g1(az-0.032,0.013));                 /* the lids' crease */
        c=mix3(c,SHAD,0.15*g1(yn+0.047,0.0016)*g1(az-0.0062,0.0020));                         /* the nostrils */
        c=mix3(c,[132,84,78],0.18*g1(yn+0.0477,0.0009)*g1(az-0.0060,0.0018));
        c=mix3(c,[200,150,134],0.12*g1(yn+0.0435,0.006)*g1(az-0.0125,0.003));                 /* the wings' crease */
        /* the lips */
        const ytop=-0.0605-0.0018*g1(z,0.0028)+0.0012*g1(az-0.0058,0.0024), wU=MOUTHW*Math.sqrt(Math.max(0,1-Math.pow((y-LIPY)/0.012,2)))+0.0004;
        if(y<ytop+0.0006&&y>-0.0860&&az<MOUTHW*1.05){ const inU=sst(ytop+0.0006,ytop-0.0006,y)*(y>LIPY?1:0), botY=-0.0828+0.0042*Math.pow(az/MOUTHW,2), inD=(y<=LIPY?1:0)*sst(botY-0.0007,botY+0.0007,y), wv=1-sst(wU-0.0026,wU,az);
          const k=Math.max(inU,inD)*wv*0.86; c=mix3(c,y>LIPY?mix3(LIP,LIPD,0.25):mix3(LIP,[216,140,140],0.35*g1(y+0.0772,0.0022)),k*0.92); }
        c=mix3(c,[236,200,182],0.35*g1(y+0.0598+0.0018*g1(z,0.0028),0.0006)*(1-sst(0.019,0.025,az)));   /* the light rim over the upper lip */
        c=mix3(c,[96,40,46],0.70*g1(y-LIPY,0.00055)*(1-sst(0.020,0.025,az)));                 /* the line where the lips meet */
        c=mix3(c,[170,110,104],0.35*g1(y-LIPY,0.0012)*g1(az-(MOUTHW+0.001),0.0016));                  /* the corners */
        c=mix3(c,SHAD,0.18*g1(y+0.0875,0.0025)*g1(z,0.014));                                 /* under the lower lip */
        /* the brows: hairs that run out from the middle */
        const bc=0.0186+0.0056*Math.pow(Math.max(0,1-Math.pow((az-0.040)/0.028,2)),1.2)-0.0046*sst(0.048,0.064,az), bt=lerp(0.0040,0.0014,sst(0.014,0.062,az));
        if(az>0.010&&az<0.064){ const db=Math.abs(y-bc), on=1-sst(bt*0.30,bt*1.15,db), st=0.80+0.20*Math.sin((az*1700)+(y-bc)*900+nz(px*0.6,py*0.6)*6); c=mix3(c,BROW,on*0.72*clamp(st,0,1)*sst(0.010,0.019,az)*(1-0.35*sst(0.045,0.064,az))); }
        { let ao=0; const ez=az-EYE_Z;
          ao+=0.07*g1(y-0.004,0.010)*g1(ez+0.010,0.010);                 /* the inner corner of the eye, by the nose */
          ao+=0.07*g1(y-0.010,0.0045)*g1(ez,0.016);                       /* the fold over the lid */
          ao+=0.06*g1(yn+0.0495,0.0035)*g1(z,0.012);                       /* under the nose */
          ao+=0.04*g1(yn+0.040,0.010)*g1(az-0.016,0.004);                  /* beside the nose's wings */
          ao+=0.06*g1(y+0.0865,0.0030)*g1(z,0.014);                       /* under the lower lip */
          ao+=0.02*g1(y+0.058,0.012)*g1(az-0.030,0.005);                  /* the fold from the nose to the mouth */
          c=mul(c,1-Math.min(0.35,ao)); }
        /* the eye's hole (seen only past the lids' edges): dark */
        if(Math.abs(th)<1.2){ const ep=eyePush(y,z); c=mix3(c,[60,40,38],sst(0.3,0.9,ep)); }
      }
      if(y<-0.06){ const lx=lerp(0.010,0.092,clamp((y+0.185)/0.13,0,1)), dx=Math.abs(th)*0.05-lx; c=mul(c,1-0.08*g1(dx+0.011,0.006)+0.04*g1(dx,0.005)-0.12*g1(y+0.179,0.006)*g1(az,0.009)); }
      /* the neck under the jaw: a little shade; the hair line: the scalp under the hair is dark */
      { const jl=jawLine(th); c=mul(c,1-(0.08*sst(jl+0.002,jl-0.005,y)*(1-sst(jl-0.007,jl-0.020,y))+0.05*sst(jl,jl-0.012,y)*(1-sst(jl-0.050,jl-0.095,y)))*(0.55+0.45*sst(-0.4,0.5,fr))); }
      const hl=hairLine(th), above=y-hl; if(above>-0.006){ const st=0.5+0.5*Math.sin(th*900+nz(px*0.8,py*0.2)*9); c=mix3(c,mix3(HAIRC,c,0.25),Math.max(sst(-0.001,0.004,above),sst(-0.006,0.0,above)*0.45*st*st)); }
      const o=(py*S+px)*4; d[o]=clamp(c[0],0,255); d[o+1]=clamp(c[1],0,255); d[o+2]=clamp(c[2],0,255); d[o+3]=255; } }
  ctx.putImageData(img,X,Y); }
function fabric(ctx,X,Y,w,h,base,o){ /* cloth: the colour, the weave, the seams, the shade of the folds */
  const img=ctx.createImageData(w,h), d=img.data, rnd=rng(o.seed||7); const nn=new Float32Array(32*32); for(let i=0;i<nn.length;i++) nn[i]=rnd()-0.5;
  const nz=(x,y)=>{ const xi=Math.floor(x)&31, yi=Math.floor(y)&31, xf=x-Math.floor(x), yf=y-Math.floor(y); return lerp(lerp(nn[yi*32+xi],nn[yi*32+((xi+1)&31)],xf),lerp(nn[((yi+1)&31)*32+xi],nn[((yi+1)&31)*32+((xi+1)&31)],xf),yf); };
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){ let u=(x+0.5)/w; const v=(y+0.5)/h; if(o.wrap){ u=(u-GUT)/(1-2*GUT); u-=Math.floor(u); } let c=[base[0],base[1],base[2]];
    const k=o.fn?o.fn(u,v,c,nz,x,y):1; c=mul(c,k);
    const o2=(y*w+x)*4; d[o2]=clamp(c[0],0,255); d[o2+1]=clamp(c[1],0,255); d[o2+2]=clamp(c[2],0,255); d[o2+3]=255; }
  ctx.putImageData(img,X,Y); }
async function paintBody(S,head,lite){
  const cv=canvas(S,S), ctx=cv.getContext("2d"), rnd=rng(9137), px=k=>{ const r=RG[k]; return [Math.round(r[0]*S),Math.round(r[1]*S),Math.round(r[2]*S),Math.round(r[3]*S)]; };
  ctx.fillStyle="#2a2522"; ctx.fillRect(0,0,S,S);
  { const [x,y,w,h]=px("face"); paintFace(ctx,x,y,w,head,rnd); } await tick();
  /* the top: a fitted plain knit top tucked into the jeans; inside the neckline the skin (the V, the cleavage, the base of the neck) */
  { const [X0,Y0,w,h]=px("torso"), TOP=[214,210,204];
    fabric(ctx,X0,Y0,w,h,TOP,{seed:3,wrap:1,fn:(u,v,c,nz,x,y)=>{ const th=-PI+TAU*u, yy=lerp(1.42,0.81,v), front=Math.cos(th), sth=Math.sin(th);
      if(yy<HEM-0.0005){ /* the jeans: the waistband and its loops, the fly in front, the yoke and the pockets behind */
        c[0]=40; c[1]=52; c[2]=82; let j=(1+nz(x*0.3,y*0.3)*0.07)*(0.965+0.07*(((x+y)>>1)&1));
        const sd=Math.abs(Math.abs(th)-PI*0.5), bk=PI-Math.abs(th);
        j*=1-0.10*g1(sd,0.02); j*=1-0.16*g1(bk,0.012)*sst(0.80,0.84,yy);
        if(front>0.9) j*=1-0.12*g1(sth*0.15-0.012*sst(0.80,0.85,yy),0.002)*sst(0.80,0.83,yy)*(1-sst(HEM-0.05,HEM-0.04,yy));
        if(yy>HEM-0.038){ j*=0.92*(1-0.30*g1(yy-(HEM-0.0375),0.0012)-0.20*g1(yy-(HEM-0.002),0.0010)+0.10*g1(yy-(HEM-0.006),0.0008)+0.10*g1(yy-(HEM-0.032),0.0008));
          const lp=Math.abs(((th/TAU*7+100.5)%1)-0.5); if(lp<0.035) j*=1.08-0.25*sst(0.028,0.035,lp); }
        if(front<-0.3){ const sz=Math.abs(sth)*0.17, yk=HEM-0.040-0.022*sst(0.0,0.06,sz); j*=1-0.14*g1(yy-yk,0.0012);
          const pc=sz-0.052, half=0.027, top=0.926, bot=0.872-0.008*(1-Math.abs(pc)/half);
          if(Math.abs(pc)<half+0.002&&yy<top+0.002&&yy>bot-0.002){ const e=Math.min(Math.abs(Math.abs(pc)-half),Math.abs(yy-top),Math.abs(yy-bot)); j*=1-0.18*g1(e,0.0010); } }
        return j; }
      if(yy>VTOP-0.004){ const P=topPoint(yy,th), dn=necklineD(P[0],P[1],P[2]);
        if(dn<0){ c[0]=SKIN[0]; c[1]=SKIN[1]; c[2]=SKIN[2]; const az=Math.abs(P[2]); let k=1+nz(x*0.5,y*0.5)*0.02;
          k*=1-0.42*g1(az,0.0026)*sst(VTOP-0.004,VTOP+0.010,yy)*(1-sst(1.300,1.350,yy));   /* the line between the two rounds */
          k*=1-0.10*g1(az,0.010)*sst(VTOP,VTOP+0.02,yy)*(1-sst(1.31,1.36,yy));
          c[0]+=5*g1(yy-1.30,0.04)*g1(az-0.05,0.03);   /* (warmer on the rounds) */
          return k; }
        if(dn<0.007) return 0.90; }   /* the neckline's edge: a narrow turned band */
      let k=1+nz(x*0.25,y*0.25)*0.04+nz(x*1.3,y*1.3)*0.02;
      k*=0.985+0.03*((x>>1)&1);   /* the knit's fine ribs */
      k*=1-0.06*g1(Math.abs(th)-PI*0.5,0.016);   /* side seams */
      k*=1-0.12*g1(yy-(HEM+0.006),0.006)*(0.5+0.5*Math.sin(th*16+nz(x*0.03,y*0.03)*3));   /* gathered where it goes into the jeans */
      k*=1-0.15*sst(1.20,1.33,yy)*sst(0.75,0.97,Math.abs(sth))*sst(-0.3,0.3,front)*0.6;   /* under the arms */
      return k; }}); }
  await tick();
  { const [X0,Y0,w,h]=px("sleeve"); fabric(ctx,X0,Y0,w,h,[214,210,204],{seed:4,wrap:1,fn:(u,v,c,nz,x,y)=>{ let k=1+nz(x*0.25,y*0.5)*0.04+nz(x*1.3,y*1.3)*0.02; const a=u*TAU;
    k*=0.985+0.03*((x>>1)&1);   /* the knit */
    k*=1-0.14*g1(v-0.56,0.05)*(0.5+0.5*Math.sin(v*140+a*2))*(0.4+0.6*Math.max(0,Math.cos(a)));   /* the elbow's folds */
    k*=1-0.10*g1(v-0.93,0.03)*(0.5+0.5*Math.sin(a*5+v*90));   /* the cuff */
    { const f=0.5+0.5*Math.sin(a*3+v*21+nz(x*0.05,y*0.05)*4); k*=1-0.12*f*f*f+0.05*Math.pow(0.5+0.5*Math.sin(a*3+v*21+0.9+nz(x*0.05,y*0.05)*4),8); }   /* the folds along the arm */
    k*=1-0.18*g1(v-0.955,0.004); k*=1-0.07*g1(((u+0.25)%1)-0.5,0.012); return k; }}); }
  await tick();
  { const [X0,Y0,w,h]=px("jeans"); fabric(ctx,X0,Y0,w,h,[40,52,82],{seed:5,wrap:1,fn:(u,v,c,nz,x,y)=>{ const a=u*TAU; let k=1+nz(x*0.3,y*0.3)*0.07;
    k*=0.965+0.07*(((x+y)>>1)&1);   /* the twill */
    k*=1+0.10*sst(0.4,0.9,Math.cos(a))*g1(v-0.30,0.15);   /* worn lighter at the thigh */
    k*=1+0.14*g1(v-0.53,0.04)*Math.max(0,Math.cos(a));   /* the knee */
    k*=1-0.05*g1(v-0.08,0.03)*(0.5+0.5*Math.sin(a*6));   /* whiskers at the top */
    k*=1-0.25*g1(v-0.95,0.04)*(0.5+0.5*Math.sin(v*120+a*3));   /* stacked at the boot */
    const sm=((u+0.25)%1)-0.5; k*=1-0.10*g1(sm,0.008); { const tq=0.12*g1(sm-0.004,0.0016); c[0]=lerp(c[0],92,tq); c[1]=lerp(c[1],80,tq); c[2]=lerp(c[2],68,tq); }   /* the outer seam: a fold of the cloth, its thread hardly seen */
    return k; }}); }
  await tick();
  /* the hands: skin, the nails, creases over the knuckles */
  { const [X0,Y0,w,h]=px("hand"); fabric(ctx,X0,Y0,w,h,SKIN,{seed:6,fn:(u,v,c,nz,x,y)=>{ let k=1+nz(x*0.4,y*0.4)*0.04;
      if(u<0.5){ const a=u*2*TAU, back=Math.cos(a)>0.3; if(v>0.84&&back&&Math.abs(Math.sin(a))<0.55){ c[0]=232; c[1]=192; c[2]=180; k=1.02; }   /* the nail */
        if(back&&(Math.abs(v-0.48)<0.01||Math.abs(v-0.72)<0.008)) k*=0.9;
        c[0]+=6*g1(v-0.95,0.06); }
      else { k*=1-0.05*g1(v-0.25,0.2); }
      return k; }}); }
  /* the boots: brown leather, the sole, a little mud */
  { const [X0,Y0,w,h]=px("boot"); fabric(ctx,X0,Y0,w,h,[92,60,40],{seed:8,fn:(u,v,c,nz,x,y)=>{ let k=1+nz(x*0.2,y*0.2)*0.12+nz(x,y)*0.04; if(u>0.5){ const a=(u-0.5)*2*TAU; if(Math.sin(a)<-0.05){ c[0]=32; c[1]=28; c[2]=26; } if(Math.sin(a)<0.25&&Math.sin(a)>-0.05){ c[0]=70; c[1]=56; c[2]=44; } }
      const mud=sst(0.55,0.85,nz(x*0.15+3,y*0.15)*2+0.5)*(u>0.5?sst(0.3,-0.2,Math.sin((u-0.5)*2*TAU)):0.2); c=mix3(c,[78,62,48],mud*0.7); return k; }}); }
  /* the eyes: the white, the iris (hazel, its darker rim), the pupil, a light spot */
  { const [X0,Y0,w,h]=px("eye"); const img=ctx.createImageData(w,h), d=img.data; for(let y=0;y<h;y++) for(let x=0;x<w;x++){ const u=(x+0.5)/w*2-1, v=(y+0.5)/h*2-1, r=Math.hypot(u,v)/0.98;
      let c=[214,206,200]; c=mix3(c,[196,160,150],0.45*sst(0.50,0.95,r)); c=mul(c,1-0.42*sst(0.02,0.55,-v)-0.18*sst(0.30,0.85,v));   /* the white, pinker toward the sides */
      const ri=Math.sin(31.5*PI/180), rp=Math.sin(11.5*PI/180); const rr=r;
      if(rr<ri*1.06){ const t=rr/ri, an=Math.atan2(v,u); let ic=mix3([128,176,220],[44,90,150],sst(0.25,0.95,t)); ic=mul(ic,0.85+0.3*(0.5+0.5*Math.sin(an*23+t*7))*0.5+0.1*Math.sin(an*57)); ic=mix3(ic,[22,38,66],sst(0.80,1.0,t)); if(rr<rp) ic=[12,10,10]; else ic=mix3(ic,[22,18,16],1-sst(rp,rp*1.25,rr)); c=mix3(c,ic,1-sst(0.98,1.06,t)); }
      const hl=g1(u+0.18,0.06)*g1(v+0.20,0.07); c=mix3(c,[255,255,255],0.85*hl);
      const o=(y*w+x)*4; d[o]=c[0]; d[o+1]=c[1]; d[o+2]=c[2]; d[o+3]=255; } ctx.putImageData(img,X0,Y0); }
  /* the lids: skin, the lash line at the edge */
  { const [X0,Y0,w,h]=px("lid"); fabric(ctx,X0,Y0,w,h,SKIN,{seed:9,fn:(u,v,c)=>{ const up=v<0.5, e=up?v:1-v; let col=null;
      if(up){ const lat=sst(0.35,0.95,u); if(e<0.072+0.020*lat) col=[40,27,24]; else { col=mix3([150,112,112],[208,166,156],sst(0.08,0.24,e)); col=mix3(col,[168,126,124],0.25*g1(e-0.29,0.035)*(0.6+0.4*lat)); col=mix3(col,[218,170,150],sst(0.30,0.42,e)); } }
      else { if(e<0.040) col=[190,140,128]; else if(e<0.062) col=[150,106,98]; else if(e<0.14) col=mix3([208,160,144],[222,174,150],sst(0.062,0.14,e)); }
      if(col){ c[0]=col[0]; c[1]=col[1]; c[2]=col[2]; } return 1; }}); }
  /* the ears: skin, the hollow darker */
  { const [X0,Y0,w,h]=px("ear"); fabric(ctx,X0,Y0,w,h,SKIN,{seed:10,fn:(u,v,c)=>{ const r=Math.hypot(u-0.5,v-0.5)*2; let k=0.97-0.18*sst(0.35,0.05,r)-0.08*g1(r-0.70,0.07)+0.04*g1(r-0.90,0.05)-0.06*g1(r-0.50,0.05); c[0]+=5*sst(0.6,1,r); return k; }}); }
  /* the mouth inside: dark, the upper teeth's edge */
  { const [X0,Y0,w,h]=px("mouth"); fabric(ctx,X0,Y0,w,h,[104,48,48],{seed:11,fn:(u,v,c)=>{ const fr=Math.cos(u*TAU); if(v>0.34&&v<0.47&&fr>0.4){ const tu=Math.abs(((u+0.5)%1)-0.5), gap=Math.min(Math.abs(tu-0.003),Math.abs(tu-0.064),Math.abs(tu-0.112),Math.abs(tu-0.152)); c[0]=180; c[1]=168; c[2]=152; return (0.90-0.30*sst(0.75,0.45,fr))*(1-0.35*sst(0.008,0.0,gap))*(1-0.25*sst(0.40,0.34,v)); } if(v>0.56&&v<0.64&&fr>0.5){ c[0]=140; c[1]=128; c[2]=118; return 0.6; } return 1-0.4*sst(0.2,-0.8,fr); }}); }
  /* the pass: white card, a red band with MEDIA, a grey picture square, lines */
  { const [X0,Y0,w,h]=px("card"); ctx.fillStyle="#f1f1ee"; ctx.fillRect(X0,Y0,w,h); ctx.fillStyle="#b8322a"; ctx.fillRect(X0,Y0,w,Math.round(h*0.22)); ctx.fillStyle="#ffffff"; ctx.font="bold "+Math.round(h*0.13)+"px sans-serif"; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText("MEDIA",X0+w/2,Y0+h*0.115);
    ctx.fillStyle="#9aa0a8"; ctx.fillRect(X0+w*0.1,Y0+h*0.30,w*0.32,h*0.30); ctx.fillStyle="#3a3f46"; for(let i=0;i<4;i++) ctx.fillRect(X0+w*0.5,Y0+h*(0.32+i*0.075),w*(0.40-i*0.06),Math.max(1,h*0.03)); for(let i=0;i<22;i++){ if((i*7)%5<3) ctx.fillRect(X0+w*(0.12+i*0.034),Y0+h*0.72,Math.max(1,w*0.018),h*0.14); }
    ctx.strokeStyle="rgba(0,0,0,0.25)"; ctx.lineWidth=Math.max(1,S/512); ctx.strokeRect(X0+0.5,Y0+0.5,w-1,h-1); }
  /* the microphone: black handle, the grey grille, the flag (plain blue with a white band) */
  { const [X0,Y0,w,h]=px("mic"); ctx.fillStyle="#1d4f86"; ctx.fillRect(X0,Y0,w/2,h/2); ctx.fillStyle="#e9edf2"; ctx.fillRect(X0,Y0+h*0.18,w/2,h*0.12); ctx.fillStyle="#141414"; ctx.fillRect(X0,Y0+h/2,w/2,h/2); ctx.fillStyle="#2a2a2a"; for(let i=0;i<6;i++) ctx.fillRect(X0,Y0+h/2+h*0.08*i,w/2,1);
    const img=ctx.createImageData(w/2,h/2), d=img.data; for(let y=0;y<h/2;y++) for(let x=0;x<w/2;x++){ const k=((x+y)%3===0||(x-y+99)%3===0)?70:118, o=(y*(w/2)+x)*4; d[o]=k; d[o+1]=k+2; d[o+2]=k+6; d[o+3]=255; } ctx.putImageData(img,X0+w/2,Y0); }
  /* the cord: charcoal with a thin light edge */
  { const [X0,Y0,w,h]=px("cord"); ctx.fillStyle="#6e2a30"; ctx.fillRect(X0,Y0,w,h); ctx.fillStyle="#9a5052"; ctx.fillRect(X0,Y0,w,Math.max(1,h*0.12)); ctx.fillRect(X0,Y0+h-Math.max(1,h*0.12),w,Math.max(1,h*0.12)); }
  /* the collar */
  { const [X0,Y0,w,h]=px("collar"); fabric(ctx,X0,Y0,w,h,[38,46,60],{seed:12,fn:(u,v,c,nz,x,y)=>{ let k=1+nz(x*0.3,y*0.3)*0.05; if(v>0.5) k*=0.72; if(Math.abs(v-0.55)<0.06) k*=0.85; return k; }}); }
  /* the ear piece: skin-clear */
  { const [X0,Y0,w,h]=px("piece"); ctx.fillStyle="#d9c2b2"; ctx.fillRect(X0,Y0,w/2,h/2); ctx.fillStyle="#b8c2c8"; ctx.fillRect(X0+w/2,Y0+h/2,w/2,h/2); }
  return cv; }
async function paintHair(W,H,lite){
  const cv=canvas(W,H), ctx=cv.getContext("2d"), rnd=rng(4411); ctx.clearRect(0,0,W,H);
  /* the cap (left half of the top): strands along v, opaque, lighter on top */
  const strands=(x0,y0,w,h,n,alphaEnds,base)=>{ for(let i=0;i<n;i++){ const x=x0+rnd()*w, sh=rnd(), c=mix3([150,130,100],[246,240,224],Math.pow(sh,0.75)), a=alphaEnds?0.55+0.45*rnd():0.9;
      ctx.strokeStyle="rgba("+Math.round(c[0])+","+Math.round(c[1])+","+Math.round(c[2])+","+a.toFixed(2)+")"; ctx.lineWidth=Math.max(1,W/512*(0.8+rnd()*1.2)); const ends=0.62+0.38*Math.pow(rnd(),0.45); ctx.beginPath(); let xx=x; ctx.moveTo(xx,y0); const st=8; for(let k=1;k<=st;k++){ xx+=(rnd()-0.5)*w*0.012; ctx.lineTo(xx,y0+h*k/st*(alphaEnds?ends:1)); } ctx.stroke(); } };
  ctx.fillStyle="#bba98a"; ctx.fillRect(0,0,W,H*0.5);
  strands(0,0,W,H*0.5,lite?900:2400,false);
  /* the hair line: no hard edge, short hairs reach out over the dark of the scalp */
  ctx.clearRect(0,0,W,H*0.028); for(let i=0;i<(lite?500:1400);i++){ const x=rnd()*W, y1=H*(0.028+0.012*rnd()), y0=H*0.028*Math.pow(rnd(),0.6), c=mix3([160,140,110],[236,228,206],Math.pow(rnd(),0.9));
    ctx.strokeStyle="rgba("+Math.round(c[0])+","+Math.round(c[1])+","+Math.round(c[2])+",0.95)"; ctx.lineWidth=Math.max(1,W/512); ctx.beginPath(); ctx.moveTo(x,y1); ctx.lineTo(x+(rnd()-0.5)*W*0.004,y0); ctx.stroke(); }
  /* the tail and the loose strands (bottom half): strands with free ends */
  ctx.fillStyle="rgba(186,170,140,1)"; ctx.fillRect(W*0.25,H*0.5,W*0.5,H*0.33);
  strands(W*0.25,H*0.5,W*0.5,H*0.5,lite?700:1800,true);
  /* lashes */
  for(let i=0;i<(lite?80:180);i++){ const y=H*(0.60+0.30*rnd()), l=0.55+0.45*rnd(); ctx.strokeStyle="rgba(20,13,10,0.95)"; ctx.lineWidth=Math.max(1,H/900); ctx.beginPath(); ctx.moveTo(W*0.82,y); ctx.quadraticCurveTo(W*(0.82+0.03*l),y+(rnd()-0.5)*H*0.004,W*(0.82+0.06*l),y+(rnd()-0.5)*H*0.010); ctx.stroke(); }
  /* the band */
  ctx.fillStyle="#141416"; ctx.fillRect(W*0.90,H*0.92,W*0.06,H*0.06);
  return cv; }

/* ================= THE MATERIALS: soft skin light (the light wraps round the skin and turns warm where it fades), the shine by vertex ================= */
/* her shadow lookup: the game's shadow texels are some 3 cm wide, a plain lookup draws them as steps on her clothes and face; here every sample
   is the blend of its four texels and nine samples spread the edge into a soft shade (her two materials only, never on the cheap picture) */
const MXSH="#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0\nfloat mxCmp(sampler2D m,vec2 uv,float z){ return step(z,unpackRGBAToDepth(texture2D(m,uv))); }\n"+
  "float mxLerp(sampler2D m,vec2 size,vec2 uv,float z){ vec2 ts=1.0/size; vec2 c=uv*size+0.5; vec2 f=fract(c); vec2 b=(floor(c)-0.5)*ts; return mix(mix(mxCmp(m,b,z),mxCmp(m,b+vec2(ts.x,0.0),z),f.x),mix(mxCmp(m,b+vec2(0.0,ts.y),z),mxCmp(m,b+ts,z),f.x),f.y); }\n"+
  "float mxShadow(sampler2D m,vec2 size,float bias,float radius,vec4 sc){ sc.xyz/=sc.w; sc.z+=bias; if(sc.x<0.0||sc.x>1.0||sc.y<0.0||sc.y>1.0||sc.z>1.0) return 1.0; vec2 ts=1.0/size; float s=0.0;"+
  " for(int i=-1;i<=1;i++){ for(int j=-1;j<=1;j++){ s+=mxLerp(m,size,sc.xy+vec2(float(i),float(j))*ts,sc.z); } } return s/9.0; }\n#endif\n";
function softShadow(sh,THREE){
  sh.fragmentShader=sh.fragmentShader.replace("#include <shadowmap_pars_fragment>","#include <shadowmap_pars_fragment>\n"+MXSH)
    .replace("#include <lights_fragment_begin>",THREE.ShaderChunk.lights_fragment_begin.split("getShadow( directionalShadowMap[ i ]").join("mxShadow( directionalShadowMap[ i ]")); }
function skinPatch(sh,phong){
  sh.fragmentShader=sh.fragmentShader.replace("#include <map_fragment>","#include <map_fragment>\ndiffuseColor.rgb*=mix(1.0,"+(phong?"0.72":"0.92")+",vMat.x);");
  /* (the cheap picture has no tone curve: the skin's light is bent softly before it would burn white, its colour kept) */
  if(phong) sh.fragmentShader=sh.fragmentShader.replace("#include <tonemapping_fragment>","{ float mxL=dot(gl_FragColor.rgb,vec3(0.2126,0.7152,0.0722)); float mxK=mxL<0.42?mxL:0.42+0.40*(1.0-exp(-(mxL-0.42)/0.40)); gl_FragColor.rgb*=mix(1.0,mxK/max(mxL,1e-4),vMat.x); }\n#include <tonemapping_fragment>");
  sh.vertexShader=sh.vertexShader.replace("#include <common>","#include <common>\nattribute vec2 aMat; varying vec2 vMat;").replace("#include <begin_vertex>","#include <begin_vertex>\nvMat=aMat;");
  sh.fragmentShader=sh.fragmentShader.replace("#include <common>","#include <common>\n#define WRAP "+(phong?"0.28":"0.16")+"\nvarying vec2 vMat;\nvec3 mxSkinIrr(vec3 n,vec3 l,vec3 col,vec3 irr){ float nl=dot(n,l); float w=clamp((nl+WRAP)/(1.0+WRAP),0.0,1.0); vec3 tint=mix(vec3(1.0),vec3(1.0,0.80,0.74),clamp(1.0-abs(nl-0.02)*3.5,0.0,1.0)*0.32); return mix(irr,w*col*tint*0.94,vMat.x); }")
    .split("reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );").join("reflectedLight.directDiffuse += mxSkinIrr( geometryNormal, directLight.direction, directLight.color, irradiance ) * BRDF_Lambert( material.diffuseColor );");
  if(phong) sh.fragmentShader=sh.fragmentShader.replace("#include <specularmap_fragment>","float specularStrength=vMat.y;").replace("#include <lights_phong_fragment>","#include <lights_phong_fragment>\nmaterial.specularShininess=mix(10.0,90.0,vMat.y);");
  else sh.fragmentShader=sh.fragmentShader.replace("#include <roughnessmap_fragment>","#include <roughnessmap_fragment>\nroughnessFactor=mix(0.92,0.10,vMat.y);");
}

export async function createLady(o){
  o=o||{}; const THREE=o.THREE, lite=!!o.lite;
  const Q=lite?{hc:44,hsTop:0.018,hsFace:0.0042,hsNeck:0.014,eyeR:7,eyeC:12,lidC:9,lidR:4,earR:9,earC:14,tc:34,tsub:2,tsh:5,colC:16,armC:12,armA:5,armE:4,armF:5,legC:12,legT:6,legK:4,legS:6,bootC:10,bootF:10,
      palmC:12,fingC:8,micC:10,micR:6,cordN:10,capA:32,capB:9,ponyN:10,ponyC:8,wisps:0,tex:512,htex:256}
    :{hc:64,hsTop:0.012,hsFace:0.0030,hsNeck:0.010,eyeR:10,eyeC:18,lidC:13,lidR:6,earR:9,earC:16,tc:52,tsub:3,tsh:7,colC:24,armC:16,armA:8,armE:6,armF:8,legC:16,legT:9,legK:6,legS:9,bootC:14,bootF:14,
      palmC:12,fingC:8,micC:14,micR:9,cordN:16,capA:40,capB:14,ponyN:16,ponyC:12,wisps:0,tex:1024,htex:512};
  const t0=(typeof performance!=="undefined"?performance.now():Date.now());
  /* ---- the bones ---- */
  const bones=SK.B.map(q=>{ const b=new THREE.Bone(); b.name="lady-"+q[0]; return b; });
  SK.B.forEach((q,i)=>{ const b=bones[i]; if(q[1]){ const p=SK.B[BI[q[1]]]; b.position.set(q[2]-p[2],q[3]-p[3],q[4]-p[4]); bones[BI[q[1]]].add(b); } else b.position.set(q[2],q[3],q[4]); });
  /* ---- the body ---- */
  const B=Build();
  const head=buildHead(B,Q); buildEyes(B,Q); buildLids(B,Q); buildMouth(B,Q); buildEars(B,Q); await tick();
  buildTorso(B,Q); const arms=buildArms(B,Q); buildLegs(B,Q); await tick();
  /* the hands on the wrists: the left hangs (its back outward), the right holds the microphone */
  const hf={};
  for(const s of [-1,1]){ const k=s<0?"L":"R", A=arms[k], X=nrm(sub(A.Wr,A.E));
    let Y; if(s<0){ Y=nrm(sub([0,0,-1],mul(X,dot([0,0,-1],X)))); } else { Y=nrm(sub([0.0,0.35,1],mul(X,dot([0.0,0.35,1],X)))); Y=nrm(sub([0.15,0.25,1.0],mul(X,dot([0.15,0.25,1.0],X)))); }
    let Lt=cross(X,Y); if(s<0){ if(Lt[0]<0) Lt=mul(Lt,-1); } else { if(Lt[1]<0) Lt=mul(Lt,-1); }
    hf[k]=[A.Wr,X,Y,Lt]; buildHand(B,Q,s,s>0,hf[k],"hand"+k); }
  const mic=buildMic(B,Q,hf.R); buildPass(B,Q); buildPiece(B,Q); await tick();
  const H=Build(); buildHair(H,Q); await tick();
  /* ---- the sheets ---- */
  const S=Q.tex, cvB=await paintBody(S,head,lite), cvH=await paintHair(Q.htex,Q.htex*2,lite); await tick();
  const texB=new THREE.CanvasTexture(cvB); texB.flipY=false; texB.colorSpace=THREE.SRGBColorSpace; texB.anisotropy=lite?1:4; texB.generateMipmaps=true; texB.minFilter=THREE.LinearMipmapLinearFilter;
  const texH=new THREE.CanvasTexture(cvH); texH.flipY=false; texH.colorSpace=THREE.SRGBColorSpace; texH.wrapS=THREE.RepeatWrapping;
  /* ---- the meshes ---- */
  function geo(Bd){ const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(Bd.p,3)); g.setAttribute("normal",new THREE.Float32BufferAttribute(Bd.n,3)); g.setAttribute("uv",new THREE.Float32BufferAttribute(Bd.uv,2));
    g.setAttribute("skinIndex",new THREE.Uint16BufferAttribute(Bd.si,4)); g.setAttribute("skinWeight",new THREE.Float32BufferAttribute(Bd.sw,4)); g.setAttribute("aMat",new THREE.Float32BufferAttribute(Bd.m,2));
    const n=Bd.p.length/3; g.setIndex(n>65535?new THREE.Uint32BufferAttribute(Bd.ix,1):new THREE.Uint16BufferAttribute(Bd.ix,1)); g.computeBoundingSphere(); return g; }
  const gB=geo(B), gH=geo(H);
  const mB=lite?new THREE.MeshPhongMaterial({map:texB,specular:new THREE.Color(0x3a3a3a),shininess:30}):new THREE.MeshStandardMaterial({map:texB,roughness:0.6,metalness:0.0,envMapIntensity:0.35});
  mB.onBeforeCompile=sh=>{ skinPatch(sh,lite); if(!lite) softShadow(sh,THREE); }; mB.customProgramCacheKey=()=>"mx-lady-body-"+(lite?"lo":"hi");
  const mH=lite?new THREE.MeshLambertMaterial({map:texH,alphaTest:0.5,side:THREE.DoubleSide}):new THREE.MeshStandardMaterial({map:texH,alphaTest:0.5,side:THREE.DoubleSide,roughness:0.50,metalness:0,envMapIntensity:0.34});
  if(!lite){ mH.onBeforeCompile=sh=>softShadow(sh,THREE); mH.customProgramCacheKey=()=>"mx-lady-hair-hi"; }
  const root=new THREE.Group(); root.name="mx-lady";
  const body=new THREE.SkinnedMesh(gB,mB), hair=new THREE.SkinnedMesh(gH,mH); body.name="mx-lady-body"; hair.name="mx-lady-hair";
  body.add(bones[0]); root.add(body); root.add(hair);
  root.updateMatrixWorld(true);
  const skeleton=new THREE.Skeleton(bones); body.bind(skeleton); hair.bind(skeleton);
  for(const m of [body,hair]){ m.frustumCulled=false; m.castShadow=!lite; m.receiveShadow=!lite; }
  hair.renderOrder=1;
  /* the soft shade under her (contact) */
  const sc=canvas(64,64), sx=sc.getContext("2d"), gr=sx.createRadialGradient(32,32,2,32,32,31); gr.addColorStop(0,"rgba(0,0,0,0.55)"); gr.addColorStop(0.5,"rgba(0,0,0,0.30)"); gr.addColorStop(1,"rgba(0,0,0,0)"); sx.fillStyle=gr; sx.fillRect(0,0,64,64);
  const texS=new THREE.CanvasTexture(sc), blob=new THREE.Mesh(new THREE.PlaneGeometry(0.62,0.50),new THREE.MeshBasicMaterial({map:texS,transparent:true,depthWrite:false,opacity:lite?0.85:0.55,toneMapped:false}));
  blob.rotation.x=-PI/2; blob.position.set(0.02,0.004,0); blob.frustumCulled=false; blob.renderOrder=0; root.add(blob);
  /* the hand the microphone hangs on: on her right hand's bone, +z along the microphone */
  const hand=new THREE.Object3D(); hand.name="mx-lady-hand"; bones[BI.handR].add(hand);
  { const F=hf.R, ax=nrm(add(add(mul(F[1],MA[0]),mul(F[2],MA[1])),mul(F[3],MA[2]))), g0=add(add(mul(F[1],mic.g0[0]),mul(F[2],mic.g0[1])),mul(F[3],mic.g0[2]));
    hand.position.set(g0[0],g0[1],g0[2]); const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,1),new THREE.Vector3(ax[0],ax[1],ax[2])); hand.quaternion.copy(q); }
  const ms=((typeof performance!=="undefined"?performance.now():Date.now())-t0);
  /* ---- the life of her: see animate() ---- */
  const L={root,hand,mic:true,ownMic:true,bones,skeleton,body,hair,blob};
  const A=animator(THREE,L,hf,arms,mic);
  L.update=A.update;
  L.info=()=>({tris:(gB.index.count+gH.index.count)/3+2,calls:3,verts:gB.attributes.position.count+gH.attributes.position.count,tex:[S,Q.htex],ms:Math.round(ms),lite});
  L.dispose=()=>{ try{ if(root.parent) root.parent.remove(root); }catch(e){} gB.dispose(); gH.dispose(); mB.dispose(); mH.dispose(); texB.dispose(); texH.dispose(); texS.dispose(); blob.geometry.dispose(); blob.material.dispose(); skeleton.dispose(); };
  return L; }

/* ================= HER LIFE: the weight on one leg, the breath, the look, the blink, the lips, the microphone ================= */
function animator(THREE,L,hf,arms,mic){
  const V3=THREE.Vector3, Q4=THREE.Quaternion, M4=THREE.Matrix4, bones=L.bones, NB=bones.length, PAR=SK.B.map(q=>q[1]?BI[q[1]]:-1);
  const MP=[], MQ=[]; for(let i=0;i<NB;i++){ MP.push(new V3()); MQ.push(new Q4()); }
  const BPv=i=>new V3(SK.B[i][2],SK.B[i][3],SK.B[i][4]), HIP0=bones[BI.hips].position.clone();
  /* model space (her own: on the ground, looking along +x): position and turn of every bone, parents first */
  const fk=i=>{ const b=bones[i], p=PAR[i]; if(p<0){ MP[i].copy(b.position); MQ[i].copy(b.quaternion); return; } MP[i].copy(b.position).applyQuaternion(MQ[p]).add(MP[p]); MQ[i].multiplyQuaternions(MQ[p],b.quaternion); };
  const qi=new Q4(), e=new THREE.Euler(0,0,0,"YZX");
  const setModelQ=(i,q)=>{ qi.copy(MQ[PAR[i]]).invert(); bones[i].quaternion.multiplyQuaternions(qi,q); fk(i); };
  const setE=(i,x,y,z)=>{ e.set(x,y,z,"YZX"); bones[i].quaternion.setFromEuler(e); fk(i); };
  /* the turn that carries one pair of directions (a main one and a side one) onto another */
  const ba0=new V3(), bb0=new V3(), bc0=new V3(), ba1=new V3(), bb1=new V3(), bc1=new V3(), m0=new M4(), m1=new M4();
  function basisQ(out,a0,b0,a1,b1){ ba0.copy(a0).normalize(); bb0.copy(b0).addScaledVector(ba0,-b0.dot(ba0)).normalize(); bc0.crossVectors(ba0,bb0);
    ba1.copy(a1).normalize(); bb1.copy(b1).addScaledVector(ba1,-b1.dot(ba1)).normalize(); bc1.crossVectors(ba1,bb1);
    m0.makeBasis(ba0,bb0,bc0).transpose(); m1.makeBasis(ba1,bb1,bc1).multiply(m0); return out.setFromRotationMatrix(m1); }
  /* two bones reaching a point (the knee or the elbow bends toward the pole) */
  function chain(a,b,c,bend){ const A=BPv(BI[a]), B_=BPv(BI[b]), C=BPv(BI[c]), U0=B_.clone().sub(A), F0=C.clone().sub(B_), d0=C.clone().sub(A).normalize();
    let B0=bend?new V3(bend[0],bend[1],bend[2]):U0.clone().addScaledVector(d0,-U0.dot(d0)); B0.addScaledVector(d0,-B0.dot(d0)).normalize();
    return {a:BI[a],b:BI[b],c:BI[c],U0,F0,B0,l1:U0.length(),l2:F0.length()}; }
  const LEG={L:chain("thighL","shinL","footL",[1,0,0]),R:chain("thighR","shinR","footR",[1,0,0])}, ARM=chain("armR","foreR","handR",null);
  const kd=new V3(), kh=new V3(), kp=new V3(), kE=new V3(), kU=new V3(), kF=new V3(), qa=new Q4(), qb=new Q4();
  function ik2(c,T,pole){ const S=MP[c.a]; kd.copy(T).sub(S); let dl=kd.length(); const mx=(c.l1+c.l2)*0.9992, mn=Math.abs(c.l1-c.l2)+0.02; dl=clamp(dl,mn,mx); kh.copy(kd).normalize();
    kp.copy(pole).addScaledVector(kh,-pole.dot(kh)); if(kp.lengthSq()<1e-8) kp.set(1,0,0); kp.normalize();
    const ca=clamp((c.l1*c.l1+dl*dl-c.l2*c.l2)/(2*c.l1*dl),-1,1), sa=Math.sqrt(1-ca*ca);
    kE.copy(S).addScaledVector(kh,c.l1*ca).addScaledVector(kp,c.l1*sa); kU.copy(kE).sub(S); kF.copy(S).addScaledVector(kh,dl).sub(kE);
    basisQ(qa,c.U0,c.B0,kU,kp); setModelQ(c.a,qa); basisQ(qb,c.F0,c.B0,kF,kp); setModelQ(c.b,qb); return dl; }
  /* the microphone in the hand: its axis and where its ball sits (from the wrist, at rest) */
  const F=hf.R, MAX=new V3(), MBK=new V3(), MOFF=new V3();
  { const ax=nrm(add(add(mul(F[1],MA[0]),mul(F[2],MA[1])),mul(F[3],MA[2]))), g0=add(add(mul(F[1],mic.g0[0]),mul(F[2],mic.g0[1])),mul(F[3],mic.g0[2]));
    MAX.set(ax[0],ax[1],ax[2]); MBK.set(F[2][0],F[2][1],F[2][2]); MOFF.set(g0[0]+ax[0]*0.098,g0[1]+ax[1]*0.098,g0[2]+ax[2]*0.098); }
  const FEET={L:BPv(BI.footL).add(new V3(-0.012,0,-0.012)),R:BPv(BI.footR).add(new V3(0.055,0,0.030))};
  const MOUTH=new V3(0.095,-0.0065,0), EYEM=new V3(HO[0]+EYE_X-SK.B[BI.head][2],HO[1]-SK.B[BI.head][3],0);
  /* the things she looks at, in her own space */
  const inv=new M4(), rider=new V3(0.77,1.66,0), camW=new V3(), camL=new V3(), camPrev=new V3(), gaze=new V3(), gazeS=new V3(0.77,1.70,0), t1=new V3(), t2=new V3(), t3=new V3(), t4=new V3(), t5=new V3(), up=new V3(0,1,0), qh=new Q4();
  let camSeen=false, camNew=false;
  L.body.onBeforeRender=function(r,s,cam){ if(cam&&cam.isPerspectiveCamera){ camW.setFromMatrixPosition(cam.matrixWorld); camSeen=true; camNew=true; } };
  const R=rng(20261227), LR=["L","R"], TG=[0,0,0], VEL=[0,0,0], EYB=[BI.eyeL,BI.eyeR], LUB=[BI.lidUL,BI.lidUR], LDB=[BI.lidDL,BI.lidDR];
  const S={blinkT:1.6,blinkS:-9,jaw:0,w:-1,wT:-1,wNext:9+R()*6,cheat:0,go:0,idle:1,nodS:-9,nodNext:1.5,tilt:0,lensOn:-9,lensEnd:-9,lensNext:5+R()*5,pv:[0,0,0],ps:[0,0,0],hp:[0,0,0],first:true,talk:0};
  function update(dt,t,st){ st=st||{}; dt=clamp(dt||0,0,0.1);
    /* ---- what is round her ---- */
    L.root.updateWorldMatrix(true,false); inv.copy(L.root.matrixWorld).invert();
    if(st.mouth&&st.mouth.length===3){ rider.set(st.mouth[0],st.mouth[1],st.mouth[2]).applyMatrix4(inv); if(!(rider.x>0.2&&rider.x<2.5)) rider.set(0.77,1.66,0); }
    let cut=false, ac=0; if(camSeen){ camL.copy(camW).applyMatrix4(inv); if(camNew){ cut=camL.distanceTo(camPrev)>0.35; camPrev.copy(camL); camNew=false; } ac=Math.atan2(-camL.z,camL.x); }
    const ask=st.ask?1:0, talk=st.talk?1:0; S.talk+=(talk-S.talk)*Math.min(1,dt*3);
    /* ---- the weight: on one leg, now and then onto the other ---- */
    if(t>S.wNext){ S.wT=-S.wT; S.wNext=t+10+R()*8; }
    S.w+=(S.wT-S.w)*Math.min(1,dt*1.6); const w=S.w;
    /* ---- open to the lens a little (the turn jumps with a cut, else it follows slowly) ---- */
    const want=camSeen?clamp(ac,-1.0,1.0)*0.36:0; if(cut||S.first) S.cheat=want; else S.cheat+=(want-S.cheat)*Math.min(1,dt*0.8);
    const yawR=clamp(Math.atan2(-rider.z,rider.x),-0.6,0.6), yaw=yawR*0.7+S.cheat;
    /* ---- the hips: over the leg that carries her, the other side lower; a slow sway ---- */
    const sw=0.005*Math.sin(t*0.37)+0.003*Math.sin(t*0.91+1), sz=0.004*Math.sin(t*0.53+2);
    bones[BI.root].quaternion.identity(); fk(BI.root);
    const hb=bones[BI.hips]; hb.position.set(HIP0.x+sw,HIP0.y-0.010-0.008*Math.abs(w),HIP0.z+0.026*w+sz); e.set(-0.070*w,yaw*0.55,0.010,"YZX"); hb.quaternion.setFromEuler(e); fk(BI.hips);
    /* (the leg that carries her stays straight: if the hips went past its reach they come down) */
    { let over=0; for(let j=0;j<2;j++){ const k=LR[j], c=LEG[k]; t1.copy(bones[c.a].position).applyQuaternion(MQ[BI.hips]).add(MP[BI.hips]); over=Math.max(over,t1.distanceTo(FEET[k])-(c.l1+c.l2)*0.997); }
      if(over>0){ hb.position.y-=over; fk(BI.hips); } }
    /* ---- the back: the other way, the breath ---- */
    const br=Math.sin(t*TAU/4.3), u=sst(0,1,S.go);
    setE(BI.spine1,0.030*w,yaw*0.25,0.004*br-0.004);
    setE(BI.spine2,0.018*w,yaw*0.20+0.12*u,0.010*br+0.012);
    /* ---- the look: the rider's eyes, now and then the lens while she asks ---- */
    if(ask&&camSeen&&Math.abs(ac)<1.75&&t>S.lensNext){ S.lensOn=t; S.lensEnd=t+1.1+R()*0.7; S.lensNext=t+8+R()*7; S.blinkT=t; }
    const lens=t<S.lensEnd&&ask&&camSeen; if(!lens&&t>=S.lensEnd&&S.lensEnd>0&&t-S.lensEnd<dt*1.5) S.blinkT=t;
    if(lens) gaze.copy(camL); else gaze.set(rider.x,rider.y+0.075,rider.z);
    if(S.first) gazeS.copy(gaze); else gazeS.lerp(gaze,Math.min(1,dt*(lens?5:4)));
    t1.copy(gazeS).sub(MP[BI.spine2]).applyQuaternion(qi.copy(MQ[BI.spine2]).invert()); t1.y-=0.36;
    let ly=Math.atan2(-t1.z,t1.x), lp=Math.atan2(t1.y,Math.hypot(t1.x,t1.z)); ly=clamp(ly,-1.1,1.1); lp=clamp(lp,-0.30,0.40);
    /* nods while he talks, a tilt of the head; a little with her own words */
    if(talk&&t>S.nodNext){ S.nodS=t; S.nodNext=t+2.0+R()*2.6; }
    const nu=(t-S.nodS)/0.6, nod=nu>0&&nu<1?-0.085*Math.sin(nu*PI):0;
    S.tilt+=((talk?0.075:0.02)-S.tilt)*Math.min(1,dt*1.2);
    setE(BI.neck,-0.012*w,ly*0.38,lp*0.20-0.02);
    setE(BI.head,S.tilt*(yawR>=0?1:-1)*0.8,ly*0.62,lp*0.38+nod-0.03*S.jaw+0.01);
    /* ---- the eyes: straight at the point (they lead the head), the lids follow the eyes ---- */
    t2.copy(EYEM).applyQuaternion(MQ[BI.head]).add(MP[BI.head]); t1.copy(gaze).sub(t2).applyQuaternion(qi.copy(MQ[BI.head]).invert());
    const ey=clamp(Math.atan2(-t1.z,t1.x),-0.42,0.42), ep=clamp(Math.atan2(t1.y,Math.hypot(t1.x,t1.z)),-0.30,0.26);
    if(t>=S.blinkT){ S.blinkS=t; S.blinkT=t+3+R()*3; }
    const bu=t-S.blinkS, bl=bu<0.075?bu/0.075:bu<0.23?1-(bu-0.075)/0.155:0;
    for(let k=0;k<2;k++){ setE(EYB[k],0,ey,ep); setE(LUB[k],0,ey*0.15,-0.62*bl+(ep<0?0.75*ep:0.35*ep)); setE(LDB[k],0,ey*0.1,0.10*bl+0.30*ep); }
    /* ---- the lips: her voice ---- */
    const jw=ask?clamp(st.level||0,0,1):0; S.jaw+=(jw-S.jaw)*Math.min(1,dt*(jw>S.jaw?22:12)); setE(BI.jaw,0,0,-0.006-0.050*S.jaw);
    /* ---- the shoulders: the breath, the right one up a little with the arm ---- */
    const raise=0.4+0.6*u; setE(BI.clavL,0.010*br+0.01,0,0); setE(BI.clavR,-0.010*br-0.035*raise,-0.04*u,0);
    /* ---- the left arm hangs, a little away from the hip ---- */
    setE(BI.armL,-0.030+0.012*Math.max(0,-w)+0.006*Math.sin(t*0.6),0,-0.006+0.008*Math.sin(t*0.45)); setE(BI.foreL,0.10,0.10,0.05); setE(BI.handL,0.04,0,0.02);
    /* ---- the microphone: at her own mouth while she asks, at his while he answers, one smooth way between ---- */
    const gt=typeof st.go==="number"?clamp(st.go,0,1):talk; S.go+=(gt-S.go)*Math.min(1,dt*4.5);
    S.idle+=(((!ask&&!talk)?1:0)-S.idle)*Math.min(1,dt*2.0);
    const fwd=t3.set(1,0,0).applyQuaternion(MQ[BI.spine2]); fwd.y=0; fwd.normalize();
    const rgt=t4.set(0,0,1).applyQuaternion(MQ[BI.spine2]); rgt.y=0; rgt.normalize();
    const mth=t2.copy(MOUTH).applyQuaternion(MQ[BI.head]).add(MP[BI.head]);
    /* her end: in front of her chin, a hand below the mouth */
    const her=t5.copy(mth).addScaledVector(fwd,0.125).addScaledVector(rgt,0.035); her.y-=0.060+0.13*S.idle;
    /* his end: a hand from his mouth toward her, a little below */
    t1.copy(mth).sub(rider); t1.y=0; t1.normalize();
    kU.copy(rider).addScaledVector(t1,0.125); kU.y-=0.055;
    const M=kF.copy(her).lerp(kU,u); M.y-=0.035*Math.sin(PI*u);
    /* the ball looks at the mouth that speaks */
    t1.copy(mth).sub(her).normalize(); t2.copy(rider).sub(kU).normalize(); const A=t1.lerp(t2,u).normalize();
    const back=t2.copy(rgt).addScaledVector(up,0.35).addScaledVector(fwd,0.1);
    basisQ(qh,MAX,MBK,A,back);
    /* the wrist from the ball; the arm reaches it (the elbow down and out) */
    fk(BI.armR); kE.copy(MOFF).applyQuaternion(qh); const Wt=kd.copy(M).sub(kE);
    kp.set(-0.35,-1,0.55).applyQuaternion(MQ[BI.spine2]);
    t1.copy(Wt); ik2(ARM,t1,kp); setModelQ(BI.handR,qh);
    /* ---- the legs: the feet stay where they stand ---- */
    for(let k=0;k<2;k++){ const s=LR[k], c=LEG[s]; fk(c.a); t1.set(Math.cos(yaw*0.5),0.0,-Math.sin(yaw*0.5)+(k?0.18:-0.12)); ik2(c,FEET[s],t1); setModelQ(c.c,qi.identity()); }
    /* ---- the tail: it hangs, it swings behind the head's moves ---- */
    t1.set(1,0,0).applyQuaternion(MQ[BI.head]); t2.set(0,1,0).applyQuaternion(MQ[BI.head]);
    const hp=Math.asin(clamp(t1.y,-1,1)), hy=Math.atan2(-t1.z,t1.x), hr=Math.atan2(-t2.z*Math.cos(hy)-t2.x*Math.sin(hy),t2.y);
    const tg=TG, vel=VEL, idt=1/(dt||1/60); tg[0]=-0.75*hp; tg[1]=0; tg[2]=-0.6*hr; vel[0]=(hp-S.hp[0])*idt; vel[1]=(hy-S.hp[1])*idt; vel[2]=(hr-S.hp[2])*idt; S.hp[0]=hp; S.hp[1]=hy; S.hp[2]=hr;
    for(let k=0;k<3;k++){ const tgt=tg[k]-(S.first?0:0.05*clamp(vel[k],-3,3)); if(S.first){ S.ps[k]=tgt; S.pv[k]=0; } else { const acc=(tgt-S.ps[k])*80-2*0.35*9*S.pv[k]; S.pv[k]+=acc*dt; S.ps[k]+=S.pv[k]*dt; } }
    setE(BI.pony0,S.ps[2]*0.5,S.ps[1]*0.4,S.ps[0]*0.55); setE(BI.pony1,S.ps[2]*0.35,0,S.ps[0]*0.30+0.02*Math.sin(t*0.8)); setE(BI.pony2,S.ps[2]*0.2,0,S.ps[0]*0.15);
    S.first=false; }
  return {update}; }
