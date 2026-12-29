/* MOTOCROSS WAR 3D - THE CREW'S BODY, MADE IN CODE (2026-12-28; the owner: "Stop making people look like blocks", "They do not look like real humans at all").
   The figure every man and woman beside the track and on the interview stage is drawn with (r3d-crew-body.js puts it into its one instanced geometry and bends it in its vertex shader, as before):
   a man of 1.79 m, 7.6 heads high; shoulders that fall from the neck and round over the deltoids (49 cm across them in a shirt, two heads), a chest with depth, a waist, a seat, arms that taper from the
   deltoid over the biceps to the elbow and the forearm to the wrist, the hands down to the middle of the thigh with the fingers bent in and a thumb; trousers that hang, fold at the knee and bunch over
   work boots with a toe box, a heel and a sole; a neck; a head of 23 cm on it with a skull, a brow, eye sockets, cheekbones, a nose, a mouth, a chin, a jaw and ears; hair with a hairline, a cap with a
   curved bill, a woman's ponytail. The clothes are their own shells: the top's hem over the belt, the vest standing off the shirt with its armholes, a collar, cuffs, the trousers' hem.
   The shade the body casts on itself (the armpits, between the legs, under the chin, inside the ears, the arms on the sides) is baked into its grey when it is made (a rough body of round solids is asked
   how open the space over each point is). Everything is built here, once a tier, when the first world is made (a few thousand vertices, no file to load). Nothing allocated per frame.
   crewShape(lv) -> {P, N, G, J, W, U, I} (lv 0 the better screens, 1 the Fire TV, 2 the photo cards: twice the sides): per vertex position, normal, grey, [joint, zone, u, v], [second joint, its weight],
   [s, t, region of the sheet]; triangles. The joints and zones are r3d-crew-body.js's: 0 hips, 1 chest, 2 head, 3 / 4 left upper arm / forearm, 5 / 6 right, 7 / 8 left thigh / shin, 9 / 10 right;
   zones 1 top, 2 trousers, 4 skin, 9 cap, 14 sleeves, 16 hands, 17 boots, 18 the vest, 19 hair, 20 ponytail. Facing +x, +z is his right; standing, arms hanging (r3d-crew-body.js HIP .. SHZ). */
const PI=Math.PI, TAU=PI*2, cl=(x,a,b)=>x<a?a:x>b?b:x, sst=(a,b,x)=>{ const t=cl((x-a)/(b-a),0,1); return t*t*(3-2*t); }, bump=(x,c,w)=>{ const d=(x-c)/w; return Math.exp(-d*d); };
/* regions of the sheet (r3d-crew-body.js) */
const R_FACE=1, R_TOP=2, R_TROU=3, R_SLV=4, R_SKIN=5, R_HAND=6, R_BOOT=7, R_CAP=8, R_VEST=11;
const SHZ=0.19;
/* the face's sheet is warped as before: the front 120 degrees take s 0.2 .. 0.8 */
export const WARP=s=>{ const u=(s-0.5)*2, d=Math.abs(u), g=d<1/3?1.8*d:0.6+0.6*(d-1/3); return 0.5+0.5*Math.sign(u)*g; };
/* the head as a radial field round its middle (shared with r3d-crew-body.js's shader notes): the skull, the face and the jaw */
export const HEAD={c:[0.014,1.668,0], top:1.782, chin:1.546};
function headR(dx,dy,dz){ /* dx forward, dy up, dz right (a unit direction): the head's radius that way */
  const lo=dy<0?-dy:0, fr=dx>0?dx:0, bk=dx<0?-dx:0, az=0.0765-0.012*sst(0.18,0.86,lo)*(0.55+0.45*fr)-0.004*sst(0.2,0.9,dy),
    ax=dx>=0?0.101-0.010*sst(0.45,0.95,lo):0.099-0.048*sst(0.22,0.92,lo), ay=dy>=0?0.114:0.123+0.014*fr*sst(0.3,0.8,lo);   /* (the lower face reaches down and forward: the mouth at 1.60, the chin at 1.565) */
  /* (the skull is fuller above the ears than an egg: a superellipse there, the forehead upright, the crown broad) */
  const pe=2+0.6*sst(0.05,0.6,dy), azz=az+0.003*bump(dy,0.40,0.30);
  let r=Math.pow(Math.pow(Math.abs(dx/ax),pe)+Math.pow(Math.abs(dy/ay),pe)+Math.pow(Math.abs(dz/azz),pe),-1/pe);
  const ph=Math.atan2(dz,dx), ap=Math.abs(ph), f=sst(0.35,0.85,fr);
  r+=0.0050*bump(dy,0.115,0.055)*bump(ap,0,0.48)*f;               /* the brow */
  r-=0.0105*bump(dy,0.035,0.045)*bump(ap,0.30,0.13)*f;            /* the eye sockets */
  r+=0.0055*bump(dy,-0.10,0.07)*bump(ap,0.66,0.16)*f;             /* the cheekbones */
  r-=0.0015*bump(dy,-0.26,0.08)*bump(ap,0.55,0.18)*f;             /* the hollow under them */
  r+=0.0050*bump(dy,-0.56,0.09)*bump(ap,0,0.34)*f;                /* the mouth */
  r+=0.0100*bump(dy,-0.80,0.09)*bump(ap,0,0.30)*f;                /* the chin */
  r+=0.0075*bump(dy,-0.55,0.13)*bump(ap,1.35,0.40);               /* the jaw's angle */
  r+=0.0070*bump(dy,-0.70,0.15)*bump(ap,0.78,0.42);               /* the jaw's body from the angle to the chin: a U, not a V to a point (2026-12-28) */
  r+=0.0105*bump(dy,-0.80,0.17)*bump(ap,0,0.50)*f;                /* the lips and the chin stand upright under the nose, not sloping back to the neck */
  r+=0.0060*bump(dy,0.02,0.22)*sst(0.55,0.95,bk);                 /* the back of the skull */
  return r; }
/* the hairline (the lowest latitude, as dy, the hair comes down to at the angle ph from the front) and the cap's line */
const hairLine=ph=>{ const a=Math.abs(ph); return a<1.0?0.58-0.12*sst(0.25,1.0,a):a<1.75?0.46-0.36*sst(1.0,1.75,a):0.10-0.55*sst(1.75,2.9,a); };
const capLine=ph=>{ const a=Math.abs(ph); return 0.26-0.08*sst(0.6,1.6,a)-0.20*sst(1.5,2.9,a); };

