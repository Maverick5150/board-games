/* MOTOCROSS WAR 3D - THE PEOPLE ALONG THE TRACK (owner: people). Used by r3d-outdoor.js and r3d-lot.js: they hand over the places they found (refine) and get one instanced mesh back (peopleMesh).
   TODAY AND THE RAIN (the folk, r3d-folk-sets.js): 26 people from our own people studio (smooth solid shapes ray-marched with some 250 light samples a pixel: heads with eyes, brows, nose and mouth, hanging
   shoulders, cloth that hangs and folds, hands with a thumb, shoes), each in one to three actions (arms folded, a phone up, pointing, clapping, a cup, talking, a child's cheer, a folding chair, a cooler),
   seen from the front-left and the back-left (the game mirrors them for the other side). One sheet for everybody nearer than about 18 m (art/folk-near.webp, 0.86 cm a pixel), the same figures at half size for
   everybody further (art/folk-far.webp), and beside each its normal sheet (the normal, which cloth, how much is cloth). The game colours the cloth (dull washed colours, no two in a group alike, no twin within 8 m)
   and lights every pixel with the round's own sun, the sky from above and the ground from below, as the riders are lit, and with the people's own light (r3d-people-light.js: the whole sky
   round a standing man and the warm bounce of the sunlit ground, so that a crowd with the sun behind it is never a row of black cut-outs). One draw call for all of them; nobody is drawn larger than 1.6 times his own pixels.
   THE OLD YEARS: crowd-atlas.js, ninety people in four moments seen from four sides (the code below the folk).
   REFINE: the places are loosened up: nobody stands in his neighbour, no two neighbours are the same person, groups talk to each other, the tall ones are not all in front, a few gaps.
   LIFE: most stand and shift their weight; now and then one in ten raises a phone for a while; when the riders come the heads turn with them, phones go up, the ones who have
   their own level clap, point or cheer, and it runs along the fence like a wave; at night two or three flashes a second. Vertex shader only, nothing is allocated per frame. */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;
import {clamp,vnoise,rngf} from "./r3d-util.js";
import {photo} from "./r3d-outdoor.js";
import {nearMesh,nearAssign,prePack} from "./r3d-people-near.js";   /* (the old years' close sheet: none; kept for its callers) */
import {FOLK} from "./r3d-folk-sets.js";   /* (the folk: who, where on the sheets, their actions) */
import {PL} from "./r3d-people-light.js";   /* (the people's own light: the sky's share on them and the bounce of the sunlit ground) */
const GL=typeof window!=="undefined"?window:globalThis, MXG=GL.MXWar;

/* which set of people this race day has: rain (hoods, ponchos, umbrellas), the old years (no phones: cameras and cans), or today's */
function folkIn(A){ if(!A||!A.sets||A._folk) return; A._folk=1; for(const k in FOLK){ const F=FOLK[k]; if(F&&F.P&&F.P.length) A.sets[k]=Object.assign({},A.sets[k]||{},{ok:true,folk:F,people:F.P}); } if(A.setName&&A.sets[A.setName]) A.people=A.sets[A.setName].people; }
export function setFor(look){
  const A=MXG.CrowdAtlas; folkIn(A); const yr=look&&look.year||2000; let ls=null; try{ ls=localStorage.getItem("mx_crowd"); }catch(e){}
  const wet=look&&(look.rain||(look.wet||0)>=0.6||look.weather==="rain"), era=yr<1985?"e70":yr<2000?"e90":yr<2010?"e00":"modern";   /* (the clothes and the hair of the time: the seventies, the eighties and nineties, the two thousands, today) */
  let name=ls?ls:look&&look.crowd||(wet&&A.sets.rain&&A.sets.rain.ok?"rain":A.sets[era]?era:"modern"); A.noPhone=yr<2008?1:0;   /* (a wet day of any year: the rain folk; before 2008 nobody holds a phone up) */
  if(!A.sets[name]) name="modern"; A.people=A.sets[name].people; A.setName=name; return name; }

/* places: [x, y, z, look, person, random, scale, light] as r3d-outdoor.js found them -> the same, loosened up */
export function refine(P,ctx){
  folkIn(MXG.CrowdAtlas); const A=MXG.CrowdAtlas, pl=A.sets[A.setName||"modern"].people, R=ctx.rnd, n=P.length, cell=2.2, H=new Map(), key=(i,j)=>(i+4096)*8192+(j+4096);
  const stand=[], sit=[], kids=[], pairs=[]; for(let i=0;i<pl.length;i++){ if(pl[i].pair){ pairs.push(i); continue; } (pl[i].sit?sit:stand).push(i); if(pl[i].child) kids.push(i); }
  const S0=A.sets[A.setName||"modern"], FT=S0.folk&&S0.folk.T, phOnly=i=>!!(FT&&A.noPhone&&pl[i].slots&&pl[i].slots.slice(0,4).every(f=>FT[f*16+14]>0.5));
  if(FT&&A.noPhone){ for(const L of [stand,kids]) for(let k=L.length-1;k>=0;k--) if(phOnly(L[k])) L.splice(k,1); if(!stand.length) stand.push(0); }
  const grown=stand.filter(i=>!pl[i].child), wide=i=>{ if(!FT||!pl[i]||!pl[i].slots) return false; for(const f of pl[i].slots){ if(Math.max(-FT[f*16+8],FT[f*16+9])>0.50) return true; } return false; };   /* (wide: an arm out to the side in one of his moments, or an umbrella) */
  for(let i=0;i<n;i++){ const p=P[i], k=key(Math.floor(p[0]/cell),Math.floor(p[2]/cell)); let L=H.get(k); if(!L) H.set(k,L=[]); L.push(i); }
  const HF=ctx.hf||null, FR=ctx.free||null, TK=ctx.trk||null, SU=ctx.sun, SM=SU?Math.hypot(SU[0],SU[1],SU[2])||1:1;
  /* the sun on him as the ground he stands on has it (the land throws no shadow on the land in this game: a walk over the hill toward the sun left people dark on lit soil), and his feet on the highest ground under them; the trees' shade comes to the shader with the ground's light */
  const sunOf=p=>{ if(!HF||!SU) return 1; const r=0.9, gx=(HF(p[0]+r,p[2])-HF(p[0]-r,p[2]))/(2*r), gz=(HF(p[0],p[2]+r)-HF(p[0],p[2]-r))/(2*r), ndl=(SU[1]-gx*SU[0]-gz*SU[2])/(SM*Math.hypot(gx,1,gz)), fl=Math.max(0.05,SU[1]/SM), t=Math.max(0,Math.min(1,(ndl/fl-0.12)/0.53)); return 0.58+0.42*t*t*(3-2*t); };
  const stand1=p=>{ if(!HF) return; const e=0.12, h=HF(p[0],p[2]); p[1]=Math.min(h+0.05,Math.max(h,HF(p[0]+e,p[2]),HF(p[0]-e,p[2]),HF(p[0],p[2]+e),HF(p[0],p[2]-e)))-0.025; };   /* (both feet on the soil: the higher one never sunk into a bank) */
  const rebuild=()=>{ H.clear(); for(let i=0;i<n;i++){ if(drop[i]) continue; const p=P[i], k=key(Math.floor(p[0]/cell),Math.floor(p[2]/cell)); let L=H.get(k); if(!L) H.set(k,L=[]); L.push(i); } };
  const near=(p,r,f)=>{ const ci=Math.floor(p[0]/cell), cj=Math.floor(p[2]/cell), c=Math.ceil(r/cell); for(let a=-c;a<=c;a++) for(let b=-c;b<=c;b++){ const L=H.get(key(ci+a,cj+b)); if(L) for(const j of L) f(P[j],j); } };
  /* 1. nobody inside a neighbour: push two that are too close apart, drop what still sits in somebody */
  const drop=new Uint8Array(n);
  for(let it=0;it<2;it++) for(let i=0;i<n;i++){ if(drop[i]) continue; const p=P[i]; near(p,0.6,(q,j)=>{ if(j<=i||drop[j]) return; const dx=q[0]-p[0], dz=q[2]-p[2], d=Math.hypot(dx,dz), m=0.46+0.06*(p[5]+q[5]-1); if(d<m){ if(d<0.22){ drop[j]=1; return; } const s=(m-d)/2/d; p[0]-=dx*s; p[2]-=dz*s; q[0]+=dx*s; q[2]+=dz*s; } }); }
  /* 2. where they gather: most of the crowd stands in a few places (the start, the big jump, the hill over the best turn); long stretches of fence have nobody or two or three, and a few stand in a clump of their own */
  { const C=[], gs=14, cnt=new Map(); for(let i=0;i<n;i++){ if(drop[i]) continue; const k=key(Math.floor(P[i][0]/gs),Math.floor(P[i][2]/gs)); cnt.set(k,(cnt.get(k)||0)+1); }
    const cells=[]; cnt.forEach((c,k)=>cells.push([c,k])); cells.sort((a,b)=>b[0]-a[0]); const K=Math.max(3,Math.min(8,Math.round(n/220))), top=cells.slice(0,Math.max(K*4,12));
    for(let t=0;t<60&&C.length<K&&top.length;t++){ const e=top[(R()*R()*top.length)|0], ci=Math.floor(e[1]/8192)-4096, cj=e[1]-(ci+4096)*8192-4096, x=(ci+0.5)*gs, z=(cj+0.5)*gs; if(C.some(c=>Math.hypot(c[0]-x,c[1]-z)<70)) continue; C.push([x,z,26+R()*34,(C.length<2?1:0.8)+R()*0.2]); }
    for(let i=0;i<n;i++){ if(drop[i]) continue; const p=P[i]; let d=9; for(const c of C){ const e=Math.hypot(p[0]-c[0],p[2]-c[1])/c[2]; if(e<d) d=e; }
      const clump=vnoise(p[0]/7.1+3,p[2]/7.1+9), keep=d<0.55?1:d<1?1-0.55*(d-0.55)/0.45:0.45*Math.exp(-(d-1)*1.8)+0.09, k=Math.min(1,keep*(0.35+1.3*clump));
      if(R()>k) drop[i]=1; } }
  /* 2b. in twos and threes, not in rows: across the way he looks each one steps up to 0.8 m toward the nearest knot of a fine noise (the ground under him by the slope his neighbours stand on), then the too near are pushed apart again */
  if(A.sets[A.setName||"modern"].folk){ for(let i=0;i<n;i++){ if(drop[i]) continue; const p=P[i]; if(pl[p[4]]&&pl[p[4]].sit) continue;
      let sxx=0, sxz=0, szz=0, cnt=0; near(p,3.0,(q,j)=>{ if(j===i||drop[j]) return; const dx=q[0]-p[0], dz=q[2]-p[2]; if(dx*dx+dz*dz>9) return; sxx+=dx*dx; sxz+=dx*dz; szz+=dz*dz; cnt++; }); if(cnt<2) continue;
      const th=0.5*Math.atan2(2*sxz,sxx-szz), lx=Math.cos(th), lz=Math.sin(th); let bt=0, bg=-9;   /* (along the line the ones round him stand on: a fence, a row on the bank) */
      for(let t=-1.2;t<1.21;t+=0.2){ const g=vnoise((p[0]+lx*t)/2.6+41.3,(p[2]+lz*t)/2.6+17.9)-0.06*Math.abs(t); if(g>bg){ bg=g; bt=t; } } if(Math.abs(bt)<0.1) continue;
      let sw=0, sb=0; near(p,3.0,(q,j)=>{ if(j===i||drop[j]) return; const s=(q[0]-p[0])*lx+(q[2]-p[2])*lz, w=1/(0.3+Math.hypot(q[0]-p[0],q[2]-p[2])); if(Math.abs(s)<0.2) return; sw+=w*s*s; sb+=w*s*(q[1]-p[1]); }); if(sw<0.4) continue;
      const b=Math.max(-0.6,Math.min(0.6,sb/sw)), t0=TK?TK(p[0],p[2]):0; for(let f=1;f>0.3;f-=0.5){ const x=p[0]+lx*bt*f, z=p[2]+lz*bt*f; let ok=(!FR||FR(x,z))&&(!TK||TK(x,z)>=t0-0.15); near(p,1.8,(q,j)=>{ if(j!==i&&!drop[j]&&Math.hypot(q[0]-x,q[2]-z)<0.44) ok=false; }); if(ok){ p[0]=x; p[2]=z; p[1]=HF?HF(x,z)-0.02:p[1]+b*bt*f; break; } } }   /* (the ground's own height where he now stands: a guess from the slope sinks him into a bank) */
    for(let i=0;i<n;i++){ if(drop[i]) continue; const p=P[i]; near(p,1.4,(q,j)=>{ if(j<=i||drop[j]) return; const dx=q[0]-p[0], dz=q[2]-p[2], d=Math.hypot(dx,dz), m=0.46+0.06*(p[5]+q[5]-1); if(d<m&&d>1e-3){ const s=(m-d)/2/d; p[0]-=dx*s; p[2]-=dz*s; q[0]+=dx*s; q[2]+=dz*s; if(HF){ p[1]=HF(p[0],p[2])-0.02; q[1]=HF(q[0],q[2])-0.02; } } }); }
    rebuild();
    /* 2c. the one who stands alone in a row steps to the nearest one along it (to 0.6..0.85 m, never into a puddle or the way out): twos and threes with gaps between, not a man every two metres */
    if(HF){ const grp=new Uint8Array(n);
      for(let i=0;i<n;i++){ if(drop[i]||grp[i]) continue; const p=P[i]; if(pl[p[4]]&&pl[p[4]].sit) continue; let bj=-1, bd=3.4, close=0;
        near(p,3.4,(q,j)=>{ if(j===i||drop[j]) return; const d=Math.hypot(q[0]-p[0],q[2]-p[2]); if(d<0.95) close++; if(d<bd&&!grp[j]&&!(pl[q[4]]&&pl[q[4]].sit)){ bd=d; bj=j; } });
        if(close||bj<0||R()<0.25) continue; const q=P[bj], want=0.62+0.23*R(), f=(bd-want)/bd, x=p[0]+(q[0]-p[0])*f, z=p[2]+(q[2]-p[2])*f;
        let ok=(!FR||FR(x,z))&&(!TK||TK(x,z)>=Math.min(TK(p[0],p[2]),TK(q[0],q[2]))-0.15); if(ok) near([x,0,z],1.3,(o,j)=>{ if(j!==i&&j!==bj&&!drop[j]&&Math.hypot(o[0]-x,o[2]-z)<0.5) ok=false; }); if(!ok) continue;
        p[0]=x; p[2]=z; p[1]=HF(x,z)-0.02; grp[i]=grp[bj]=1; }
      rebuild(); }
    for(let i=0;i<n;i++) if(!drop[i]){ P[i][7]=sunOf(P[i]); stand1(P[i]); } }   /* (the folk's own light: the shader takes the sun from the ground's light alone) */
  /* 3. who: the old pick is kept unless the same person stands near; seated ones stay seated; children now and then, one on a man's shoulders is a picture of its own (not here) */
  for(let i=0;i<n;i++){ if(drop[i]) continue; const p=P[i], sitting=!!(pl[p[4]]&&pl[p[4]].sit), used=new Set(), c=[0,0]; let un=false, cl=false; near(p,3.6,(q,j)=>{ if(j===i||drop[j]) return; const dd=Math.hypot(q[0]-p[0],q[2]-p[2]); if(dd<0.95) cl=true; if(j<i){ used.add(q[4]); if(pl[q[4]]&&pl[q[4]].umb&&dd<1.1) un=true; if(dd<1.6) c[0]++; } });   /* (un: an umbrella already open within 1.1 m: no second one there) */
    const L=sitting?sit:(R()<0.012&&pairs.length?pairs:R()<0.06&&kids.length?kids:grown); let id=p[4]; if(used.has(id)||!L.includes(id)||phOnly(id)||(pl[id]&&(pl[id].child&&R()<0.5||pl[id].pair&&R()<0.7||pl[id].umb&&(un||R()<0.52)))){ for(let t=0;t<16;t++){ id=L[(R()*L.length)|0]; if(!used.has(id)&&!(pl[id]&&pl[id].umb&&(un||R()<0.52))) break; } } if(un&&pl[id]&&pl[id].umb){ const o=L.filter(k=>!pl[k].umb&&!phOnly(k)); if(o.length) id=o[(R()*o.length)|0]; }
    if(cl&&!sitting&&wide(id)){ for(let t=0;t<10;t++){ const k=L[(R()*L.length)|0]; if(!wide(k)&&!used.has(k)&&!phOnly(k)){ id=k; break; } } }   /* (an arm out to the side only where nobody stands at his elbow: never through a neighbour's face) */ if(phOnly(id)) id=grown.length?grown[0]:L[0]; p[4]=id; }   /* (an umbrella: one in nine or ten) */
  /* 4. looks: a loose spread round the way they were turned, the ones in a group turn to each other now and then */
  for(let i=0;i<n;i++){ if(drop[i]) continue; const p=P[i], a0=p[3]; p[3]+=(R()-0.5)*0.5; let best=null, bd=1.5; near(p,1.5,(q,j)=>{ if(j===i||drop[j]) return; const d=Math.hypot(q[0]-p[0],q[2]-p[2]); if(d<bd){ bd=d; best=q; } });
    if(best&&R()<0.45){ let da=Math.atan2(best[2]-p[2],best[0]-p[0])-a0; da=Math.atan2(Math.sin(da),Math.cos(da)); p[3]=a0+Math.max(-0.6,Math.min(0.6,da))*(0.6+0.4*R())+(R()-0.5)*0.2; } }   /* (toward the neighbour, but more toward the track than away: each figure has a front and a back view) */
  const O=[]; for(let i=0;i<n;i++) if(!drop[i]) O.push(P[i]);
  if(ctx.add&&A.sets[A.setName||"modern"].folk){ const n0=O.length; ctx.add(O); const Q=O.splice(n0), cl2=8, G2=new Map(), k2=(x,z)=>(Math.floor(x/cl2)+4096)*8192+Math.floor(z/cl2)+4096;
    for(const p of O){ const k=k2(p[0],p[2]); let L=G2.get(k); if(!L) G2.set(k,L=[]); L.push(p); }
    for(const p of Q){ let bad=false; const us=new Set(); for(let a=-1;a<=1&&!bad;a++) for(let b=-1;b<=1&&!bad;b++){ const L=G2.get(k2(p[0]+a*cl2,p[2]+b*cl2)); if(L) for(const q of L){ const d=Math.hypot(q[0]-p[0],q[2]-p[2]); if(d<0.42){ bad=true; break; } if(d<4) us.add(q[4]); } } if(bad) continue;
      if(us.has(p[4])&&!(pl[p[4]]&&pl[p[4]].sit)){ for(let t=0;t<12;t++){ const k=grown[(R()*grown.length)|0]; if(!us.has(k)&&!pl[k].umb&&!phOnly(k)){ p[4]=k; break; } } }
      p[7]=sunOf(p); stand1(p); O.push(p); const k=k2(p[0],p[2]); let L=G2.get(k); if(!L) G2.set(k,L=[]); L.push(p); } }   /* (nobody inside another, the same one never twice side by side) */   /* (the pits' and the stall's people join here, in the same light as the crowd: not a random dimmer one) */
  return O; }