export function crewShape(lv){
  const card=lv===2, lo=lv===1, P=[], N=[], G=[], J=[], W=[], U=[], I=[], parts=[];
  const NOSE=[];   /* (the better screens' nose: its vertices and how much darker the nostrils are) */
  let part=null; const begin=()=>{ part={v0:P.length/3,t0:I.length}; parts.push(part); }, end=(smooth)=>{ part.v1=P.length/3; part.t1=I.length; part.sm=smooth!==false; };
  const vert=(x,y,z,j,zone,j2,w,s,t,reg,u,v)=>{ P.push(x,y,z); N.push(0,0,0); G.push(1); J.push(j,zone,u||0,v||0); W.push(j2==null?j:j2,w||0); U.push(s,t,reg); return P.length/3-1; };
  /* a quad (a, b, c, d round its edge) facing away from the point o */
  const quad=(a,b,c,d,o)=>{ const ax=P[a*3],ay=P[a*3+1],az=P[a*3+2], ux=P[b*3]-ax, uy=P[b*3+1]-ay, uz=P[b*3+2]-az, vx=P[c*3]-ax, vy=P[c*3+1]-ay, vz=P[c*3+2]-az, nx=uy*vz-uz*vy, ny=uz*vx-ux*vz, nz=ux*vy-uy*vx, mx=(ax+P[c*3])/2-o[0], my=(ay+P[c*3+1])/2-o[1], mz=(az+P[c*3+2])/2-o[2];
    if(nx*mx+ny*my+nz*mz>=0) I.push(a,b,c,a,c,d); else I.push(a,c,b,a,d,c); };
  const tri=(a,b,c,o)=>{ const ax=P[a*3],ay=P[a*3+1],az=P[a*3+2], ux=P[b*3]-ax, uy=P[b*3+1]-ay, uz=P[b*3+2]-az, vx=P[c*3]-ax, vy=P[c*3+1]-ay, vz=P[c*3+2]-az, nx=uy*vz-uz*vy, ny=uz*vx-ux*vz, nz=ux*vy-uy*vx, mx=ax-o[0], my=ay-o[1], mz=az-o[2];
    if(nx*mx+ny*my+nz*mz>=0) I.push(a,b,c); else I.push(a,c,b); };
  /* a loft of rings across y: R(q) -> {y, x, z, F, B, Wo, Wi, p, d(a) extra radius, yo(a) a rise}; n sides; the side z of the limb (+1 right, -1 left, 0 the body); o.jw(y, a, x, z) -> [j, j2, w]; o.st(a, y) -> [s, t] */
  function loft(rings,n,side,o){ const m=rings.length, b=P.length/3, st=n+1; let cx=0, cy=0, cz=0;
    for(let q=0;q<m;q++){ const r=rings[q]; cx+=r.x/m; cy+=r.y/m; cz+=r.z/m;
      for(let i=0;i<=n;i++){ const a=-PI+i/n*TAU, ca=Math.cos(a), sa=Math.sin(a), out=side===0?sa:sa*side, rx=ca>=0?r.F:r.B, rz=out>=0?r.Wo:r.Wi, p=r.p||2,
          rr=Math.pow(Math.pow(Math.abs(ca)/rx,p)+Math.pow(Math.abs(sa)/rz,p),-1/p)+(r.d?r.d(a,q):0), x=r.x+ca*rr, z=r.z+sa*rr, y=r.y+(r.yo?r.yo(a,q):0), jw=o.jw(y,a,x,z), s=o.st(a,y,q,i);
        vert(x,y,z,jw[0],o.zone,jw[1],jw[2],s[0],s[1],o.reg); } }
    const ctr=[cx,cy,cz]; for(let q=0;q<m-1;q++){ for(let i=0;i<n;i++){ const a=b+q*st+i; const r0=rings[q], r1=rings[q+1], oc=[(r0.x+r1.x)/2,(r0.y+r1.y)/2,(r0.z+r1.z)/2]; quad(a,a+1,a+st+1,a+st,oc); } }
    for(const e of [o.capLo?0:-1,o.capHi?m-1:-1]){ if(e<0) continue; const r=rings[e], dn=e===0, y=r.y+(dn?0.002:-0.002), jw=o.jw(r.y,0,r.x,r.z), s=o.st(0,r.y,e,0), k=vert(r.x,r.y+(dn?-0.004:0.004),r.z,jw[0],o.zone,jw[1],jw[2],s[0],o.capT==null?s[1]:o.capT,o.reg), base=b+e*st;
      for(let i=0;i<n;i++) tri(k,base+i,base+i+1,[r.x,y+(dn?0.05:-0.05),r.z]); }
    return ctr; }
  /* a tube along a path of points [x, y, z, radius] (the thumbs, the ponytail): rings square to the path */
  function tube(path,n,o){ const b=P.length/3, st=n+1, m=path.length; let px=0,py=0,pz=1;
    for(let q=0;q<m;q++){ const p=path[q], a=path[Math.max(0,q-1)], c=path[Math.min(m-1,q+1)]; let tx=c[0]-a[0], ty=c[1]-a[1], tz=c[2]-a[2]; const tl=Math.hypot(tx,ty,tz)||1; tx/=tl; ty/=tl; tz/=tl;
      let ux=py*tz-pz*ty, uy=pz*tx-px*tz, uz=px*ty-py*tx; const ul=Math.hypot(ux,uy,uz)||1; ux/=ul; uy/=ul; uz/=ul; const vx=ty*uz-tz*uy, vy=tz*ux-tx*uz, vz=tx*uy-ty*ux; px=vx; py=vy; pz=vz;
      for(let i=0;i<=n;i++){ const a=i/n*TAU, ca=Math.cos(a), sa=Math.sin(a), r=p[3], x=p[0]+(ux*ca+vx*sa)*r, y=p[1]+(uy*ca+vy*sa)*r, z=p[2]+(uz*ca+vz*sa)*r, jw=o.jw(y,a,x,z,q); vert(x,y,z,jw[0],o.zone,jw[1],jw[2],o.s?o.s(i/n):i/n,o.t?o.t(q/(m-1)):q/(m-1),o.reg,o.u||0,q/(m-1)); } }
    for(let q=0;q<m-1;q++) for(let i=0;i<n;i++){ const a=b+q*st+i, p0=path[q], p1=path[q+1]; quad(a,a+1,a+st+1,a+st,[(p0[0]+p1[0])/2,(p0[1]+p1[1])/2,(p0[2]+p1[2])/2]); }
    const e=path[m-1], jw=o.jw(e[1],0,e[0],e[2],m-1), k=vert(e[0]+(e[0]-path[m-2][0])*0.3,e[1]+(e[1]-path[m-2][1])*0.3,e[2]+(e[2]-path[m-2][2])*0.3,jw[0],o.zone,jw[1],jw[2],0.5,1,o.reg,o.u||0,1); for(let i=0;i<n;i++) tri(k,b+(m-1)*st+i,b+(m-1)*st+i+1,[e[0],e[1],e[2]]); }

  const NB=card?24:lo?8:18, NL=card?20:lo?6:14, NA=card?18:lo?6:12, NH=card?12:lo?6:8;
  const keep=(R,need)=>R.filter(r=>!(lo&&r.k===1)&&!(need&&r.k===2&&!card));   /* (k 1: only on the better screens) */
  const sAround=(a,mir)=>{ const s=0.5+a/TAU; return mir?1-s:s; };

  /* ================= THE TROUSERS' SEAT (hips, seat and crotch: one loft, the legs go into it) ================= */
  begin();
  { const R=keep([
      {y:0.814,x:-0.010,z:0,F:0.040,B:0.052,Wo:0.070,Wi:0.070,p:2.0},
      {y:0.838,x:-0.012,z:0,F:0.070,B:0.098,Wo:0.140,Wi:0.140,p:2.3,k:1},
      {y:0.866,x:-0.014,z:0,F:0.082,B:0.118,Wo:0.162,Wi:0.162,p:2.4,d:(a)=>0.007*bump(Math.abs(a),2.72,0.30)-0.005*bump(Math.abs(a),PI,0.16)},
      {y:0.900,x:-0.012,z:0,F:0.088,B:0.115,Wo:0.170,Wi:0.170,p:2.5,d:(a)=>0.004*bump(Math.abs(a),2.72,0.34)},
      {y:0.945,x:-0.008,z:0,F:0.090,B:0.104,Wo:0.165,Wi:0.165,p:2.5,k:1},
      {y:0.985,x:-0.004,z:0,F:0.093,B:0.094,Wo:0.159,Wi:0.159,p:2.5,k:1},
      {y:1.010,x:-0.002,z:0,F:0.095,B:0.090,Wo:0.156,Wi:0.156,p:2.5}]);
    loft(R,NB,0,{zone:2,reg:R_TROU,capLo:true,capHi:true,
      jw:(y,a,x,z)=>{ const w=0.55*sst(0.93,0.82,y)*sst(0.02,0.07,Math.abs(z)); return [0,z<0?7:9,w]; },
      st:(a,y)=>[sAround(a),cl((1.01-y)/1.01,0,1)]}); }
  end();

  /* ================= THE TOP (shirt, polo, jacket: from the hem over the belt to the collar) ================= */
  begin();
  { const pec=(a,q)=>0, R=keep([
      {y:0.984,x:-0.002,z:0,F:0.104,B:0.099,Wo:0.167,Wi:0.167,p:2.5},
      {y:0.997,x:-0.002,z:0,F:0.102,B:0.097,Wo:0.164,Wi:0.164,p:2.5,k:1},
      {y:1.040,x:0.000,z:0,F:0.101,B:0.091,Wo:0.153,Wi:0.153,p:2.5,d:(a)=>0.003*bump(a,0,0.5)},
      {y:1.090,x:0.002,z:0,F:0.102,B:0.089,Wo:0.150,Wi:0.150,p:2.6,d:(a)=>0.004*bump(a,0,0.55)-0.003*bump(Math.abs(a),PI,0.25),k:1},
      {y:1.140,x:0.004,z:0,F:0.105,B:0.091,Wo:0.154,Wi:0.154,p:2.6,d:(a)=>0.003*bump(a,0,0.6)-0.004*bump(Math.abs(a),PI,0.22)},
      {y:1.190,x:0.006,z:0,F:0.110,B:0.096,Wo:0.161,Wi:0.161,p:2.6,d:(a)=>-0.004*bump(Math.abs(a),PI,0.20),k:1},
      {y:1.240,x:0.008,z:0,F:0.117,B:0.101,Wo:0.168,Wi:0.168,p:2.7,k:1,d:(a)=>0.005*bump(Math.abs(a),0.42,0.22)-0.004*bump(Math.abs(a),PI,0.18)},
      {y:1.290,x:0.008,z:0,F:0.120,B:0.104,Wo:0.172,Wi:0.172,p:2.8,d:(a)=>0.005*bump(Math.abs(a),0.45,0.24)+0.004*bump(Math.abs(a),2.55,0.25)-0.004*bump(Math.abs(a),PI,0.16)},
      {y:1.340,x:0.006,z:0,F:0.115,B:0.105,Wo:0.173,Wi:0.173,p:2.9,d:(a)=>0.005*bump(Math.abs(a),2.55,0.25),k:1},
      {y:1.390,x:0.004,z:0,F:0.104,B:0.101,Wo:0.172,Wi:0.172,p:3.0,d:(a)=>0.004*bump(Math.abs(a),2.5,0.3)},
      {y:1.430,x:0.000,z:0,F:0.090,B:0.094,Wo:0.172,Wi:0.172,p:3.2},
      {y:1.452,x:-0.004,z:0,F:0.078,B:0.085,Wo:0.164,Wi:0.164,p:3.0,k:1},
      {y:1.470,x:-0.008,z:0,F:0.069,B:0.077,Wo:0.140,Wi:0.140,p:2.7},
      {y:1.486,x:-0.010,z:0,F:0.064,B:0.071,Wo:0.104,Wi:0.104,p:2.3,k:1},
      {y:1.505,x:-0.011,z:0,F:0.065,B:0.069,Wo:0.078,Wi:0.078,p:2.0},   /* the collar, higher at the back of the neck */
      {y:1.522,x:-0.010,z:0,F:0.062,B:0.067,Wo:0.068,Wi:0.068,p:2.0,yo:(a)=>0.014*bump(Math.abs(a),PI,0.9)}]);
    loft(R,NB,0,{zone:1,reg:R_TOP,capHi:true,capT:0,
      jw:(y,a,x,z)=>{ const az=Math.abs(z); if(y<0.95) return [0,1,0]; if(y<1.04) return [0,1,sst(0.95,1.04,y)]; const arm=0.35*sst(0.12,0.17,az)*sst(1.36,1.45,y); return arm>0.004?[1,z<0?3:5,arm]:[1,1,0]; },
      st:(a,y)=>[sAround(a),cl((1.535-y)/0.55,0,1)]}); }
  end();

  /* ================= THE VEST (or the photographer's bib) over the shirt: its own shell, armholes, open at the collar ================= */
  begin();
  { const arm=(a,y)=>{ const s=Math.abs(Math.abs(a)-PI/2), w=0.62*sst(1.29,1.43,y); return s<w?-0.030*sst(w,w*0.45,s):0; }, R=keep([
      {y:0.972,x:-0.002,z:0,F:0.112,B:0.107,Wo:0.174,Wi:0.174,p:2.5},
      {y:0.984,x:-0.002,z:0,F:0.111,B:0.106,Wo:0.172,Wi:0.172,p:2.5,k:1},
      {y:1.060,x:0.001,z:0,F:0.110,B:0.100,Wo:0.164,Wi:0.164,p:2.5},
      {y:1.150,x:0.005,z:0,F:0.114,B:0.101,Wo:0.165,Wi:0.165,p:2.6},
      {y:1.240,x:0.008,z:0,F:0.126,B:0.110,Wo:0.177,Wi:0.177,p:2.7,k:1},
      {y:1.300,x:0.008,z:0,F:0.130,B:0.114,Wo:0.181,Wi:0.181,p:2.8,d:(a)=>arm(a,1.30)},
      {y:1.360,x:0.005,z:0,F:0.123,B:0.114,Wo:0.181,Wi:0.181,p:2.9,d:(a)=>arm(a,1.36),k:1},
      {y:1.410,x:0.002,z:0,F:0.107,B:0.107,Wo:0.178,Wi:0.178,p:3.0,d:(a)=>arm(a,1.41)},
      {y:1.448,x:-0.003,z:0,F:0.087,B:0.093,Wo:0.164,Wi:0.164,p:3.0,d:(a)=>arm(a,1.448),k:1},
      {y:1.476,x:-0.008,z:0,F:0.075,B:0.082,Wo:0.130,Wi:0.130,p:2.6,d:(a)=>arm(a,1.476)},
      {y:1.494,x:-0.010,z:0,F:0.071,B:0.075,Wo:0.092,Wi:0.092,p:2.2}]);
    loft(R,NB,0,{zone:18,reg:R_VEST,
      jw:(y,a,x,z)=>{ const az=Math.abs(z); if(y<0.95) return [0,1,0]; if(y<1.04) return [0,1,sst(0.95,1.04,y)]; const arm=0.35*sst(0.12,0.17,az)*sst(1.36,1.45,y); return arm>0.004?[1,z<0?3:5,arm]:[1,1,0]; },
      st:(a,y)=>[sAround(a),cl((1.528-y)/0.56,0,1)]}); }
  end();

  /* ================= THE NECK ================= */
  begin();
  { const R=keep([{y:1.470,x:-0.016,z:0,F:0.058,B:0.068,Wo:0.069,Wi:0.069,p:2.1},{y:1.520,x:-0.010,z:0,F:0.055,B:0.064,Wo:0.063,Wi:0.063,p:2.0,k:1},{y:1.565,x:-0.004,z:0,F:0.053,B:0.061,Wo:0.060,Wi:0.060,p:2.0},{y:1.610,x:0.002,z:0,F:0.051,B:0.058,Wo:0.057,Wi:0.057,p:2.0}]);
    loft(R,lo?6:NA,0,{zone:4,reg:R_SKIN,jw:(y)=>{ const w=sst(1.53,1.595,y); return [1,2,w]; },st:(a,y)=>[sAround(a),cl((1.64-y)/0.18,0,1)]}); }
  end();

  /* ================= THE ARMS (in their sleeves: deltoid, biceps, the elbow, the forearm, the cuff) ================= */
  for(const sd of [-1,1]){ begin(); const zc=sd*SHZ, jU=sd<0?3:5, jF=sd<0?4:6;
    /* (the top of the arm is tilted: its inner side up under the slope of the shoulder, its outer side down, so the deltoid rounds off the shoulder instead of sitting on it as a ball; 2026-12-28: tilted further, the slope from the neck runs on over it: a third look still saw toy caps) */
    const tl=t=>(a)=>t*Math.sin(a)*sd;
    const R=keep([
      {y:1.450,F:0.026,B:0.026,Wo:0.024,Wi:0.024,yo:tl(-0.009)},
      {y:1.440,F:0.042,B:0.042,Wo:0.040,Wi:0.036,yo:tl(-0.013),k:1},
      {y:1.420,F:0.051,B:0.050,Wo:0.053,Wi:0.044,yo:tl(-0.013)},   /* (2026-12-28: the sleeve follows the arm: full over the deltoid, narrower down to the elbow, the forearm fuller under it; it was one pipe from the shoulder to the elbow) */
      {y:1.388,F:0.052,B:0.050,Wo:0.055,Wi:0.046,yo:tl(-0.006)},
      {y:1.345,F:0.050,B:0.047,Wo:0.050,Wi:0.045,k:1},
      {y:1.300,F:0.048,B:0.045,Wo:0.045,Wi:0.043},
      {y:1.238,F:0.045,B:0.043,Wo:0.041,Wi:0.040,k:1},
      {y:1.192,F:0.043,B:0.045,Wo:0.041,Wi:0.039,d:(a)=>0.003*Math.sin(a*3+1.0)*bump(Math.abs(a),0,0.9)},
      {y:1.160,F:0.041,B:0.046,Wo:0.041,Wi:0.039,d:(a)=>-0.004*bump(Math.abs(a),0,0.5),k:1},
      {y:1.128,F:0.045,B:0.044,Wo:0.045,Wi:0.042,d:(a)=>0.003*Math.sin(a*2+0.4)*bump(Math.abs(a),0,1.0)},
      {y:1.082,F:0.046,B:0.043,Wo:0.044,Wi:0.041,k:1},
      {y:1.022,F:0.042,B:0.039,Wo:0.039,Wi:0.036},   /* (2026-12-28: the forearm tapers to a cuff that closes round the wrist; it ended in a pipe twice as wide as the wrist, the hand stuck out of it) */
      {y:0.960,F:0.037,B:0.034,Wo:0.033,Wi:0.030,k:1},
      {y:0.912,F:0.033,B:0.031,Wo:0.029,Wi:0.027,k:1},
      {y:0.892,F:0.033,B:0.031,Wo:0.029,Wi:0.027}]).map((r,q,A)=>Object.assign({x:0.004+0.003*sst(1.3,1.0,r.y),z:zc+sd*0.004*sst(1.2,0.9,r.y),p:2.0},r));
    loft(R,NA,sd,{zone:14,reg:R_SLV,capLo:true,   /* (the cuff is open: the hand fills it) */
      jw:(y)=>{ const w=sst(1.18,1.12,y); return w<0.004?[jU,jU,0]:w>0.996?[jF,jF,0]:[jU,jF,w]; },
      st:(a,y)=>[sAround(a,sd<0),cl(y>1.15?(1.47-y)*0.78/0.68*0.73:0.50+(1.15-y)*0.50/0.26,0,1)]});
    end();
    /* the hand: the palm turned to the thigh, the fingers bent in toward it, a thumb in front (2026-12-28: on the Fire TV too: it was a five-sided block there, no thumb, no curl; now six sides, the curl and a thumb, 188 triangles for both hands, was 70) */
    begin();
    { const ii=-sd; const H=keep([
        {y:0.912,x:0.006,z:0,F:0.022,B:0.020,Wo:0.017,Wi:0.017},
        {y:0.886,x:0.007,z:0,F:0.028,B:0.025,Wo:0.0165,Wi:0.0165,k:1},
        {y:0.856,x:0.010,z:0.001*ii,F:0.038,B:0.031,Wo:0.0175,Wi:0.0170,k:1},
        {y:0.826,x:0.012,z:0.003*ii,F:0.042,B:0.034,Wo:0.0190,Wi:0.0175},
        {y:0.804,x:0.012,z:0.009*ii,F:0.041,B:0.033,Wo:0.0165,Wi:0.0160},
        {y:0.781,x:0.010,z:0.018*ii,F:0.038,B:0.031,Wo:0.0150,Wi:0.0145},
        {y:0.760,x:0.007,z:0.028*ii,F:0.034,B:0.028,Wo:0.0132,Wi:0.0128},
        {y:0.742,x:0.004,z:0.036*ii,F:0.027,B:0.022,Wo:0.0108,Wi:0.0105}]).map(r=>Object.assign({},r,{z:zc+r.z,p:2.3}));   /* (2026-12-28, "everybody's hands ... look like pieces of paper": it was a straight blade 19.4 cm long and 3.2 cm thick; now a relaxed hand, 17 cm, the knuckles 3.6 cm thick, the fingers curling 3.6 cm in toward the palm) */
      loft(H,NH,sd,{zone:16,reg:R_HAND,capLo:true,jw:()=>[jF,jF,0],st:(a,y)=>[sAround(a,sd<0),cl((0.907-y)/0.165,0,1)]});
      tube([[0.026,0.868,zc+ii*0.004,0.0125],[0.040,0.848,zc+ii*0.011,0.0118],[0.050,0.826,zc+ii*0.017,0.0102],[0.054,0.808,zc+ii*0.021,0.0088]],lo?4:6,{zone:16,reg:R_HAND,jw:()=>[jF,jF,0],s:u=>u,t:v=>0.3+0.4*v});
      /* (a hand that hangs at rest is turned: the palm to the back of the thigh, the back of the hand half to the front, as people stand) */
      const ro=sd*0.50, c=Math.cos(ro), s=Math.sin(ro); for(let v=part.v0;v<P.length/3;v++){ const x=P[v*3]-0.006, z=P[v*3+2]-zc; P[v*3]=0.006+x*c+z*s; P[v*3+2]=zc-x*s+z*c; } }
    end(); }

  /* ================= THE LEGS (the trousers: thigh, knee, calf; folds behind the knee and over the boots) ================= */
  for(const sd of [-1,1]){ begin(); const jT=sd<0?7:9, jS=sd<0?8:10;
    const knee=(a)=>0.0035*Math.sin(a*3+1.7)*bump(Math.abs(a),PI,1.1), bunch=(q)=>(a)=>0.003*Math.sin(a*4+q*1.9)+0.002*Math.sin(a*7+q);
    const R=keep([
      {y:0.945,x:-0.006,zc:0.088,F:0.078,B:0.094,Wo:0.088,Wi:0.076},
      {y:0.880,x:-0.002,zc:0.090,F:0.085,B:0.094,Wo:0.091,Wi:0.081,k:1},
      {y:0.800,x:0.006,zc:0.094,F:0.084,B:0.086,Wo:0.087,Wi:0.079},
      {y:0.720,x:0.010,zc:0.098,F:0.078,B:0.078,Wo:0.081,Wi:0.073,k:1},
      {y:0.640,x:0.012,zc:0.101,F:0.072,B:0.070,Wo:0.074,Wi:0.068},
      {y:0.572,x:0.014,zc:0.104,F:0.067,B:0.064,Wo:0.068,Wi:0.063},
      {y:0.540,x:0.016,zc:0.105,F:0.066,B:0.062,Wo:0.066,Wi:0.062,d:knee,k:1},
      {y:0.508,x:0.017,zc:0.106,F:0.066,B:0.061,Wo:0.064,Wi:0.061,d:(a)=>0.004*bump(Math.abs(a),0,0.45)+knee(a+0.8)},
      {y:0.470,x:0.013,zc:0.108,F:0.062,B:0.063,Wo:0.062,Wi:0.060,d:knee,k:1},
      {y:0.400,x:0.007,zc:0.111,F:0.058,B:0.068,Wo:0.062,Wi:0.060},
      {y:0.325,x:0.004,zc:0.114,F:0.056,B:0.065,Wo:0.061,Wi:0.058,k:1},
      {y:0.255,x:0.004,zc:0.117,F:0.056,B:0.061,Wo:0.059,Wi:0.057,d:bunch(1),k:1},
      {y:0.215,x:0.005,zc:0.119,F:0.058,B:0.060,Wo:0.060,Wi:0.058,d:bunch(2),k:1},
      {y:0.180,x:0.008,zc:0.121,F:0.061,B:0.062,Wo:0.062,Wi:0.060,d:bunch(3)},
      {y:0.152,x:0.010,zc:0.122,F:0.064,B:0.064,Wo:0.064,Wi:0.063,k:1},
      {y:0.140,x:0.010,zc:0.122,F:0.063,B:0.063,Wo:0.063,Wi:0.062}]).map(r=>Object.assign({},r,{z:sd*r.zc,p:2.0}));
    loft(R,NL,sd,{zone:2,reg:R_TROU,capHi:lo,   /* (open at the top, the seat fills it; at the hem the boot's shaft fills it, on the Fire TV, which has no shaft, the hem is closed) */
      jw:(y)=>{ if(y>0.84){ const w=0.5*sst(0.84,0.945,y); return [jT,0,w]; } const w=sst(0.535,0.465,y); return w<0.004?[jT,jT,0]:w>0.996?[jS,jS,0]:[jT,jS,w]; },
      st:(a,y)=>[sAround(a,sd<0),cl((1.01-y)/1.01,0,1)]});
    end();
    /* the boot: a shaft round the ankle, the foot from the heel to the toe box, the sole under it */
    begin();
    { const zc=sd*0.125, S=keep([
        {x:-0.090,yc:0.058,hz:0.036,hy:0.052},
        {x:-0.074,yc:0.072,hz:0.046,hy:0.070},
        {x:-0.040,yc:0.082,hz:0.050,hy:0.080,k:1},
        {x:0.000,yc:0.080,hz:0.052,hy:0.078,k:1},
        {x:0.045,yc:0.064,hz:0.054,hy:0.062},
        {x:0.095,yc:0.050,hz:0.055,hy:0.049,k:1},
        {x:0.145,yc:0.043,hz:0.054,hy:0.042,k:1},
        {x:0.182,yc:0.039,hz:0.049,hy:0.038,k:1},
        {x:0.207,yc:0.035,hz:0.039,hy:0.033},
        {x:0.224,yc:0.031,hz:0.022,hy:0.024}]), n=lo?6:12, b=P.length/3, st=n+1;
      for(let q=0;q<S.length;q++){ const s=S[q]; for(let i=0;i<=n;i++){ const a=-PI+i/n*TAU, ca=Math.cos(a), sa=Math.sin(a), pp=3.0, rr=Math.pow(Math.pow(Math.abs(ca)/s.hy,pp)+Math.pow(Math.abs(sa)/s.hz,pp),-1/pp), y=Math.max(0.004,s.yc+ca*rr), z=zc+sa*rr;
          vert(s.x,y,z,jS,17,jS,0,(s.x+0.09)/0.32,cl((0.175-y)/0.175,0,1),R_BOOT); } }
      for(let q=0;q<S.length-1;q++) for(let i=0;i<n;i++){ const a=b+q*st+i; quad(a,a+1,a+st+1,a+st,[(S[q].x+S[q+1].x)/2,(S[q].yc+S[q+1].yc)/2,zc]); }
      for(const e of [0,S.length-1]){ const s=S[e], k=vert(s.x+(e?0.004:-0.004),s.yc,zc,jS,17,jS,0,e?1:0,0.6,R_BOOT), base=b+e*st; for(let i=0;i<n;i++) tri(k,base+i,base+i+1,[s.x+(e?-0.05:0.05),s.yc,zc]); }
      const Sh=[{y:0.090,x:-0.012,z:zc,F:0.050,B:0.054,Wo:0.051,Wi:0.049,p:2.2},{y:0.140,x:-0.012,z:zc,F:0.049,B:0.052,Wo:0.050,Wi:0.048,p:2.2},{y:0.176,x:-0.010,z:zc,F:0.051,B:0.053,Wo:0.052,Wi:0.050,p:2.2}];
      if(!lo) loft(Sh,10,sd,{zone:17,reg:R_BOOT,jw:()=>[jS,jS,0],st:(a,y)=>[sAround(a,sd<0)*0.35,cl((0.175-y)/0.175,0,1)]}); }   /* (on the Fire TV the foot's own top reaches into the trousers' hem: no shaft) */
    end(); }

  /* ================= THE HEAD (a radial field round its middle: skull, brow, sockets, cheekbones, mouth, chin, jaw) ================= */
  const C=HEAD.c, LAT=card?[90,76,62,48,36,25,15,7,0,-7,-15,-24,-33,-42,-51,-60,-69,-78,-88]:lo?[90,56,30,10,-8,-30,-43,-56,-88]:[90,72,56,42,30,19,10,2,-6,-14,-23,-33,-43,-54,-66,-78,-88],
    LON=n=>{ const A=[]; for(let i=0;i<=n;i++){ const u=-1+2*i/n, d=Math.abs(u), h=d<0.56?d*(1/3)/0.56:1/3+(d-0.56)*(2/3)/0.44; A.push(Math.sign(u)*PI*h); } return A; }, NHd=card?28:lo?10:20, LO=LON(NHd);
  const dirOf=(th,ph)=>{ const ct=Math.cos(th); return [ct*Math.cos(ph),Math.sin(th),ct*Math.sin(ph)]; };
  const headPt=(th,ph,off)=>{ const d=dirOf(th,ph), r=headR(d[0],d[1],d[2])+(off||0); return [C[0]+d[0]*r,C[1]+d[1]*r,C[2]+d[2]*r]; };
  const faceST=(ph,y)=>[WARP(0.5+ph/TAU),cl((1.79-y)/0.25,0,1)];
  begin();
  { const b=P.length/3, st=LO.length;
    for(let q=0;q<LAT.length;q++){ const th=LAT[q]*PI/180; for(let i=0;i<LO.length;i++){ const ph=LO[i], p=headPt(th,ph), s=faceST(ph,p[1]); vert(p[0],p[1],p[2],2,4,2,0,s[0],s[1],R_FACE); } }
    for(let q=0;q<LAT.length-1;q++) for(let i=0;i<LO.length-1;i++){ const a=b+q*st+i; quad(a,a+1,a+st+1,a+st,C); } }
  end();
  /* the nose: bridge, tip, wings, the nostrils under it (its own normals, round) */
  begin();
  { /* (each point: its height, how far right of the middle, how far it stands off the face) */
    const at=(y,z,out)=>{ let dy=(y-C[1])/0.100, dz=z/0.100; const d=[Math.sqrt(Math.max(0,1-dy*dy-dz*dz)),dy,dz], r=headR(d[0],d[1],d[2]); dy=(y-C[1])/r; dz=z/r; const e=[Math.sqrt(Math.max(0,1-dy*dy-dz*dz)),dy,dz], r2=headR(e[0],e[1],e[2])+out; return [C[0]+e[0]*r2,C[1]+e[1]*r2,C[2]+e[2]*r2]; };
    const pts=[[1.668,0,0.001],[1.634,0,0.021],[1.626,0,0.016],[1.620,0,0.004],[1.640,-0.014,0.006],[1.640,0.014,0.006],[1.625,-0.017,0.006],[1.625,0.017,0.006],[1.622,-0.006,0.007],[1.622,0.006,0.007]].map(v=>at(v[0],v[1],v[2]));
    const st=p=>{ const ph=Math.atan2(p[2]-C[2],p[0]-C[0]); return faceST(ph,p[1]); }, ix=card||lo?pts.map(p=>{ const s=st(p); return vert(p[0],p[1],p[2],2,4,2,0,s[0],s[1],R_FACE); }):null, O=[C[0],C[1]-0.02,C[2]];
    if(card||lo){ const T=[[0,1,5],[0,4,1],[1,7,5],[1,4,6],[1,2,7],[1,6,2],[2,3,9],[2,8,3],[2,9,7],[2,6,8],[3,8,9]]; for(const t of T) tri(ix[t[0]],ix[t[1]],ix[t[2]],O); }
    else { /* (2026-12-28, the better screens: "the near ones have simple faces": the ten-point wedge read as a folded paper nose close to the lens) a nose of its own: the bridge narrow between the
        eyes and rising, the round tip, the two wings, the underside steep with the nostrils in shade; a field over the face (how far it stands off it), its edge sunk into the skin, the parts
        wholly under the skin left out (the Fire TV and the photo cards keep the wedge) */
      const sm=(a,b,k)=>{ const h=cl(0.5+0.5*(b-a)/k,0,1); return b*h+a*(1-h)+k*h*(1-h); }, capN=(y,z,cy,cz,r,ht)=>{ const d=((y-cy)*(y-cy)+(z-cz)*(z-cz))/(r*r); return d<1?ht*Math.sqrt(1-d):ht*(1-d)*0.6; };
      const field=(y,z)=>{ const az=Math.abs(z), hb=0.0035+0.0150*sst(1.676,1.640,y), wb=0.0068+0.0030*sst(1.676,1.640,y), u=az/(wb*1.65), ridge=(u<1?hb*Math.pow(1-u*u,1.5):-0.004*(u-1))*sst(1.612,1.630,y);
        let o=sm(ridge,capN(y,z,1.6325,0,0.0098,0.0228),0.002); o=sm(o,capN(y,az,1.6262,0.0122,0.0078,0.0108),0.0018); return o-0.0016; };
      const ZS=[-1,-0.70,-0.46,-0.28,-0.13,0,0.13,0.28,0.46,0.70,1].map(u=>u*0.0205), YS=[1.677,1.669,1.661,1.653,1.646,1.640,1.6355,1.6315,1.628,1.625,1.6225,1.620,1.617,1.613];
      const g0=P.length/3, NZ=ZS.length, OUT=[];
      for(const y of YS) for(const z of ZS){ const o=field(y,z), p=at(y,z,o), s=st(p), v=vert(p[0],p[1],p[2],2,4,2,0,s[0],s[1],R_FACE); OUT.push(o); NOSE.push([v,1-0.55*bump(y,1.6212,0.0026)*bump(Math.abs(z),0.0072,0.0038)*sst(1.626,1.621,y)]); }
      for(let r=0;r<YS.length-1;r++) for(let c=0;c<NZ-1;c++){ const a=r*NZ+c, b=a+1, d=a+NZ, e=d+1; if(Math.max(OUT[a],OUT[b],OUT[d],OUT[e])<-0.0004) continue; quad(g0+a,g0+b,g0+e,g0+d,O); } }
  }
  end();
  /* the ears: a rim standing off the side of the head, the bowl inside it in shade */
  for(const sd of [-1,1]){ begin();
    /* (in the plane of the side of the head, turned back with it: its front edge on the skin, its back edge 12 mm off; its top leans back; skin on the sheet: the cheek's place) */
    { const ph=sd*1.70, e0=headPt(Math.asin(-0.12),ph,-0.002), n=lo?4:9, rim=[], inn=[], cs=[WARP(0.5+sd*0.10),0.60], Nn=[Math.cos(ph),0,Math.sin(ph)], Fw=[sd*Math.sin(ph),0,-sd*Math.cos(ph)], lean=0.22;
      const at=(u,v,st)=>{ const uu=u-v*lean; return [e0[0]+Fw[0]*uu+Nn[0]*st, e0[1]+v, e0[2]+Fw[2]*uu+Nn[2]*st]; };
      for(let i=0;i<n;i++){ const a=i/n*TAU, ca=Math.cos(a), sa=Math.sin(a), u=ca*0.016, v=sa*(sa>0?0.031:0.026), stand=0.002+0.010*(1-ca)/2+0.002*Math.max(0,sa);
        const p=at(u,v,stand), q=at(u*0.55,v*0.62-0.002,0.001); rim.push(vert(p[0],p[1],p[2],2,4,2,0,cs[0],cs[1],R_FACE)); inn.push(vert(q[0],q[1],q[2],2,4,2,0,cs[0],cs[1],R_FACE)); }
      const c0=at(0.002,-0.004,-0.003), cen=vert(c0[0],c0[1],c0[2],2,4,2,0,cs[0],cs[1],R_FACE), inw=[e0[0]-Nn[0]*0.06,e0[1],e0[2]-Nn[2]*0.06];
      for(let i=0;i<n;i++){ const j=(i+1)%n; tri(cen,inn[i],inn[j],inw); quad(rim[i],rim[j],inn[j],inn[i],inw); } }
    end(); }

  /* ================= HAIR (zone 19): a shell over the skull down to the hairline, thinning to nothing at its edge; aJ.z: how far up from the edge (0 the edge .. 1 the crown) ================= */
  const KH=card?9:lo?3:6, NCAP=card?28:lo?10:20, LC=LON(NCAP);
  begin();
  { const b=P.length/3, st=LC.length;
    for(let k=0;k<=KH;k++){ const f=k/KH; for(let i=0;i<LC.length;i++){ const ph=LC[i], th0=Math.asin(cl(hairLine(ph),-0.99,0.99)), tt=th0+(PI/2-0.03-th0)*f;
        const off=(lo?0.0075:0.0095)*sst(0,0.35,f)+0.0012, p=headPt(tt,ph,off), s=faceST(ph,p[1]); vert(p[0],p[1],p[2],2,19,2,0,s[0],s[1],R_CAP,f,0); } }
    for(let k=0;k<KH;k++) for(let i=0;i<LC.length-1;i++){ const a=b+k*st+i; quad(a,a+1,a+st+1,a+st,C); } }
  end();
  /* ================= THE CAP (zone 9): the crown down to the cap's line, a band, and its bill (aJ.w 1) ================= */
  begin();
  { const KC=card?7:lo?2:5, b=P.length/3, st=LC.length;
    for(let k=0;k<=KC;k++){ const f=k/KC; for(let i=0;i<LC.length;i++){ const ph=LC[i], dl=capLine(ph), th0=Math.asin(cl(dl,-0.99,0.99)), tt=th0+(PI/2-th0)*f, off=0.0100+0.0025*(1-f)+0.002*f+(lo?0.0045*sst(0,0.5,f):0), p=headPt(tt,ph,off), s=[i/(LC.length-1),1-f];
        vert(p[0],p[1],p[2],2,9,2,0,s[0],s[1],R_CAP,f,0); } }
    for(let k=0;k<KC;k++) for(let i=0;i<LC.length-1;i++){ const a=b+k*st+i; quad(a,a+1,a+st+1,a+st,C); }
    end(); begin();   /* (the bill its own part: its root lies on the crown's band, and their normals were shared there, a dark wedge in the crown over the bill) */
    const nb=lo?4:8, rows=lo?1:3, B0=P.length/3;
    for(let kk=0;kk<=nb;kk++){ const ph=-1.08+2.16*kk/nb, dl=capLine(ph), th0=Math.asin(dl), e=headPt(th0,ph,0.0125), L=0.070*Math.pow(Math.max(0,Math.cos(ph*1.40)),0.5)+0.004, q2=ph/1.08;
      for(let w=0;w<=rows;w++){ const f=w/rows, dx=Math.cos(ph), dz=Math.sin(ph); vert(e[0]+dx*L*f,e[1]-0.004*f-0.014*q2*q2*f*(0.6+0.4*f)+0.002*f*(1-f),e[2]+dz*L*f*0.92,2,9,2,0,kk/nb,0.90+0.08*f,R_CAP,1,1); } }
    const st2=rows+1; for(let kk=0;kk<nb;kk++) for(let w=0;w<rows;w++){ const a=B0+kk*st2+w; quad(a,a+st2,a+st2+1,a+1,[C[0],C[1]+0.2,C[2]]); } }
  end();
  /* ================= THE PONYTAIL (zone 20, a woman's): from the back of the head under the cap's band down between the shoulders ================= */
  begin();
  { const top=headPt(-0.05,PI,0.010); tube([[top[0]+0.006,top[1]+0.006,0,0.020],[top[0]-0.012,top[1]-0.030,0,0.022],[top[0]-0.020,top[1]-0.075,0,0.019],[top[0]-0.022,top[1]-0.120,0,0.015],[top[0]-0.020,top[1]-0.160,0,0.010]],lo?3:6,
      {zone:20,reg:R_CAP,jw:(y,a,x,z,q)=>q<=1?[2,2,0]:[2,1,cl((q-1)/3,0,1)*0.6],s:u=>0.70+0.1*u,t:v=>0.2+0.6*v}); }
  end();

  /* ---------------- normals: smooth within a part (the seam's twins share theirs) ---------------- */
  for(const pt of parts){ for(let t=pt.t0;t<pt.t1;t+=3){ const a=I[t], b=I[t+1], c=I[t+2], ux=P[b*3]-P[a*3], uy=P[b*3+1]-P[a*3+1], uz=P[b*3+2]-P[a*3+2], vx=P[c*3]-P[a*3], vy=P[c*3+1]-P[a*3+1], vz=P[c*3+2]-P[a*3+2], nx=uy*vz-uz*vy, ny=uz*vx-ux*vz, nz=ux*vy-uy*vx;
      for(const v of [a,b,c]){ N[v*3]+=nx; N[v*3+1]+=ny; N[v*3+2]+=nz; } }
    const key=new Map(); for(let v=pt.v0;v<pt.v1;v++){ const k=Math.round(P[v*3]*2000)+","+Math.round(P[v*3+1]*2000)+","+Math.round(P[v*3+2]*2000); const g=key.get(k); if(g) g.push(v); else key.set(k,[v]); }
    for(const g of key.values()){ if(g.length<2) continue; let x=0,y=0,z=0; for(const v of g){ x+=N[v*3]; y+=N[v*3+1]; z+=N[v*3+2]; } for(const v of g){ N[v*3]=x; N[v*3+1]=y; N[v*3+2]=z; } }
    for(let v=pt.v0;v<pt.v1;v++){ const l=Math.hypot(N[v*3],N[v*3+1],N[v*3+2])||1; N[v*3]/=l; N[v*3+1]/=l; N[v*3+2]/=l; } }

  /* (2026-12-28) the seat's front between the thighs takes the light as the thighs' fronts do: facing down it lay darker than they, a pouch with an edge (a third look: "a nappy") */
  for(let v=0;v<P.length/3;v++){ if(J[v*4+1]!==2||J[v*4]!==0||P[v*3]<=0) continue; const w=0.50*sst(0.93,0.84,P[v*3+1]); if(w<=0) continue;
    N[v*3]+=w*(1-N[v*3]); N[v*3+1]*=1-w; const l=Math.hypot(N[v*3],N[v*3+1],N[v*3+2])||1; N[v*3]/=l; N[v*3+1]/=l; N[v*3+2]/=l; }
  /* ---------------- the shade the body casts on itself: a rough body of round solids, asked along each normal how near it is ---------------- */
  const SD=[];   /* capsules [ax, ay, az, bx, by, bz, r] */
  const cap=(a,b,r)=>SD.push([a[0],a[1],a[2],b[0],b[1],b[2],r]);
  cap([-0.01,0.88,0],[0,1.0,0],0.135); cap([0,1.05,0],[0.005,1.20,0],0.125); cap([0.006,1.24,-0.06],[0.006,1.36,-0.06],0.10); cap([0.006,1.24,0.06],[0.006,1.36,0.06],0.10); cap([-0.004,1.42,-0.09],[-0.004,1.42,0.09],0.07);
  const NECK=SD.length; cap([-0.012,1.47,0],[0.002,1.575,0],0.050); cap([0.016,1.58,0],[0.016,1.70,0],0.085);
  for(const sd of [-1,1]){ cap([0.004,1.43,sd*0.19],[0.004,1.16,sd*0.19],0.050); cap([0.006,1.15,sd*0.19],[0.008,0.90,sd*0.195],0.040); cap([0.012,0.88,sd*0.19],[0.010,0.74,sd*0.20],0.022);
    cap([0,0.90,sd*0.09],[0.016,0.52,sd*0.106],0.070); cap([0.014,0.50,sd*0.107],[0.006,0.16,sd*0.12],0.050); cap([-0.06,0.06,sd*0.125],[0.17,0.04,sd*0.125],0.040); }
  const sdf=(x,y,z,skip,skip2,skip3)=>{ let d=1e9; for(let i=0;i<SD.length;i++){ if(i===skip||i===skip2||i===skip3) continue; const c=SD[i], bx=c[3]-c[0], by=c[4]-c[1], bz=c[5]-c[2], px=x-c[0], py=y-c[1], pz=z-c[2], h=cl((px*bx+py*by+pz*bz)/(bx*bx+by*by+bz*bz),0,1), qx=px-bx*h, qy=py-by*h, qz=pz-bz*h, e=Math.sqrt(qx*qx+qy*qy+qz*qz)-c[6]; if(e<d) d=e; } return d; };
  const H=[0.012,0.03,0.06,0.11], HW=[0.30,0.30,0.24,0.16];
  for(let v=0;v<P.length/3;v++){ const x=P[v*3], y=P[v*3+1], z=P[v*3+2], nx=N[v*3], ny=N[v*3+1], nz=N[v*3+2], zone=J[v*4+1];
    /* (its own solid does not shade it: the nearest one to the point is left out) */
    let own=-1, od=1e9; for(let i=0;i<SD.length;i++){ const c=SD[i], bx=c[3]-c[0], by=c[4]-c[1], bz=c[5]-c[2], px=x-c[0], py=y-c[1], pz=z-c[2], h=cl((px*bx+py*by+pz*bz)/(bx*bx+by*by+bz*bz),0,1), e=Math.abs(Math.hypot(px-bx*h,py-by*h,pz-bz*h)-c[6]); if(e<od){ od=e; own=i; } }
    /* (the head is not shaded by the neck: under the jaw a shade of its own below) */
    /* (2026-12-28: nor are the trousers by the hips they wrap: the seat lies inside that solid, its front between the thighs came out black, a dark brief in the picture) */
    const s2=J[v*4]===2?NECK:-1, s3=zone===2?0:-1; let occ=0; for(let k=0;k<4;k++){ const h=H[k], d=sdf(x+nx*h,y+ny*h,z+nz*h,own,s2,s3); occ+=HW[k]*cl((h-d)/h,0,1); }
    let g=1-0.72*occ; if(zone===17) g*=0.80+0.20*sst(0.0,0.05,y); if(zone===2&&J[v*4]===0) g*=1-0.10*sst(0.88,0.814,y)*sst(0.07,0.0,Math.abs(z)); if(zone===4&&J[v*4]===2) g*=1-0.16*sst(1.585,1.548,y)*sst(0.10,0.02,P[v*3]);   /* (the boot's sole on the dirt; the crotch between the thighs, a little; under the jaw) */
    G[v]=cl(g,0.32,1); }
  for(const [v,k] of NOSE) G[v]*=k;
  return {P,N,G,J,W,U,I,tris:I.length/3,verts:P.length/3}; }