/* ---------------- the folk: one mesh, two sheets, the round's own light ---------------- */
/* the cloth's colours: dull, washed, no purple, no pink, no pure red. Tops: 0 tees and shirts, 1 warm layers (hoodies, fleeces, flannels, jackets), 2 shells for the rain; bottoms: 0 denim, 1 chinos, cargo and shorts, 2 joggers, leggings, rain trousers */
const PAL_TOP=[[0.050,0.064,0.102],[0.15,0.15,0.145],[0.085,0.090,0.050],[0.038,0.038,0.041],[0.15,0.065,0.045],[0.19,0.14,0.055],[0.065,0.110,0.115],[0.22,0.205,0.18],
  [0.055,0.056,0.060],[0.040,0.052,0.092],[0.052,0.082,0.052],[0.13,0.13,0.13],[0.080,0.050,0.030],[0.095,0.060,0.040],[0.18,0.135,0.085],[0.030,0.030,0.033],
  [0.032,0.044,0.080],[0.070,0.080,0.045],[0.028,0.028,0.031],[0.060,0.062,0.066],[0.040,0.066,0.058],[0.17,0.075,0.032],[0.055,0.075,0.120],[0.085,0.060,0.042]];
const PAL_BOT=[[0.075,0.105,0.17],[0.038,0.048,0.078],[0.032,0.032,0.035],[0.11,0.14,0.19],[0.10,0.10,0.105],
  [0.17,0.14,0.095],[0.19,0.175,0.145],[0.090,0.090,0.055],[0.044,0.053,0.084],[0.050,0.050,0.052],
  [0.030,0.030,0.032],[0.050,0.050,0.054],[0.036,0.046,0.075],[0.11,0.11,0.11],[0.050,0.055,0.035]];
/* who wears which colour: nobody within 8 m is the same person in the same colours, and in a group of two or three (1.6 m) the tops and the trousers differ */
const lumOf=c=>0.2126*c[0]+0.7152*c[1]+0.0722*c[2];
const LOG_TOP=PAL_TOP.map(c=>c.map(v=>Math.log(v+0.01))), LOG_BOT=PAL_BOT.map(c=>c.map(v=>Math.log(v+0.01)));   /* (how the eye takes a cloth: by its ratio, not its difference) */
function folkColours(P,D,n,cls){   /* each one's top and trousers: never the same person in the same clothes within 8 m, and what the ones round him (5 m, the nearest most) wear least */
  const out=new Float32Array(n*2), cell=8, H=new Map(), key=(i,j)=>(i+4096)*8192+(j+4096), twin=new Uint8Array(40), wt=new Float32Array(8), wb=new Float32Array(5), CL=new Int8Array(n*2),
    sim=(a,b)=>Math.max(0,1-(Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1])+Math.abs(a[2]-b[2]))/0.6);   /* (how alike two cloths look: two in the same green side by side read as twins, whatever their list says) */
  for(let i=0;i<n;i++){ const k=key(Math.floor(P[i*4]/cell),Math.floor(P[i*4+2]/cell)); let L=H.get(k); if(!L) H.set(k,L=[]); L.push(i); }
  for(let i=0;i<n;i++){ const x=P[i*4], z=P[i*4+2], id=D[i*4]|0, ci=Math.floor(x/cell), cj=Math.floor(z/cell), cc0=cls?cls(id)||[0,0]:[0,0]; twin.fill(0); wt.fill(0); wb.fill(0);
    for(let a=-3;a<=3;a++) for(let b=-3;b<=3;b++){ const L=H.get(key(ci+a,cj+b)); if(!L) continue; for(const j of L){ if(j>=i) continue; const dx=P[j*4]-x, dz=P[j*4+2]-z, d2=dx*dx+dz*dz; if(d2>400) continue; const t=out[j*2]|0, bo=out[j*2+1]|0, me=(D[j*4]|0)===id;
        if(me&&d2<64) twin[t*5+bo]=1; if(me) wt[t]+=d2<64?8:0.25;   /* (the same one again within 8 m never in the same top; within 20 m: in another top) */
        if(d2<25&&cc0){ const w=1/(0.6+d2), tj=LOG_TOP[CL[j*2]*8+t], bj=LOG_BOT[CL[j*2+1]*5+bo]; for(let u=0;u<8;u++) wt[u]+=w*sim(LOG_TOP[cc0[0]*8+u],tj); for(let u=0;u<5;u++) wb[u]+=w*sim(LOG_BOT[cc0[1]*5+u],bj); } } }
    const r=D[i*4+1], s0=Math.floor((((r*7919.31)%1)+1)%1*40)%40; let pick=-1, best=1e9;
    const cc=cc0;   /* (a light top over light trousers hardly ever: an old man in cream from cap to shoes) */
    for(let q=0;q<40;q++){ const c=(s0+q*17)%40, t=(c/5)|0, bo=c%5; if(twin[c]) continue; const ll=cc&&lumOf(PAL_TOP[cc[0]*8+t])>0.10&&lumOf(PAL_BOT[cc[1]*5+bo])>0.10?6:0, sc=wt[t]*2+wb[bo]+ll+q*0.0005; if(sc<best){ best=sc; pick=c; } }
    if(pick<0) pick=s0; out[i*2]=(pick/5)|0; out[i*2+1]=pick%5; CL[i*2]=cc0?cc0[0]:0; CL[i*2+1]=cc0?cc0[1]:0; }
  return out; }
/* the sheets: straight alpha (the normal sheet's alpha is the share of cloth, not a coverage), the colour sheet in sRGB */
const SHEETS={};
function sheet(file,srgb){
  let t=SHEETS[file]; if(!t){ t=SHEETS[file]=new THREE.Texture(); t.name=file; t.flipY=false; t.premultiplyAlpha=false; t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace; t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping; t.magFilter=THREE.LinearFilter; t.minFilter=THREE.LinearMipmapLinearFilter; t.generateMipmaps=true;
    const D=t.userData={ok:false,bad:false}, url=new URL("./"+file,import.meta.url).href; let n=0;
    D.get=()=>{ if(D.ok) return; D.bad=false; const im=new Image(), done=()=>{ if(D.ok) return; t.image=im; t.needsUpdate=true; D.ok=true; }; im.onload=()=>{ if(im.decode) im.decode().then(done,done); else done(); }; im.onerror=()=>{ D.bad=true; if(n<4) setTimeout(D.get,[1000,3000,8000,20000][n++]); }; im.src=url; };
    D.get(); }
  else if(t.userData.bad) t.userData.get();
  return t; }
/* the table on the GPU: four texels a figure (near rect, far rect, its size in metres, the phone), then three a person (front figures, back figures, classes) */
const TABS=new Map();
function folkTab(F){
  let t=TABS.get(F); if(t) return t; const nF=F.T.length/16, nP=F.P.length, d=new Float32Array(16*(nF+nP));
  d.set(F.T,0); for(let p=0;p<nP;p++){ const q=F.P[p], o=(nF+p)*16; for(let j=0;j<8;j++) d[o+j]=q.slots[j]; d[o+8]=q.tc; d[o+9]=q.bc; d[o+10]=q.child; d[o+11]=q.umb; }
  t=new THREE.DataTexture(d,4,nF+nP,THREE.RGBAFormat,THREE.FloatType); t.needsUpdate=true; TABS.set(F,t); return t; }
/* the lights of the scene, found once: the brightest directional is the sun */
const LITS=new WeakMap();
function litsOf(sc){ let L=LITS.get(sc); if(L) return L; L={dir:[],hemi:null,amb:null}; const ch=sc&&sc.children||[]; for(const o of ch){ if(o.isDirectionalLight) L.dir.push(o); else if(o.isHemisphereLight) L.hemi=o; else if(o.isAmbientLight) L.amb=o; } LITS.set(sc,L); return L; }
export const CUT={d:4.7,t:-1e9};   /* (the nearest a person is drawn this picture: r3d-feet.js leaves the shadow away with him) */
const FOLK_VS=`uniform vec2 uSd; uniform vec4 uSpot[6]; uniform vec4 uLead; uniform float uT; uniform float uMir; uniform float uFlash; uniform vec2 uFd; uniform sampler2D uTab; uniform float uNF; uniform float uNoPh; uniform vec3 uTop[24]; uniform vec3 uBot[15];
attribute vec4 aP; attribute vec4 aD; attribute float aV; attribute vec2 aC; varying vec2 vUv; varying vec3 vT; varying float vCut; varying vec2 vQ; varying vec4 vFl; varying vec3 vS; varying vec3 vTop; varying vec3 vBot; varying vec3 vR; varying vec3 vU; varying vec3 vF; varying float vNear;
#include <common>
#include <fog_pars_vertex>
void main(){
  vS=vec3(0.0); vTop=vec3(0.0); vBot=vec3(0.0); vR=vec3(1.0,0.0,0.0); vU=vec3(0.0,1.0,0.0); vF=vec3(0.0,0.0,1.0); vNear=0.0; vT=vec3(1.0);
  float P11=projectionMatrix[1][1], dmN=max(4.0,P11*uFd.x*0.00269), ct=1.0+0.18*fract(aD.y*11.3);
  if(position.z>0.5){ /* the shadow: a flat card on the ground, long away from the sun, as wide as the shoulders (gone with the person when he is too near) */
    vec2 dir=-normalize(uSd+vec2(0.0001,0.0)); float dd=length(cameraPosition.xz-aP.xz), kk=aV*aD.z*step(dmN*ct,dd), sl=0.95+0.5*fract(aD.y*3.1), sw=0.36+0.10*fract(aD.y*5.3);
    vec3 pg=aP.xyz+vec3(dir.x*(0.12+position.y*sl*0.22)-dir.y*position.x*sw*0.62, 0.05, dir.y*(0.12+position.y*sl*0.22)+dir.x*position.x*sw*0.62);
    vec4 mvg=viewMatrix*vec4(pg,1.0); gl_Position=projectionMatrix*mvg; if(kk<0.5) gl_Position=vec4(2.0,2.0,2.0,1.0);
    vUv=vec2(0.0); vCut=0.5; vQ=vec2(0.0); vFl=vec4(0.0); vT=vec3(aD.w); vS=vec3(position.x,position.y,clamp(aD.w*0.9,0.0,1.0)*step(0.3,aD.w));
    vec4 mvPosition=mvg;
    #include <fog_vertex>
    return; }
  vec2 n=cameraPosition.xz-aP.xz; float d=max(length(n),0.01); n/=d;
  float id=aD.x, r=aD.y, r1=fract(r*7.31), r2=fract(r*5.37+0.17), r3=fract(r*13.7+0.41), r4=fract(r*29.3+0.07), r5=fract(r*3.9+0.6);
  vec2 lk0=vec2(cos(aP.w),sin(aP.w)), lk=lk0;
  float ex=0.0, bw=0.0; vec2 bt=vec2(0.0);
  for(int i=0;i<6;i++){ float dd=distance(uSpot[i].xy,aP.xz), w=uSpot[i].w*(1.0-smoothstep(uSpot[i].z*0.4,uSpot[i].z,dd)); if(w>bw){ bw=w; bt=uSpot[i].xy-aP.xz; } ex=max(ex,w); }
  vec2 tl=uLead.xy-aP.xz; float dl=max(length(tl),0.01); tl/=dl;
  float fo=uLead.w*(1.0-smoothstep(uLead.z*0.7,uLead.z,dl))*step(0.18,r2)*step(-0.3,dot(tl,lk));
  lk=normalize(mix(lk,tl,fo*(0.55+0.4*r1))+vec2(0.0001,0.0));
  if(bw>0.3&&r3>0.25){ vec2 tb=normalize(bt+vec2(0.0001,0.0)); lk=normalize(mix(lk,tb,bw*0.6)); }
  float ca=dot(lk0,n), sa=dot(lk,vec2(n.y,-n.x));   /* (front or back by how he stands: a lens a little aside does not spin him round) */
  /* which moment: the ones who have their own level go up when the noise is higher, the rest of the time most stand; one in ten films for a while, one in twelve reacts */
  float th=0.10+0.80*r1, up=step(th,ex), cyc=fract(uT*(0.040+0.030*r2)+r3*7.0), pose=0.0;
  if(cyc<0.20&&r<0.72) pose=1.0; else if(cyc>0.50&&cyc<0.56&&r>0.62) pose=2.0;
  if(up>0.5){ pose=(r4<0.55)?1.0:2.0; if(ex>th+0.30&&r5<0.72) pose=3.0; if(ex>th+0.5) pose=(r5<0.5)?3.0:pose; }
  int pr=int(uNF+id+0.5); vec4 sl=texelFetch(uTab,ivec2(ca>0.0?0:1,pr),0), cl=texelFetch(uTab,ivec2(2,pr),0);
  int fr=int((pose<0.5?sl.x:pose<1.5?sl.y:pose<2.5?sl.z:sl.w)+0.5);
  if(uNoPh>0.5&&texelFetch(uTab,ivec2(3,fr),0).z>0.5){ int f0=int(sl.x+0.5), f2=int(sl.z+0.5), f3=int(sl.w+0.5); fr=texelFetch(uTab,ivec2(3,f0),0).z<0.5?f0:texelFetch(uTab,ivec2(3,f2),0).z<0.5?f2:f3; }   /* (before 2008: no phones) */
  float near=step(d,18.0*(0.86+0.28*fract(r*17.7)));
  vec4 uv=texelFetch(uTab,ivec2(near>0.5?0:1,fr),0), M=texelFetch(uTab,ivec2(2,fr),0), PH=texelFetch(uTab,ivec2(3,fr),0);
  float dmin=near>0.5?dmN:max(1.7,P11*uFd.x*0.005375), k=aV*step(dmin*ct,d);   /* (nobody larger than 1.6 times his own pixels: nearer than that he is left out, each one at his own point within a sixth past it) */
  float flip=sa>0.0?uMir:1.0-uMir, el=clamp((cameraPosition.y-aP.y-1.0)/d,0.0,1.2);
  float hop=(pose==3.0)?abs(sin(uT*(5.8+r2*1.6)+r3*40.0))*0.05*cl.z:0.0, sway=sin(uT*(0.35+0.5*r2)+r3*30.0)*0.012*(1.0-0.6*step(1.0,pose));
  vec3 upv=normalize(vec3(-n.x*0.4*el,1.0,-n.y*0.4*el)), rt=vec3(n.y,0.0,-n.x);
  float t=position.x+0.5, sc=0.95+0.10*clamp((aD.z-0.90)/0.17,0.0,1.0), xm=mix(M.x,M.y,t), ym=mix(M.z,M.w,position.y), xw=flip>0.5?-xm:xm;
  vec3 p=aP.xyz+(rt*(xw*sc+sway)+upv*(ym*sc+hop))*k;
  vec4 mvPosition=viewMatrix*vec4(p,1.0); if(position.y<0.5) mvPosition.xyz*=1.0-min(0.08/max(length(mvPosition.xyz),0.5),0.04);   /* (the feet a finger's breadth nearer the lens in depth only) */
  gl_Position=projectionMatrix*mvPosition;
  vUv=vec2(mix(uv.x,uv.z,t),mix(uv.y,uv.w,position.y)); vNear=near;
  vR=rt*(flip>0.5?-1.0:1.0); vU=upv; vF=cross(rt,upv);
  float lt=clamp((aD.w-0.58)/0.42,0.0,1.0); vT=vec3(lt*lt*(3.0-2.0*lt),0.70+0.30*lt,1.0);   /* (in the shade of a tree or the hill: what the sky gives past them) */
  float br=0.90+0.20*r3; vTop=uTop[int(cl.x+0.5)*8+int(aC.x+0.5)]*br; vBot=uBot[int(cl.y+0.5)*5+int(aC.y+0.5)]*(0.92+0.16*r5);
  vCut=mix(0.5,0.22,smoothstep(14.0,110.0,d));
  /* a camera flash at a phone: now and then, the ones who film; at night two or three a second in the whole picture, by day hardly one */
  float fk=fract(uT*0.045+r3*17.0), fon=(pose==1.0&&PH.z>0.5&&ca>0.0)?step(fk,0.006)*step(r4,uFlash):0.0, gli=(pose==1.0&&PH.z>0.5&&ca>0.0)?0.75*step(fract(uT*0.13+r1*9.0),0.40):0.0;
  if(fon<0.5) fon=-gli;   /* (by day a point of light on the phone now and then: negative, so it stays inside him) */
  vQ=vec2(xm,ym); vFl=vec4(mix(M.x,M.y,PH.x),mix(M.z,M.w,PH.y),fon,0.05+0.0035*d);
  #include <fog_vertex>
}`;
const FOLK_FS=`uniform sampler2D uNc; uniform sampler2D uNn; uniform sampler2D uFc; uniform sampler2D uFn; uniform vec3 uGain; uniform float uMs; uniform vec3 uSunD; uniform vec3 uSunC; uniform vec3 uSky; uniform vec3 uGnd; uniform vec3 uAmb; uniform vec3 uDirD[3]; uniform vec3 uDirC[3]; uniform float uWet; uniform vec4 uPL;
varying vec2 vUv; varying vec3 vT; varying float vCut; varying vec2 vQ; varying vec4 vFl; varying vec3 vS; varying vec3 vTop; varying vec3 vBot; varying vec3 vR; varying vec3 vU; varying vec3 vF; varying float vNear;
#include <common>
#include <fog_pars_fragment>
void main(){
  if(vS.z>0.5){ /* the soft contact shadow on the ground, stretched away from the sun: one dark blot, thinned by the picture's own dither */
    float al=(1.0-smoothstep(0.05,1.0,length(vS.xy)))*vS.z*0.42; float dz=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))));
    if(uMs<0.5&&al<dz) discard; if(uMs>0.5&&al<0.03) discard;
    gl_FragColor=vec4(vec3(0.0),uMs>0.5?al:1.0);   /* (black: it only ever darkens, also the darkest soil) */
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
    return; }
  vec2 gx=dFdx(vUv), gy=dFdy(vUv); vec4 t, nn;
  vec3 tb; if(vNear>0.5){ t=textureGrad(uNc,vUv,gx,gy); nn=textureGrad(uNn,vUv,gx,gy); tb=textureGrad(uNc,vUv,gx*4.0,gy*4.0).rgb; } else { t=textureGrad(uFc,vUv,gx,gy); nn=textureGrad(uFn,vUv,gx,gy); tb=textureGrad(uFc,vUv,gx*4.0,gy*4.0).rgb; }
  t.rgb=max(tb+(t.rgb-tb)*1.45,t.rgb*0.35);   /* (the folds, the creases and a face's lines a little deeper than the sheet holds them: what a photograph keeps and a soft picture loses) */
  float a=t.a, fl=max(vFl.z,0.0)*(1.0-smoothstep(0.35,1.0,length(vQ-vFl.xy)/vFl.w)), gk=max(-vFl.z,0.0)*(1.0-smoothstep(0.1,0.7,length(vQ-vFl.xy)/vFl.w));
  if(uMs>0.5){ a=clamp((a-vCut)/max(fwidth(a),0.002)+0.5,0.0,1.0); if(a<0.03&&fl<0.02) discard; } else { if(a<vCut&&fl<0.05) discard; a=1.0; }
  /* the colour: what the studio drew (skin, hair, shoes, a phone: as it is; the cloth the game colours: its light and its weave, in this person's colours) */
  vec3 c=t.rgb; float cw=nn.a, lum=dot(c,vec3(0.2126,0.7152,0.0722));
  c=mix(c,mix(vTop,vBot,smoothstep(0.3,0.7,nn.b))*(lum*2.0),cw);
  /* the light: the round's sun on the studio's normal, the sky from above and the ground from below (as three.js lights the riders), skin a little soft and lit through at its thin edges */
  vec2 q=nn.xy*2.0-1.0; float nz=sqrt(max(0.0,1.0-dot(q,q))); vec3 N=normalize(vR*q.x+vU*q.y+vF*nz);
  float mx=max(c.r,max(c.g,c.b)), sk=(1.0-cw)*smoothstep(0.10,0.25,(c.r-c.b)/max(mx,0.02))*step(c.b,c.g)*step(c.g,c.r)*step(0.025,mx);
  float sd=1.0-0.22*sk; c*=(1.0-0.45*(1.0-cw)*(1.0-sk)*(1.0-smoothstep(0.06,0.14,vQ.y)))*(1.0-0.35*(1.0-cw)*(1.0-sk)*(1.0-smoothstep(0.0,0.035,vQ.y)));   /* (skin a little less bright in the low sun: in its light only (sd), a face in the shade keeps its own colour; shoes worn and dusty, never the brightest thing in the shade) */
  float ndl=dot(N,uSunD), dif=mix(max(ndl,0.0),clamp((ndl+0.2)/1.2,0.0,1.0),sk*0.6);
  /* the sky: brighter on the side of the sun than away from it, a little less blue than the lamp's colour (the land round them is not blue in its shade); the ground below: the warm bounce of the soil */
  vec3 LW=vec3(0.2126,0.7152,0.0722), sky=mix(vec3(dot(uSky,LW)),uSky,0.45), gnd=max(dot(uGnd,LW),0.20*(dot(uSunC,LW)*max(uSunD.y,0.0)*vT.x+dot(uSky,LW)))*vec3(1.30,0.95,0.62);   /* (the ground below: what the soil round him sends back of the sun and the sky on it, warm) */ vec2 sh=normalize(uSunD.xz+vec2(0.0001,0.0));
  float sf=0.85+0.15*dot(N.xz,sh);
  c*=mix(vec3(1.0),vec3(0.80),uWet*cw)*(1.0-0.20*uWet*cw*smoothstep(0.35,0.85,N.y));   /* (a rain day: the cloth soaked darker, most on the shoulders) */
  float hw=0.5+0.5*N.y; vec3 L=uSunC*dif*vT.x*sd+((gnd*(1.0-hw)+sky*sf*min(hw*uPL.x,1.0))*vT.y+uAmb)*mix(vec3(1.0),vec3(1.10,0.94,0.84),sk)*mix(1.0,sd,uPL.z);   /* (skin in the shade stays warm: the light under it) */
  L+=uSunC*(uPL.y*mix(0.35,1.0,vT.x)*smoothstep(0.0,0.30,uSunD.y)*clamp(1.0-N.y,0.0,1.5))*vec3(1.12,0.96,0.78);   /* (the people's own light: the whole sky round a man standing, not half of it, but never more than the whole sky on the top of a head or a shoulder; and the warm bounce of the sunlit ground on his front, his chin and his hands) */
  for(int i=0;i<3;i++) L+=uDirC[i]*max(dot(N,uDirD[i]),0.0)*sd;
  float bk=max(0.0,-dot(normalize(vF.xz+vec2(0.0001,0.0)),sh)), bl=sk*pow(max(0.0,-dot(vF,uSunD)),3.0)*pow(1.0-nz,3.0)*0.22, rim=pow(1.0-nz,2.2)*bk*bk*0.9;   /* (the sun behind them: a warm edge on hair, shoulders and arms, also on dark cloth) */
  c=c*L*RECIPROCAL_PI+uSunC*vT.x*RECIPROCAL_PI*(c*sd*bl*vec3(1.0,0.55,0.40)+rim*(0.03+0.5*c*sd)*uPL.w);
  { float m2=max(c.r,max(c.g,c.b)); if(m2>0.10) c*=(0.10+(m2-0.10)/(1.0+(m2-0.10)/0.14))/m2; }   /* (a soft shoulder at the top: the film's curve stretches a face in the low sun to white) */
  c*=uGain; float k=clamp(fl,0.0,1.0); c=mix(c,vec3(5.0,4.6,3.6),max(k,gk*step(0.5,a))); a=max(a,k);
  gl_FragColor=vec4(c,a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;
function folkMesh(S,attrs,n,extra,flash){
  const F=S.folk, nF=F.T.length/16, sP=attrs.aP.array, sD=attrs.aD.array, sV=attrs.aV.array, cols=folkColours(sP,sD,n,id=>{ const q=F.P[id]; return q?[q.tc|0,q.bc|0]:null; });
  const g=new THREE.InstancedBufferGeometry(); g.setAttribute("position",new THREE.BufferAttribute(new Float32Array([-0.5,0,0,0.5,0,0,0.5,1,0,-0.5,1,0, -1,-1,1,1,-1,1,1,1,1,-1,1,1]),3)); g.setIndex([0,1,2,0,2,3,4,5,6,4,6,7]);
  const kP=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4), kD=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4), kV=new THREE.InstancedBufferAttribute(new Uint8Array(n),1), kC=new THREE.InstancedBufferAttribute(new Float32Array(n*2),2);
  [kP,kD,kV,kC].forEach(b=>b.setUsage(THREE.DynamicDrawUsage));
  g.setAttribute("aP",kP); g.setAttribute("aD",kD); g.setAttribute("aV",kV); g.setAttribute("aC",kC); g.instanceCount=n; g.boundingSphere=new THREE.Sphere(new THREE.Vector3(),1e6);
  const upd=(b,c)=>{ b.clearUpdateRanges(); b.addUpdateRange(0,c*b.itemSize); b.needsUpdate=true; }, V3=()=>new THREE.Vector3();
  const U=Object.assign(THREE.UniformsUtils.clone(THREE.UniformsLib.fog),{uNc:{value:sheet(F.near,true)},uNn:{value:sheet(F.nearN,false)},uFc:{value:sheet(F.far,true)},uFn:{value:sheet(F.farN,false)},uTab:{value:folkTab(F)},uNF:{value:nF},uNoPh:{value:MXG.CrowdAtlas&&MXG.CrowdAtlas.noPhone?1:0},
    uTop:{value:PAL_TOP.map(c=>new THREE.Vector3(c[0],c[1],c[2]))},uBot:{value:PAL_BOT.map(c=>new THREE.Vector3(c[0],c[1],c[2]))},uGain:{value:new THREE.Vector3(1,1,1)},uMs:{value:0},uSd:{value:new THREE.Vector2(1,0)},uFlash:{value:flash},uWet:{value:MXG.CrowdAtlas&&MXG.CrowdAtlas.setName==="rain"?1:0},uFd:{value:new THREE.Vector2(540,0)},
    uSunD:{value:new THREE.Vector3(0.5,0.7,0.3).normalize()},uSunC:{value:new THREE.Vector3(3,2.9,2.7)},uSky:{value:new THREE.Vector3(0.9,1.0,1.2)},uGnd:{value:new THREE.Vector3(0.5,0.4,0.3)},uAmb:{value:new THREE.Vector3()},uDirD:{value:[V3(),V3(),V3()]},uDirC:{value:[V3(),V3(),V3()]},uPL:{value:new THREE.Vector4(PL[0],PL[1],0,PL[2])}},extra||{});
  const m=new THREE.ShaderMaterial(Object.assign({uniforms:U,vertexShader:FOLK_VS,fragmentShader:FOLK_FS},CARDM)), me=new THREE.Mesh(g,m); me.name="people"; me.frustumCulled=false; me.matrixAutoUpdate=false;
  const lit=sc=>{ const L=litsOf(sc); let sun=null, sb=-1; for(const o of L.dir){ const b=o.visible?o.intensity*(o.color.r+o.color.g+o.color.b):0; if(b>sb){ sb=b; sun=o; } }
    if(sun){ U.uSunD.value.copy(sun.position).sub(sun.target.position).normalize(); U.uSunC.value.set(sun.color.r,sun.color.g,sun.color.b).multiplyScalar(sun.visible?sun.intensity:0); }
    let j=0; for(const o of L.dir){ if(o===sun||j>2) continue; U.uDirD.value[j].copy(o.position).sub(o.target.position).normalize(); U.uDirC.value[j].set(o.color.r,o.color.g,o.color.b).multiplyScalar(o.visible?o.intensity:0); j++; } for(;j<3;j++) U.uDirC.value[j].set(0,0,0);
    const h=L.hemi; if(h){ const k=h.visible?h.intensity:0; U.uSky.value.set(h.color.r,h.color.g,h.color.b).multiplyScalar(k); U.uGnd.value.set(h.groundColor.r,h.groundColor.g,h.groundColor.b).multiplyScalar(k); }
    const am=L.amb; if(am){ const k=am.visible?am.intensity:0; U.uAmb.value.set(am.color.r,am.color.g,am.color.b).multiplyScalar(k); } };
  const pack=prePack(me,cam=>{ const e=cam.matrixWorld.elements, cx=e[12], cy=e[13], cz=e[14], fx=-e[8], fy=-e[9], fz=-e[10], rx=e[0], ry=e[1], rz=e[2], xs=1.12/Math.max(0.2,cam.projectionMatrix.elements[0]), pP=kP.array, pD=kD.array, pV=kV.array, pC=kC.array; let c=0;
    for(let i=0;i<n;i++){ if(sV[i]<1) continue; const o=i*4, dx=sP[o]-cx, dy=sP[o+1]-cy, dz=sP[o+2]-cz, dep=dx*fx+dy*fy+dz*fz; if(dep<-3) continue; const lat=dx*rx+dy*ry+dz*rz; if((lat<0?-lat:lat)>(dep+4)*xs+2.5) continue;
      const q=c*4; pP[q]=sP[o]; pP[q+1]=sP[o+1]; pP[q+2]=sP[o+2]; pP[q+3]=sP[o+3]; pD[q]=sD[o]; pD[q+1]=sD[o+1]; pD[q+2]=sD[o+2]; pD[q+3]=sD[o+3]; pV[c]=1; pC[c*2]=cols[i*2]; pC[c*2+1]=cols[i*2+1]; c++; }
    g.instanceCount=c; if(c){ upd(kP,c); upd(kD,c); upd(kV,c); upd(kC,c); } });   /* (packed before the picture: prePack, r3d-people-near.js) */
  me.onBeforeRender=(r,sc,cam)=>{ U.uMs.value=r.getRenderTarget()===null?msOf(r):0; r.getDrawingBufferSize(V2); U.uFd.value.x=V2.y; lit(sc);
    const P11=cam.projectionMatrix.elements[5]; CUT.d=Math.max(4.0,P11*V2.y*0.00269)*1.18; CUT.t=performance.now(); if(MXG) MXG.FolkCut=CUT; pack(r,sc,cam); };
  me.userData.crowd={n:n,places:sP,data:sD,near:null,colours:cols,folk:true,people:S.people,table:F};   /* (for the tests) */
  return me; }

/* ---------------- the mesh ---------------- */
const FS=`uniform sampler2D map; uniform vec3 uGain; uniform vec3 uSh; uniform vec3 uSn; uniform vec3 uK; uniform float uMs; varying vec2 vUv; varying vec3 vT; varying float vCut; varying float vL; varying vec2 vQ; varying vec4 vFl; varying vec3 vS;
#include <common>
#include <fog_pars_fragment>
void main(){
  if(vS.z>0.5){ /* the soft contact shadow on the ground, stretched away from the sun: one dark blot, thinned by the picture's own dither */
    float al=(1.0-smoothstep(0.05,1.0,length(vS.xy)))*vS.z*0.42; float dz=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))));
    if(uMs<0.5&&al<dz) discard; if(uMs>0.5&&al<0.03) discard;
    gl_FragColor=vec4(vec3(0.0),uMs>0.5?al:1.0);   /* (black: it only ever darkens, also the darkest soil) */
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
    return; }
  vec4 t=texture2D(map,vUv); float a=t.a;
  float fl=vFl.z*(1.0-smoothstep(0.35,1.0,length((vQ-vFl.xy)*vec2(1.1,2.2)/vFl.w)));
  if(uMs>0.5){ a=clamp((a-vCut)/max(fwidth(a),0.002)+0.5,0.0,1.0); if(a<0.03&&fl<0.02) discard; } else { if(a<vCut&&fl<0.05) discard; a=1.0; }
  vec3 c=min(t.rgb/max(t.a,0.02),vec3(1.0)); c=c*(c*(c*0.305306011+0.682171111)+0.012522878);
  float lm=dot(c,vec3(0.3,0.59,0.11)); c=mix(vec3(lm),c,uK.x)*mix(uSh,uSn,smoothstep(0.12,0.88,vL+(sqrt(lm)-uK.z)*uK.y));
  c*=vT*uGain; float k=clamp(fl,0.0,1.0); c=mix(c,vec3(5.0,4.6,3.6),k); a=max(a,k);
  gl_FragColor=vec4(c,a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;
const VS=`uniform vec2 uSd; uniform vec4 uSpot[6]; uniform vec4 uLead; uniform float uT; uniform float uMir; uniform vec4 uAt; uniform float uFlash; uniform float uHd[96]; uniform float uNr; uniform vec2 uFd;
attribute vec4 aP; attribute vec4 aD; attribute float aV; attribute vec2 aN; varying float vL; varying vec2 vUv; varying vec3 vT; varying float vCut; varying vec2 vQ; varying vec4 vFl; varying vec3 vS;
#include <common>
#include <fog_pars_vertex>
void main(){
  vS=vec3(0.0);
  if(position.z>0.5){ /* the shadow: a flat card on the ground, long away from the sun, as wide as the shoulders */
    vec2 dir=-normalize(uSd+vec2(0.0001,0.0)); float dd=length(cameraPosition.xz-aP.xz), kk=aV*aD.z*step(1.7,dd), sl=0.95+0.5*fract(aD.y*3.1), sw=0.36+0.10*fract(aD.y*5.3);
    vec3 pg=aP.xyz+vec3(dir.x*(0.12+position.y*sl*0.22)-dir.y*position.x*sw*0.62, 0.05, dir.y*(0.12+position.y*sl*0.22)+dir.x*position.x*sw*0.62);
    vec4 mvg=viewMatrix*vec4(pg,1.0); gl_Position=projectionMatrix*mvg; if(kk<0.5) gl_Position=vec4(2.0,2.0,2.0,1.0);
    vL=0.5; vUv=vec2(0.0); vCut=0.5; vQ=vec2(0.0); vFl=vec4(0.0); vT=vec3(aD.w); vS=vec3(position.x,position.y,clamp(aD.w*0.9,0.0,1.0)*step(0.3,aD.w));
    vec4 mvPosition=mvg;
    #include <fog_vertex>
    return; }
  vec2 n=cameraPosition.xz-aP.xz; float d=max(length(n),0.01); n/=d;
  float id=aD.x, r=aD.y, r1=fract(r*7.31), r2=fract(r*5.37+0.17), r3=fract(r*13.7+0.41), r4=fract(r*29.3+0.07), r5=fract(r*3.9+0.6);
  vec2 lk=vec2(cos(aP.w),sin(aP.w));
  /* the noise here (the leader, whoever is in the air, a crash, the flag): how strong, and where it is */
  float ex=0.0, bw=0.0; vec2 bt=vec2(0.0);
  for(int i=0;i<6;i++){ float dd=distance(uSpot[i].xy,aP.xz), w=uSpot[i].w*(1.0-smoothstep(uSpot[i].z*0.4,uSpot[i].z,dd)); if(w>bw){ bw=w; bt=uSpot[i].xy-aP.xz; } ex=max(ex,w); }
  vec2 tl=uLead.xy-aP.xz; float dl=max(length(tl),0.01); tl/=dl;
  float fo=uLead.w*(1.0-smoothstep(uLead.z*0.7,uLead.z,dl))*step(0.18,r2)*step(-0.3,dot(tl,lk));
  lk=normalize(mix(lk,tl,fo*(0.55+0.4*r1))+vec2(0.0001,0.0));
  if(bw>0.3&&r3>0.25){ vec2 tb=normalize(bt+vec2(0.0001,0.0)); lk=normalize(mix(lk,tb,bw*0.6)); }
  float ca=dot(lk,n), sa=dot(lk,vec2(n.y,-n.x)), an=atan(abs(sa),ca)/0.7853982;
  float vw=an<0.5?0.0:an<1.5?1.0:an<2.5?2.0:3.0;
  /* which moment: the ones who have their own level go up when the noise is higher, the rest of the time most stand; one in ten films for a while, one in twelve reacts */
  float th=0.10+0.80*r1, up=step(th,ex), cyc=fract(uT*(0.040+0.030*r2)+r3*7.0), calm=0.0;
  float pose=0.0;
  if(cyc<0.085&&r<0.62) pose=1.0; else if(cyc>0.50&&cyc<0.56&&r>0.62) pose=2.0;
  if(up>0.5){ pose=(r4<0.55)?1.0:2.0; if(ex>th+0.30&&r5<0.72) pose=3.0; if(ex>th+0.5) pose=(r5<0.5)?3.0:pose; }
  if(vw>2.5&&pose==3.0&&r5>0.4) pose=2.0;
  float flip=(vw>0.5&&vw<2.5)?(sa>0.0?uMir:1.0-uMir):step(0.5,r4);
  float col=mod(id,3.0)*16.0+pose*4.0+vw, row=floor(id/3.0);
  float el=clamp((cameraPosition.y-aP.y-1.0)/d,0.0,1.2), k=aV*aD.z*step(max(1.7,min(projectionMatrix[1][1]*uFd.x*1.1/uFd.y,12.0)),d)*(uNr>0.5?(aN.x<-0.5?step(10.0,d):step(uNr*(0.86+0.28*fract(r*17.7)),d)):1.0);   /* (whoever the near sheet draws is not drawn here) */
  float hop=(pose==3.0)?abs(sin(uT*(5.8+r2*1.6)+r3*40.0))*0.05:(pose==1.0?0.0:0.0), sway=sin(uT*(0.35+0.5*r2)+r3*30.0)*0.014*(1.0-0.6*step(1.0,pose));
  vec3 upv=normalize(vec3(-n.x*0.4*el,1.0,-n.y*0.4*el));
  vec3 p=aP.xyz+(vec3(n.y,0.0,-n.x)*(position.x*1.1+sway)+upv*(position.y*2.2*(0.93+0.13*r5)+hop))*k;
  vL=0.48+0.34*dot(n,uSd)+dot(vec2(n.y,-n.x),uSd)*position.x*2.6+(position.y-0.4)*0.42;
  vec4 mvPosition=viewMatrix*vec4(p,1.0); gl_Position=projectionMatrix*mvPosition;
  float u=mix(0.5+position.x,0.5-position.x,flip);
  vUv=vec2((col+0.03+u*0.94)/uAt.x,(row+1.0-0.006-position.y*0.988)/uAt.y);
  vT=vec3(aD.w)*vec3(1.0+0.10*(fract(aD.y*9.7)-0.5),1.0,1.0-0.10*(fract(aD.y*9.7)-0.5)); vCut=mix(0.5,0.22,smoothstep(14.0,110.0,d));
  /* a camera flash at a phone: now and then, the ones who film; at night two or three a second in the whole picture, by day hardly one */
  float fk=fract(uT*0.045+r3*17.0), fon=(pose==1.0&&vw<2.5)?step(fk,0.006)*step(r4,uFlash):0.0;
  vQ=vec2(position.x+0.5,position.y); vFl=vec4(0.5+(flip>0.5?-1.0:1.0)*(0.03+0.04*r1)*step(0.5,vw),clamp(uHd[int(id)]+0.015,0.0,0.99),fon,0.09+0.0045*d+0.03*r2);
  #include <fog_vertex>
}`;
const CARDM={fog:true,side:THREE.DoubleSide,alphaToCoverage:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.ZeroFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor};
const MSC=new WeakMap(), V2=new THREE.Vector2();
function msOf(r){ let v=MSC.get(r); if(v===undefined){ v=0; try{ const a=r.getContext().getContextAttributes(); v=a&&a.antialias&&r.getContext().getParameter(0x80A9)>1?1:0; }catch(e){} MSC.set(r,v); } return v; }

/* tier: "lo" | "hi"; attrs: {aP, aD, aV}; extra: uniforms of r3d-outdoor (uSpot, uLead, uT, uSd, uSh, uSn, uK); flash: 0..1 (the night) */
export function peopleMesh(tier,attrs,n,extra,flash){
  folkIn(MXG.CrowdAtlas); { const A=MXG.CrowdAtlas, S=A.sets[A.setName||"modern"]; if(S&&S.folk) return folkMesh(S,attrs,n,extra,flash); }
  const A=MXG.CrowdAtlas, S=A.sets[A.setName||"modern"], T=S[tier], pl=S.people, rows=Math.ceil(pl.length/A.per), hd=new Float32Array(96);
  for(let i=0;i<pl.length&&i<96;i++) hd[i]=pl[i].h*0.945/2.2;
  const g=new THREE.InstancedBufferGeometry(); g.setAttribute("position",new THREE.BufferAttribute(new Float32Array([-0.5,0,0,0.5,0,0,0.5,1,0,-0.5,1,0, -1,-1,1,1,-1,1,1,1,1,-1,1,1]),3)); g.setIndex([0,1,2,0,2,3,4,5,6,4,6,7]);
  /* what the lens sees is packed every picture (nobody behind the lens or far to the side, nobody hidden): fewer triangles than one card for each of the thousands along the track; nothing is allocated */
  const sP=attrs.aP.array, sD=attrs.aD.array, sV=attrs.aV.array, an=nearAssign(attrs,n,pl,A.setName);
  const kP=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4), kD=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4), kV=new THREE.InstancedBufferAttribute(new Uint8Array(n),1), kN=an?new THREE.InstancedBufferAttribute(new Float32Array(n*2),2):null;
  [kP,kD,kV].forEach(b=>b.setUsage(THREE.DynamicDrawUsage)); if(kN) kN.setUsage(THREE.DynamicDrawUsage); const kN2=kN?kN.array:null;
  g.setAttribute("aP",kP); g.setAttribute("aD",kD); g.setAttribute("aV",kV); if(kN) g.setAttribute("aN",kN); g.instanceCount=n; g.boundingSphere=new THREE.Sphere(new THREE.Vector3(),1e6);
  const upd=(b,c)=>{ b.clearUpdateRanges(); b.addUpdateRange(0,c*b.itemSize); b.needsUpdate=true; };
  const U=Object.assign(THREE.UniformsUtils.clone(THREE.UniformsLib.fog),{map:{value:photo(T.src)},uGain:{value:new THREE.Vector3(1,1,1)},uMs:{value:0},uSd:{value:new THREE.Vector2(1,0)},uSh:{value:new THREE.Vector3(1,1,1)},uSn:{value:new THREE.Vector3(1,1,1)},uK:{value:new THREE.Vector3(1,0,0.4)},
    uAt:{value:new THREE.Vector4(A.cols,rows,0,0)},uFlash:{value:flash},uHd:{value:hd},uNr:{value:0},uFd:{value:new THREE.Vector2(540,1.6*T.ch)}},extra||{});
  const m=new THREE.ShaderMaterial(Object.assign({uniforms:U,vertexShader:VS,fragmentShader:FS},CARDM)), me=new THREE.Mesh(g,m); me.name="people"; me.frustumCulled=false; me.matrixAutoUpdate=false;
  const pack=prePack(me,cam=>{ const e=cam.matrixWorld.elements, cx=e[12], cy=e[13], cz=e[14], fx=-e[8], fy=-e[9], fz=-e[10], rx=e[0], ry=e[1], rz=e[2], xs=1.12/Math.max(0.2,cam.projectionMatrix.elements[0]), pP=kP.array, pD=kD.array, pV=kV.array; let c=0;
    for(let i=0;i<n;i++){ if(sV[i]<1) continue; const o=i*4, dx=sP[o]-cx, dy=sP[o+1]-cy, dz=sP[o+2]-cz, dep=dx*fx+dy*fy+dz*fz; if(dep<-3) continue; const lat=dx*rx+dy*ry+dz*rz; if((lat<0?-lat:lat)>(dep+4)*xs+2.5) continue;
      const q=c*4; pP[q]=sP[o]; pP[q+1]=sP[o+1]; pP[q+2]=sP[o+2]; pP[q+3]=sP[o+3]; pD[q]=sD[o]; pD[q+1]=sD[o+1]; pD[q+2]=sD[o+2]; pD[q+3]=sD[o+3]; pV[c]=1; if(an){ kN2[c*2]=an[i*2]; kN2[c*2+1]=an[i*2+1]; } c++; }
    g.instanceCount=c; if(c){ upd(kP,c); upd(kD,c); upd(kV,c); if(an) upd(kN,c); } });   /* (packed before the picture: prePack, r3d-people-near.js) */
  me.onBeforeRender=(r,sc,cam)=>{ U.uMs.value=r.getRenderTarget()===null?msOf(r):0; r.getDrawingBufferSize(V2); U.uFd.value.x=V2.y; pack(r,sc,cam); };   /* (nobody is drawn larger than 1.6 times his own pixels: nearer than that the card is left out) */   /* (nobody is drawn larger than 1.6 times his own pixels: nearer than that the card is left out) */
  const nm=nearMesh(me,attrs,n,pl,A.setName,an); if(nm) me.add(nm);
  me.userData.crowd={n:n,places:sP,near:an};   /* (for the tests) */
  return me; }
