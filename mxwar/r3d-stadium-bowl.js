/* MOTOCROSS WAR 3D — THE STADIUM BOWL (owner: stadium): the enormous lit stadium of the cover. A deep three-tier bowl lofted round the floor
   (lower seats, a cross aisle, upper lower-seats, the concourse and its LED ribbon, the suites' windows, the cantilever, the upper deck, the rim
   with its ribbon and a roof edge of lights), a crowd of tens of thousands (r3d-crowd.js: our own studio people, one card a seat on the lower tier, rows of
   them on the slopes above; they follow the leader and get up), the ad boards round the floor, light towers with banks of floodlights and
   their glow and flares, big video boards (lap, leader, race clock), haze cones from the banks. ES module on three.js r160 (vendored at
   ui/vendor). Original art only: every texture but the people is drawn in code (r3d-stadium-art.js).
   stadium(C, look, q, root, ctx) -> {cx, cz, frame(dt, tw, cam, T, lap, len, leaderNum, RST, leader, done), board}. q = quality options (q.lo = Reduce effects / the Stick;
   optional tier fields, all with defaults from q.lo: q.segs, q.fancy, q.towers, q.haze). The bowl's footprint is a superellipse (e = 6) round the floor:
   r3d-cams.js keeps cameras inside a smaller one (e = 4), so every camera stays inside. */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
import {place} from "./r3d-olddays.js";   /* the old seasons: no video boards in the bowl before 1998 */
const THREE=THREE_NS;
import {lin,mixc,clamp,sstep,canvas,tex,rngf,merge,paint,xf,clear,softMap} from "./r3d-util.js";
import {SOIL,dirtMaps,floorMaterial} from "./r3d-track.js";
import {floorBake} from "./r3d-floor.js";
import {crowdState,crowdRows,seatCards,SEATS} from "./r3d-crowd.js";
import {wallTex,WALLV,suitesTex2,ribbonTex,drawBoard,glowSheet,BRAND,PROPS,propsUV,propsTex} from "./r3d-stadium-art.js";
import {culture} from "./r3d-culture.js";   /* number 29: what makes a real stadium itself */
import {exitPlan,cutMouth,tunnelParts,darkMesh,MOUTH} from "./r3d-exitgate.js";   /* number 13: the tunnel the riders leave by */
import {kindOf,windowOf} from "./r3d-stadium-kinds.js";   /* which building it is: its roof, its shape, its tiers, its seats (the stadiums' kinds) */
import {buildRoof} from "./r3d-stadium-roof.js";
import {profileOf,cutGeo,cutRows,seatTint} from "./r3d-stadium-shape.js";
import {viewParts,glassTex} from "./r3d-stadium-view.js";

const sgn=v=>v<0?-1:1;
/* Reduce effects or reduced motion (the page's own attributes, as game.js sets them): the world stays still */
function stillWorld(){ try{ const d=document.documentElement, B=(typeof window!=="undefined")&&window.BGUI; return d.getAttribute("data-effects")==="reduced"||d.getAttribute("data-motion")==="reduce"||!!(B&&B.reducedMotion&&B.reducedMotion()); }catch(e){ return false; } }   /* (the same test as r3d-quality.js motionMode) */
/* the footprint: a superellipse resampled to equal steps along its length, with the outward normal at every point */
function makeRing(cx,cz,rx,rz,e,segs){
  const M=4096, P=new Float64Array((M+1)*2), Lc=new Float64Array(M+1);
  for(let i=0;i<=M;i++){ const a=i/M*Math.PI*2, ca=Math.cos(a), sa=Math.sin(a); P[i*2]=sgn(ca)*Math.pow(Math.abs(ca),2/e)*rx; P[i*2+1]=sgn(sa)*Math.pow(Math.abs(sa),2/e)*rz;
    if(i) Lc[i]=Lc[i-1]+Math.hypot(P[i*2]-P[i*2-2],P[i*2+1]-P[i*2-1]); }
  const tot=Lc[M], pts=[]; let j=0;
  for(let k=0;k<segs;k++){ const t=k/segs*tot; while(j<M-1&&Lc[j+1]<t) j++; const f=(t-Lc[j])/((Lc[j+1]-Lc[j])||1);
    const px=P[j*2]+(P[j*2+2]-P[j*2])*f, pz=P[j*2+1]+(P[j*2+3]-P[j*2+1])*f;
    let nx=sgn(px)*Math.pow(Math.abs(px/rx),e-1)/rx, nz=sgn(pz)*Math.pow(Math.abs(pz/rz),e-1)/rz; const l=Math.hypot(nx,nz)||1;
    pts.push({x:cx+px,z:cz+pz,nx:nx/l,nz:nz/l,a:Math.atan2(sgn(pz)*Math.pow(Math.abs(pz/rz),e/2),sgn(px)*Math.pow(Math.abs(px/rx),e/2))}); }
  return {pts:pts,len:tot,n:segs};
}
/* the level curve at distance d outside the footprint: x, z, and the running length along it (the seats are 0.55 m wherever it is) */
function levelFn(ring){
  const cache={};
  return d=>{ const k=d.toFixed(3); if(cache[k]) return cache[k]; const n=ring.n, X=new Float32Array(n+1), Z=new Float32Array(n+1), U=new Float64Array(n+1);
    for(let i=0;i<=n;i++){ const p=ring.pts[i%n]; X[i]=p.x+p.nx*d; Z[i]=p.z+p.nz*d; if(i) U[i]=U[i-1]+Math.hypot(X[i]-X[i-1],Z[i]-Z[i-1]); }
    return cache[k]={X:X,Z:Z,U:U,len:U[n]}; };
}
/* a mesh builder: position, uv, vertex colour, aRing (x = where round the bowl 0..1, y = an aisle's width there, as a fraction of the bowl) */
function Mesher(){
  const P=[],UV=[],C=[],RG=[],I=[]; let n=0;
  const A={vert(x,y,z,u,v,r,g,b,rx,ry){ P.push(x,y,z); UV.push(u,v); C.push(r,g,b); RG.push(rx||0,ry||0); return n++; },
    quad(a,b,c,d){ I.push(a,b,c,b,d,c); },
    count(){ return n; }, tris(){ return I.length/3; },
    geo(){ const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(P,3)); g.setAttribute("uv",new THREE.Float32BufferAttribute(UV,2)); g.setAttribute("color",new THREE.Float32BufferAttribute(C,3));
      g.setAttribute("aRing",new THREE.Float32BufferAttribute(RG,2)); g.setIndex(I); return g; }};
  return A;
}
/* a lofted strip between two profile points pr = [d0, y0, d1, y1] (distance out from the footprint, height), cut into `sub` steps; fn(t, ringFrac, U, out) fills out {u, v, r, g, b, ar} */
function loft(M,LV,segs,pr,sub,fn){
  const L0=LV(pr[0]), L1=LV(pr[2]), out={u:0,v:0,r:1,g:1,b:1,ar:0}, rows=[];
  for(let s=0;s<=sub;s++){ const t=s/sub, row=[];
    for(let i=0;i<=segs;i++){ const x=L0.X[i]+(L1.X[i]-L0.X[i])*t, z=L0.Z[i]+(L1.Z[i]-L0.Z[i])*t, y=pr[1]+(pr[3]-pr[1])*t, U=L0.U[i]+(L1.U[i]-L0.U[i])*t;
      out.ar=0; fn(t,i/segs,U,out); row.push(M.vert(x,y,z,out.u,out.v,out.r,out.g,out.b,i/segs,out.ar)); }
    rows.push(row); }
  for(let s=0;s<sub;s++) for(let i=0;i<segs;i++) M.quad(rows[s][i],rows[s][i+1],rows[s+1][i],rows[s+1][i+1]);
}

/* a sprite glow: instanced camera-facing quads (soft light or starburst from the sheet), additive; per instance: position + size (the matrix), a tint (instance colour), the sprite and a
   twinkle. Tone mapping and the colour space are the frame's own (so the glow looks the same drawn directly or through a post chain). */
export function glowSprites(sheet,list,U){
  const geo=new THREE.PlaneGeometry(1,1), n=list.length, kind=new Float32Array(n), amp=new Float32Array(n), ph=new Float32Array(n), dir=new Float32Array(n*4);
  const mat=new THREE.ShaderMaterial({uniforms:{map:{value:sheet},uTime:U.uTime,uCone:U.uCone||{value:1},uHdr:{value:1}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false,
    vertexShader:`attribute float aKind; attribute float aAmp; attribute float aPh; attribute vec4 aDir; varying vec2 vUv; varying vec3 vCol; varying float vK; varying float vI; uniform float uTime; uniform float uCone;
void main(){ vUv=uv; vK=aKind; vCol=instanceColor; vI=aAmp*(0.86+0.14*sin(uTime*(3.0+aPh*5.0)+aPh*40.0));
  vec4 c=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.); float s=length(instanceMatrix[0].xyz);
  if(aKind>2.5){ /* a shaft of light: from the lamp along aDir (world), as it shows on the screen; thin on the screen when it points at the lens */
    vec2 dv=(viewMatrix*vec4(aDir.xyz,0.0)).xy; float fl=length(dv); vec2 ax=fl>0.001?dv/fl:vec2(0.0,-1.0); vec2 pp=vec2(-ax.y,ax.x); float along=0.5-position.y, L=s*max(fl,0.3);
    c.xy+=ax*along*L+pp*position.x*s*aDir.w; vI*=uCone; c.z+=min(s*0.1,1.0); } else { c.xy+=position.xy*s; c.z+=min(s*0.35,2.0); }
  gl_Position=projectionMatrix*c; }`,
    fragmentShader:`uniform sampler2D map; uniform float uHdr; varying vec2 vUv; varying vec3 vCol; varying float vK; varying float vI;
void main(){ vec2 uv=vec2(vUv.x*0.25+0.25*vK,vUv.y); vec4 t=texture2D(map,uv); gl_FragColor=vec4(vCol*t.rgb*t.a*vI*1.5*uHdr,t.a);   /* uHdr: 1 = the plain frame, 2.5 = the HDR chain is on (r3d-look.js sets it): the glows rise above the bloom threshold */
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`});
  const m=new THREE.InstancedMesh(geo,mat,n), M=new THREE.Matrix4(), c=new THREE.Color();
  list.forEach((g,i)=>{ M.makeScale(g.s,g.s,g.s); M.setPosition(g.x,g.y,g.z); m.setMatrixAt(i,M); c.setRGB(g.r,g.g,g.b); m.setColorAt(i,c); kind[i]=g.k||0; amp[i]=g.a==null?1:g.a; ph[i]=g.p==null?(i*0.6180339)%1:g.p; dir[i*4]=g.dx||0; dir[i*4+1]=g.dy||0; dir[i*4+2]=g.dz||0; dir[i*4+3]=g.w||0.3; });
  geo.setAttribute("aKind",new THREE.InstancedBufferAttribute(kind,1)); geo.setAttribute("aAmp",new THREE.InstancedBufferAttribute(amp,1)); geo.setAttribute("aPh",new THREE.InstancedBufferAttribute(ph,1)); geo.setAttribute("aDir",new THREE.InstancedBufferAttribute(dir,4));
  mat.userData.hdr=true; m.instanceMatrix.needsUpdate=true; if(m.instanceColor) m.instanceColor.needsUpdate=true; m.frustumCulled=false; m.renderOrder=5; return m;   /* userData.hdr: already written for the HDR chain (the lead's L.apply leaves it alone) */
}

export function stadium(C,look,q,root,ctx){
  const lo=!!q.lo, F=C.layout.floor||[-66,66,-48,32], x0=F[0], x1=F[1], z0=F[2], z1=F[3], cx=(x0+x1)/2, cz=(z0+z1)/2, W=x1-x0, D=z1-z0;
  /* the quality tier: from the perf specialist's options when they exist (crowd.detail 0.35 / 0.7 / 1, crowd.anim, post.shafts, tier id), else from lo; each field can also be given outright (q.segs, q.fancy, q.cards, q.towers, q.haze, q.banners) */
  const det=q.crowdDetail!=null?q.crowdDetail:(lo?0.35:1), kind=kindOf(look), dome=kind.roof!=="open"&&kind.roof!=="hole"&&kind.roof!=="canopy";   /* (dome: a closed roof over the floor: the kind of the building says so, not the name alone) */
  const fancy=q.fancy!=null?!!q.fancy:(q.crowdAnim!=null?!!q.crowdAnim:!lo), hazeOn=q.haze!=null?!!q.haze:(q.post&&q.post.shafts!=null?!!q.post.shafts:!lo);
  const segs=q.segs||(det>=1?128:det>=0.7?96:72), nTow=q.towers||(det>=1?10:det>=0.7?8:6), nCards=q.cards!=null?q.cards:(det>=0.7?3:0), nBan=q.banners!=null?q.banners:(det>=0.7?14:0);
  const U={uTime:{value:0},uCone:{value:1}}, R=rngf(4151);
  /* the way out (r3d-exitgate.js): the wall, the boards, the net and the first rows are open where the tunnel is */
  const EX=exitPlan(C), open=(g,nT)=>EX?cutMouth(g,EX,MOUTH.a0,MOUTH.a1,MOUTH.b,MOUTH.y0,MOUTH.y1,nT):g, atMouth=(x,z,a1,b1)=>{ if(!EX) return false; const dx=x-EX.gate.x, dz=z-EX.gate.z, c=Math.cos(EX.gate.th), s=Math.sin(EX.gate.th), a=dx*c+dz*s; return a>-2&&a<a1&&Math.abs(-dx*s+dz*c)<b1; };
  /* the dirt floor: the dirt specialist's floor material (milestone 2 merge, the dirt's request: r3d-track.js floorMaterial: the same calm floor maps plus a second, rotated sample and
     damp / dry patches 15-30 m across, so the floor no longer repeats every 7 m when seen from the stands; 2 texture samples and 1 program more) */
  const Sx=SOIL[look.soil]||SOIL["stadium-dirt"], fc=mixc(lin(Sx[0]),lin(Sx[2]),0.6);
  const floorMat=floorMaterial(look,lo,[fc[0]*1.12,fc[1]*1.10,fc[2]*1.06],W,D); floorBake(floorMat,C,look,q,{x0:cx-(W+4)/2,z0:cz-(D+4)/2,w:W+4,d:D+4});   /* (r3d-floor.js: the baked floor: patches, loader arcs, the lanes' contact shade) */
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(W+4,D+4),floorMat);
  floor.rotation.x=-Math.PI/2; floor.position.set(cx,-0.16,cz); floor.receiveShadow=true; root.add(floor);   /* under the deepest rut of the track, so it never shows through the dirt */
  /* the footprint and the profile of the bowl: [distance out, height, distance out, height] */
  const ring=makeRing(cx,cz,W/2+1.5,D/2+1.5,kind.e,segs), LV=levelFn(ring);
  const PRF=profileOf(kind), PR=PRF.PR, MID=PRF.mid, CROSS=PRF.cross;   /* (r3d-stadium-shape.js: the default kind gives the old table exactly) */
  /* where the stands are: bowlY(x, z) -> {y: the height of the seats / structure at that place (0 on the floor), d: how far out from the footprint (negative = on the floor)}.
     For cameras (keep an eye above the stand under it) and anything that must not stand inside the bowl. */
  const PROF=PRF.PROF;
  function bowlY(x,z){ let bi=0,bd=1e9; for(let i=0;i<ring.n;i++){ const p=ring.pts[i], d2=(p.x-x)*(p.x-x)+(p.z-z)*(p.z-z); if(d2<bd){ bd=d2; bi=i; } }
    const p=ring.pts[bi], d=(x-p.x)*p.nx+(z-p.z)*p.nz; if(d<=PROF[0][0]) return {y:0,d:d}; const cutHere=WIN&&gone(bi/segs);
    for(let k=1;k<PROF.length;k++){ if(d<=PROF[k][0]||k===PROF.length-1){ const a=PROF[k-1], b=PROF[k], t=b[0]===a[0]?1:clamp((d-a[0])/(b[0]-a[0]),0,1), yy=a[1]+(b[1]-a[1])*t; return {y:cutHere?Math.min(yy,cutY+0.3):yy,d:d}; } }
    return {y:0,d:d}; }
  /* ---- the floodlights on the stands (milestone 2): a cool night level everywhere, a WARM POOL by every light bank (the spill of the banks above and of the
     lamps under the decks: brighter where a bank is, darker between them), the upper rows nearer the banks, the floor's warm bounce on the first rows. Baked
     per vertex (the slope) or per person (the cards, the near people): no per-pixel lights. ---- */
  const towerF=[]; for(let k=0;k<nTow;k++) towerF.push((((k+0.5)/nTow+0.037)%1+1)%1);
  const lightK=lo?1.12:1.0;
  function poolAt(rf,len){ const sg=Math.max(18,0.36*len/nTow); let s=0; for(const f of towerF){ let d=Math.abs(rf-f); d=Math.min(d,1-d)*len; s+=Math.exp(-(d*d)/(sg*sg)); } return Math.min(1.25,s); }
  /* -> [how much of the cool level, how much of the warm pools] (their colours: r3d-crowd.js COOL, WARM) */
  function lightAt(band,t,rf,len){ const p=poolAt(rf,len), w=0.92+0.08*Math.sin(rf*Math.PI*2*7+0.7)+0.05*Math.sin(rf*Math.PI*2*17); let base,pw;
    if(band===0){ base=0.95+0.22*(1-t); pw=0.5; } else if(band===1){ base=0.86; pw=0.62; } else { base=0.66+0.12*t; pw=0.5+0.7*t; }
    /* (number 30 E: the far stands were flat: the back rows of a tier sit in the shade of the tier above, the light lies in pools under the banks and is dim between them, and every block of seats between two aisles is a little brighter or darker than its neighbour: the same numbers feed the near people and the far picture, so no seam shows) */
    const ov=band===0?1:band===1?1-0.40*sstepJ(0.50,1.0,t):1-0.28*sstepJ(0.82,1.0,t), sec=Math.floor(rf*SEATS.aisles+0.5), hh=Math.sin(sec*12.9898+band*78.233)*43758.5453, hs=hh-Math.floor(hh), blk=0.80+0.36*hs, pl=0.72+0.28*Math.min(1,p);
    const k=lightK*w*ov*blk; return [k*base*pl,k*pw*p*(0.8+0.4*hs)]; }
  function sstepJ(a,b,x){ const q=clamp((x-a)/(b-a),0,1); return q*q*(3-2*q); }
  /* ---- the crowd (r3d-crowd.js): the lower tier one upright card a seat (ULTRA: the second tier too), every slope the rows of people as one picture; still with Reduce effects or reduced motion ---- */
  const still=stillWorld(), bands=[{pr:PR.low1,sub:lo?3:6,k:1.5,cards:nCards>0},{pr:PR.low2,sub:lo?3:6,k:nCards>1?1.5:1.12,cards:nCards>1}].concat(MID?[{pr:PR.up,sub:lo?4:8,k:nCards>2?1.5:1.05,cards:nCards>2}]:[]);   /* (k: measured, fix39/seam21.js: the far picture of a tier is as light as its near people, else the change shows) */
  ctx.fight=ctx.fight||{on:false,x:0,z:0};   /* number 11: where a fight is on (race3d.js sets it): the crowd nearest to it gets up */
  const CR=crowdState({fight:ctx.fight,gain:lo?0.50:0.72,gainC:lo?0.60:0.86,far:lo?80:96,flash:!still&&(fancy||q.twinkle!==false),still:still});
  const crowdObjs=[];
  /* ---- the open stretch (r3d-stadium-kinds.js): an open end of a horseshoe, the outfield of a ballpark, or everything but one grandstand of a speedway. rfFar = the end furthest from the way out ---- */
  let rfFar=0; if(EX){ let b=0; for(let i=0;i<segs;i++){ const p=ring.pts[i], d=(p.x-EX.gate.x)*(p.x-EX.gate.x)+(p.z-EX.gate.z)*(p.z-EX.gate.z); if(d>b){ b=d; rfFar=i/segs; } } rfFar=Math.round(rfFar*2)/2%1;   /* (an end: 0 or 0.5) */ if(kind.keep) rfFar=rfFar; }
  const WIN=(kind.cut||kind.keep)?windowOf(kind,rfFar):null, gone=!WIN?null:(rf=>{ const d=Math.abs((((rf-WIN.at)%1)+1.5)%1-0.5), inside=d<=WIN.w/2; return kind.keep?!inside:inside; });
  const cutBand=kind.keep?0:kind.cut&&kind.cut.from==="all"?0:kind.cut&&kind.cut.from==="up"?(MID?2:1):1;   /* the first tier that goes */
  const cutY=!WIN?0:cutBand===0?3.45:cutBand===1?PR.low1[3]+(CROSS?0.95:0.05):PR.low2[3]+0.5;
  const rfOf=(x,z)=>{ const a=Math.atan2(Math.sign(z-cz)*Math.pow(Math.abs((z-cz)/(D/2+1.5)),kind.e/2),Math.sign(x-cx)*Math.pow(Math.abs((x-cx)/(W/2+1.5)),kind.e/2)); let lo2=0, hi2=segs; const A=ring.pts; /* (the ring's points run round with the angle: find where) */
    const a0=A[0].a; let aa=a-a0; while(aa<0) aa+=Math.PI*2; while(aa>=Math.PI*2) aa-=Math.PI*2; while(hi2-lo2>1){ const m=(lo2+hi2)>>1; let am=A[m].a-a0; while(am<0) am+=Math.PI*2; if(am<=aa) lo2=m; else hi2=m; } return lo2/segs; };
  const bandAt=(x,z)=>{ const p=ring.pts[Math.round(rfOf(x,z)*segs)%segs], d=(x-p.x)*p.nx+(z-p.z)*p.nz; return d<PR.low1[2]+0.4?0:(MID&&d>PR.up[0]-0.2)?2:1; };
  const skipCut=gone?((x,z)=>gone(rfOf(x,z))&&bandAt(x,z)>=cutBand):null;
  { const cr=crowdRows({ring:ring,LV:LV,segs:segs,bands:bands,light:lightAt,U:CR}); if(EX) cr.geometry=open(cr.geometry); if(gone) cutRows(cr.geometry,gone,cutBand); seatTint(cr,kind,lin); root.add(cr); crowdObjs.push(cr); }
  if(nCards>0){ const sc=seatCards({year:look.year,ring:ring,LV:LV,segs:segs,bands:bands.slice(0,Math.min(3,nCards)).map((b,k)=>({pr:b.pr,band:k})),light:lightAt,U:CR,hi:q.rank>=2,skip:(EX||skipCut)?(x,z)=>(EX&&atMouth(x,z,4.7,3.05))||(skipCut&&skipCut(x,z)):null}); root.add(sc); crowdObjs.push(sc); }
  /* ---- the structure: dark concrete, rails, the concourse, the cantilever, the roof edge, the back, the wall's padded cap (vertex colours, unlit, fogged): one mesh ---- */
  const MS=Mesher(), flat=(rgb)=>(t,r,Uu,o)=>{ o.r=rgb[0]; o.g=rgb[1]; o.b=rgb[2]; };
  const conc=lin("#15161b"), concL=lin("#1f2026"), dark=lin("#0b0b11"), navy=lin("#141b38"), steel=lin("#2a2c36");
  /* the structure near the floor takes the warm spill of the banks too (milestone 2: the bowl was unlit by its own lights): brighter and warmer under a bank */
  const lit=(rgb,d)=>{ const Ld=LV(d).len; return (t,r,Uu,o)=>{ const p=poolAt(r,Ld), k=0.8+0.45*p; o.r=rgb[0]*k*(1+0.14*p); o.g=rgb[1]*k; o.b=rgb[2]*k*(1-0.14*p); }; };
  loft(MS,LV,segs,[0.92,3.2,0.92,3.27],1,lit(lin("#3a3d46"),1));   /* (the apron and the wall of the front row are cloths and concrete in the boards' strip below) */   /* (the front of the stands: a padded wall with a steel rail: the first row's knees are behind it) */
  if(CROSS){ loft(MS,LV,segs,PR.aisle,1,lit(concL,PR.aisle[0])); loft(MS,LV,segs,PR.rail,1,lit(conc,PR.rail[0])); }
  if(MID){ loft(MS,LV,segs,PR.conc,1,flat(concL)); loft(MS,LV,segs,PR.trim,1,flat(conc)); loft(MS,LV,segs,PR.under,1,flat(dark)); }
  loft(MS,LV,segs,PR.roof,1,flat(dark)); loft(MS,LV,segs,PR.back,1,flat(dark)); loft(MS,LV,segs,PR.cap,1,flat(steel));
  loft(MS,LV,segs,[-0.55,1.1,-0.55,1.16],1,lit(lin("#f0f1f3"),-0.55)); loft(MS,LV,segs,[-0.55,1.16,-0.55,1.4],1,lit(navy,-0.55)); loft(MS,LV,segs,[-0.55,1.4,-0.05,1.4],1,lit(lin("#202a52"),-0.3));   /* the wall's cap */
  /* tall banners hanging from the roof edge, facing the floor (the props texture; the plain structure samples its white corner) */
  for(let k=0;k<nBan;k++){ const p=ring.pts[Math.floor((k+0.5)/nBan*segs)%segs], dd=PR.roof[2], qx=p.x+p.nx*dd, qz=p.z+p.nz*dd, tx=-p.nz, tz=p.nx, hw=1.6, y1=PR.cap[3]+1.1, y0=y1-6, r=propsUV(PROPS.ban[k%4]), rb=((k+0.5)/nBan)%1;
    const v0=MS.vert(qx-tx*hw,y0,qz-tz*hw,r[0],r[1],1,1,1,rb), v1=MS.vert(qx+tx*hw,y0,qz+tz*hw,r[2],r[1],1,1,1,rb), v2=MS.vert(qx-tx*hw,y1,qz-tz*hw,r[0],r[3],1,1,1,rb), v3=MS.vert(qx+tx*hw,y1,qz+tz*hw,r[2],r[3],1,1,1,rb); MS.quad(v0,v1,v2,v3); }
  /* people leaning on the rail of the front wall (package 11): in about 40 % of its length, singly and in twos and threes, dull clothes, forearms on the rail: a few triangles each */
  if(!lo||true){ const L1=LV(1.2), wu=propsUV(PROPS.white), uu=(wu[0]+wu[2])/2, vv=(wu[1]+wu[3])/2, Rp=rngf(2718), TON=["#23262d","#2c2a2e","#30343c","#3a3028","#272f3a","#40444c","#2a3b34","#4a2f2f","#33363a"].map(lin), SK=["#6b4a3a","#8a6a55","#4f372c","#a07a62"].map(lin);
    const step=lo?1.15:0.8, nPeople=Math.floor(L1.len/step); let run=0;
    for(let k=0;k<nPeople;k++){ if(run<=0){ if(Rp()<0.40*0.55) run=1+((Rp()*3)|0); else continue; } run--;
      const u=(k+0.5+(Rp()-0.5)*0.3)*step, j=Math.min(segs-1,Math.max(0,L1.U.findIndex(v=>v>=u)-1)); if(j<0) continue; const uf=(u-L1.U[j])/Math.max(1e-6,L1.U[j+1]-L1.U[j]), px=L1.X[j]+(L1.X[j+1]-L1.X[j])*uf, pz=L1.Z[j]+(L1.Z[j+1]-L1.Z[j])*uf, pt=ring.pts[j];
      if(gone&&gone(j/segs)) continue; if(atMouth(px,pz,6,4.2)) continue; if(pt.nx!==pt.nx) continue;
      const nx=pt.nx, nz=pt.nz, tx=-nz, tz=nx, c=TON[(Rp()*TON.length)|0], sk=SK[(Rp()*SK.length)|0], hw=0.2+Rp()*0.07, hh=3.78+Rp()*0.22, lean=0.1+Rp()*0.22, b=2.7, rb=j/segs;
      const V=(dx,dy,dd,col)=>MS.vert(px+tx*dx-nx*dd,dy,pz+tz*dx-nz*dd,uu,vv,col[0],col[1],col[2],rb);
      const t0=V(-hw,b,-0.15,c), t1=V(hw,b,-0.15,c), t2=V(-hw*0.9,hh-0.28,lean,c), t3=V(hw*0.9,hh-0.28,lean,c); MS.quad(t0,t1,t2,t3);   /* the back and shoulders, leaning toward the floor */
      const m0=V(-hw*0.8,hh-0.30,lean+0.02,c), m1=V(hw*0.8,hh-0.30,lean+0.02,c), m2=V(-hw*0.5,hh-0.16,lean+0.05,sk), m3=V(hw*0.5,hh-0.16,lean+0.05,sk); MS.quad(m0,m1,m2,m3);   /* the neck */
      const cc=V(0,hh,lean+0.06,sk), ring6=[]; const hr=0.115+Rp()*0.02; for(let a2=0;a2<6;a2++){ const an=a2/6*Math.PI*2; ring6.push(MS.vert(px+tx*Math.cos(an)*hr-nx*(lean+0.06+Math.sin(an)*hr*0.8),hh+Math.sin(an)*hr*1.15+0.04,pz+tz*Math.cos(an)*hr-nz*(lean+0.06+Math.sin(an)*hr*0.8),uu,vv,sk[0]*0.55,sk[1]*0.55,sk[2]*0.55,rb)); }
      for(let a2=0;a2<6;a2++) MS.quad(cc,ring6[a2],ring6[(a2+1)%6],ring6[(a2+1)%6]);
      for(const sd of [-1,1]){ const e0=V(sd*hw*1.0-0.05,hh-0.42,lean-0.02,c), e1=V(sd*hw*1.0+0.05,hh-0.42,lean-0.02,c), e2=V(sd*hw*0.75-0.05,3.3,lean+0.5,sk), e3=V(sd*hw*0.75+0.05,3.3,lean+0.5,sk); MS.quad(e0,e1,e2,e3); } }
  }
  { const nT=MS.tris(); if(EX){ let rf=0, bd=1e9; for(let i=0;i<segs;i++){ const p=ring.pts[i], d=(p.x-EX.gate.x)*(p.x-EX.gate.x)+(p.z-EX.gate.z)*(p.z-EX.gate.z); if(d<bd){ bd=d; rf=i/segs; } } tunnelParts(MS,EX,{pool:poolAt(rf,LV(0).len),dirt:fc}); const dk=darkMesh(EX); root.add(dk); ctx.exitDark=dk; }
    const sm=new THREE.MeshBasicMaterial({map:propsTex(),vertexColors:true,side:THREE.DoubleSide}); sm.userData.keepMaps=true; { const sg=open(MS.geo(),nT); if(gone) cutGeo(sg,gone,cutY); root.add(new THREE.Mesh(sg,sm)); } }
  /* ---- the LED ribbons (the lower on the concourse, the upper on the rim), the suites' windows, the ad boards round the floor (1.1 m, 0.55 m inside the footprint) ---- */
  const rt=ribbonTex(lo), MR=Mesher();
  const OLDY=!place(look.year).wall, RK=OLDY?0.30:1.5;   /* (the old seasons: no LED ribbons, a dim fascia; few lit suites) */
  (MID?[PR.rib1,PR.rim]:[PR.rim]).forEach(pr=>{ const rep16=(pr[3]-pr[1])*16, nr=Math.max(1,Math.round(LV(pr[0]).len/rep16)); loft(MR,LV,segs,pr,1,(t,r,Uu,o)=>{ o.u=Uu/(LV(pr[0]).len/nr); o.v=t; o.r=RK; o.g=RK; o.b=RK; }); });
  { const rg=MR.geo(); if(gone) cutGeo(rg,gone,cutY); root.add(new THREE.Mesh(rg,softMap(new THREE.MeshBasicMaterial({map:rt,vertexColors:true,side:THREE.DoubleSide})))); }
  const st=suitesTex2(lo), MW=Mesher(), sk=[]; { const Rs=rngf(77); for(let i=0;i<=segs;i++) sk.push(0.8+Rs()*0.4); }   /* (the suites: dark glass, one window in three lit, each with its own strength; r3d-stadium-art.js) */ st.wrapT=THREE.ClampToEdgeWrapping;
  if(MID){ loft(MW,LV,segs,PR.suite,1,(t,r,Uu,o)=>{ o.u=Uu/30; o.v=t; { const k=sk[Math.round(r*segs)%segs]; const kk=OLDY?0.35*k:k; o.r=kk; o.g=kk; o.b=kk; } });
    const wg=MW.geo(); if(gone) cutGeo(wg,gone,cutY); root.add(new THREE.Mesh(wg,softMap(new THREE.MeshBasicMaterial({map:st,vertexColors:true,side:THREE.DoubleSide})))); }
  /* the ad boards round the floor: warm light under every bank (milestone 2: the wall was one flat level) */
  const bt=wallTex(lo,look.year), MB=Mesher(), wallL=LV(-0.55).len, WV=WALLV, wv=(r,t)=>r[0]+(r[1]-r[0])*(0.004+0.992*t);
  loft(MB,LV,segs,[-0.55,0.0,-0.55,1.1],1,(t,r,Uu,o)=>{ const p=poolAt(r,wallL), k=1.3*(0.78+0.1*t); o.u=Uu/23.5; o.v=wv(WV.boards,t); o.r=k*(0.86+0.5*p); o.g=k*(0.88+0.4*p); o.b=k*(0.95+0.26*p); });
  /* the second row: dark cloths up the slope of the apron (1.4 to 2.5 m), then concrete with its tube rail (2.5 to 3.2 m) and a black opening every 23.5 m */
  loft(MB,LV,segs,PR.apron,1,(t,r,Uu,o)=>{ const p=poolAt(r,wallL), k=1.15*(0.9+0.12*t); o.u=Uu/23.5; o.v=wv(WV.cloth,t); o.r=k*(0.9+0.4*p); o.g=k*(0.9+0.3*p); o.b=k*(0.95+0.2*p); });
  loft(MB,LV,segs,[0.92,2.4,0.92,3.2],1,(t,r,Uu,o)=>{ const p=poolAt(r,wallL), k=1.1; o.u=Uu/23.5; o.v=wv(WV.conc,t*0.99); o.r=k*(0.9+0.45*p); o.g=k*(0.9+0.35*p); o.b=k*(0.95+0.2*p); });
  /* hero signs (milestone 2): big upright panels of the boards' art (6 x 2.25 m on two legs) on the floor's edge wherever the track leaves room, lit like the wall */
  let netOn=false; const heroLegs=[], signs=[], heroN=lo?0:(q.heroSigns!=null?q.heroSigns:22);
  for(let k=0;k<heroN;k++){ const f=(k+0.5)/heroN, p=ring.pts[Math.floor(f*segs)%segs], dd=-2.4, qx=p.x+p.nx*dd, qz=p.z+p.nz*dd, tx=-p.nz, tz=p.nx, hw=3.0;
    if(EX&&EX.near(qx,qz)<hw+3.4) continue;   /* (nothing stands in the way out) */
    if(!clear(C,qx,qz,3.4)||!clear(C,qx-tx*hw,qz-tz*hw,2.6)||!clear(C,qx+tx*hw,qz+tz*hw,2.6)) continue;
    signs.push({x:qx,z:qz,hw:hw,tx:tx,tz:tz,h:2.7});   /* (published as world.ctx.signs: a camera spot must not stand right behind one) */
    const pk=(k*3)%8, u0=pk/8, u1=(pk+1)/8, y0=0.45, y1=2.7, pl=poolAt(f,wallL), kr=1.25*(0.86+0.5*pl), kg=1.25*(0.88+0.4*pl), kb=1.25*(0.95+0.26*pl);
    const v0=MB.vert(qx-tx*hw,y0,qz-tz*hw,u0,0,kr,kg,kb), v1=MB.vert(qx+tx*hw,y0,qz+tz*hw,u1,0,kr,kg,kb), v2=MB.vert(qx-tx*hw,y1,qz-tz*hw,u0,1,kr,kg,kb), v3=MB.vert(qx+tx*hw,y1,qz+tz*hw,u1,1,kr,kg,kb); MB.quad(v0,v1,v2,v3);
    for(const sd of [-0.8,0.8]) heroLegs.push(xf(paint(new THREE.BoxGeometry(0.12,y0+0.05,0.12),lin("#14151b")),qx+tx*hw*sd+p.nx*0.08,(y0+0.05)/2,qz+tz*hw*sd+p.nz*0.08));
    heroLegs.push(xf(paint(new THREE.BoxGeometry(0.1,y1-y0+0.1,0.1),lin("#14151b")),qx+tx*hw+p.nx*0.06,(y0+y1)/2,qz+tz*hw+p.nz*0.06), xf(paint(new THREE.BoxGeometry(0.1,y1-y0+0.1,0.1),lin("#14151b")),qx-tx*hw+p.nx*0.06,(y0+y1)/2,qz-tz*hw+p.nz*0.06));
    { const bg=lin("#686a74"), bk=paint(new THREE.PlaneGeometry(hw*2+0.08,y1-y0+0.08),[bg[0]*kr,bg[1]*kg,bg[2]*kb]);   /* a grey back lit like the wall (a near-black back read as a black slab from the stands) */ bk.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(tx,0,tz),new THREE.Vector3(0,1,0),new THREE.Vector3(p.nx,0,p.nz)).setPosition(qx+p.nx*0.035,(y0+y1)/2,qz+p.nz*0.035)); heroLegs.push(bk); } }   /* a plain dark back: seen from the stands the art read mirrored (the first try) */
  root.add(new THREE.Mesh(open(MB.geo()),softMap(new THREE.MeshBasicMaterial({map:bt,vertexColors:true,side:THREE.DoubleSide}))));
  /* the catch net over the wall (milestone 2): posts every 2.6 m, a top cable and a fine dark net (alpha-tested: it fades away with distance instead of shimmering) */
  if(!lo){ const nc=canvas(64,64), nx2=nc.getContext("2d"); nx2.clearRect(0,0,64,64); nx2.strokeStyle="rgba(70,72,80,1)"; nx2.lineWidth=1.6; nx2.beginPath(); for(let i=-64;i<=64;i+=16){ nx2.moveTo(i,0); nx2.lineTo(i+64,64); nx2.moveTo(i+64,0); nx2.lineTo(i,64); } nx2.stroke();
    const nt=tex(nc,true), MN=Mesher(), netL=LV(-0.45).len; loft(MN,LV,segs,[-0.45,1.4,-0.45,3.3],1,(t,r,Uu,o)=>{ o.u=Uu/1.6; o.v=t*1.2; o.r=o.g=o.b=1; });
    const nm=new THREE.MeshBasicMaterial({map:nt,vertexColors:true,side:THREE.DoubleSide,alphaTest:0.5,transparent:false}); root.add(new THREE.Mesh(open(MN.geo()),nm));
    const npost=Math.round(netL/2.6); for(let k=0;k<npost;k++){ const p=ring.pts[Math.floor(k/npost*segs)%segs]; if(atMouth(p.x,p.z,3,2.8)) continue; heroLegs.push(xf(paint(new THREE.CylinderGeometry(0.035,0.04,2.0,5),lin("#202128")),p.x-p.nx*0.47,2.35,p.z-p.nz*0.47)); }
    netOn=true; }
  /* ---- the lights: LED strips, light towers on the rim (a mast, a bank of floodlights facing the floor, a catwalk), the bulbs as emissive discs (brighter than white), a ring of
     floodlight banks under the roof lip: ONE mesh, never fogged. Every bulb has a glow, every bank a halo (the glow sprites below). Milestone 2: the strips are at least
     0.25-0.5 m tall (they were 12-17 cm: a sub-pixel thread that broke into dashes far away) and dimmer per area; the rim's string of 64 tiny bulbs (a sparkling dashed line)
     became a ring of real floodlight banks under the roof lip, visible from the high cameras. ---- */
  const MA=Mesher(), gs=lo?0.38:1, glowStrip=(pr,rgb)=>loft(MA,LV,segs,pr,1,flat([rgb[0]*gs,rgb[1]*gs,rgb[2]*gs]));   /* (number 30 C: on the Fire TV's tier the rails' lights are lamps far away, not white lines drawn with a ruler) */
  if(netOn) loft(MA,LV,segs,[-0.47,3.28,-0.47,3.36],1,flat(lin("#30323a")));   /* the net's top cable */
  glowStrip([0.25,1.62,0.5,1.95],[1.1,0.17,0.12]); if(CROSS) glowStrip([PR.rail[0]-0.05,PR.rail[1]+0.45,PR.rail[0]-0.05,PR.rail[3]],[0.17,0.19,0.26]); if(MID) glowStrip([PR.conc[0],PR.conc[1],PR.conc[0],PR.conc[1]+0.6],[0.2,0.22,0.3]);   /* (the edges of the tiers: cool dark steel, no beige lines) */ glowStrip([PR.roof[2],PR.roof[1]+0.45,PR.roof[2],PR.roof[3]],[0.9,0.83,0.66]); glowStrip([PR.cap[0]+0.05,PR.cap[1],PR.cap[0]+0.05,PR.cap[3]],[1.2,0.2,0.14]);
  const parts=[], bulbs=[], glows=[], banks=[], dummy=new THREE.Object3D(), tgt=new THREE.Vector3(cx,2,cz), bcols=lo?4:6, brows=lo?3:4, sp=lo?2.6:2.2;
  const steelC=lin("#1a1c24"), plate=lin("#0c0d12");
  parts.push.apply(parts,heroLegs);   /* the hero signs' legs and frames, the net's posts */
  const addBulb=(M,s,rim,a)=>{ const p=new THREE.Vector3().setFromMatrixPosition(M); bulbs.push({M:M.clone(),rim:!!rim}); glows.push({x:p.x,y:p.y,z:p.z,s:s*0.56,r:1.0,g:0.93,b:0.78,k:0,a:a!=null?a:(rim?0.5:0.8)}); };   /* (polish: each bulb a distinct small disc, as the cover's light banks: the bank's halo and the bloom do the glow) */
  /* the air round a bank (package 11): a wide soft glow (#dfe9ff, 35 % in the middle) 8 to 12 times the bank's width, a six-pointed star 5 times, and a shaft of haze 30 m long from the bank toward the floor (6 to 10 %) */
  const airGlow=(c,bw,hw,star,cone)=>{ glows.push({x:c.x,y:c.y,z:c.z,s:bw*hw,r:1,g:1,b:1,k:2,a:1.9,p:0.3}); if(star) glows.push({x:c.x,y:c.y,z:c.z,s:bw*5,r:1.0,g:0.97,b:0.9,k:1,a:star,p:0.5});
    if(cone){ const d=new THREE.Vector3(tgt.x-c.x,-c.y,tgt.z-c.z).normalize(); glows.push({x:c.x,y:c.y,z:c.z,s:cone[0],r:1,g:1,b:1,k:3,a:cone[1],p:0.2,dx:d.x,dy:d.y,dz:d.z,w:0.34}); } };
  const towers=kind.lamps==="ring"&&dome?0:nTow;   /* (under a closed roof the lamps hang from the roof: r3d-stadium-roof.js says where) */
  for(let k=0;k<towers;k++){
    const idx=Math.floor(((k+0.5)/nTow+0.037)*segs)%segs, p=ring.pts[idx], baseD=PR.rim[0]+1.8, hM=dome?3+(k%3)*1.2:13+(k%3)*2.5; if(gone&&gone(idx/segs)) continue;
    const bx=p.x+p.nx*baseD, bz=p.z+p.nz*baseD, by=PR.cap[3], top=by+hM;
    dummy.position.set(bx-p.nx*1.6,top,bz-p.nz*1.6); dummy.lookAt(tgt.x,tgt.y,tgt.z); dummy.updateMatrix(); const Mb=dummy.matrix.clone();
    const bw=(bcols-1)*sp+2.2, bh=(brows-1)*sp+2.2;
    const box=xf(paint(new THREE.BoxGeometry(bw,bh,0.7),plate),0,0,0); box.applyMatrix4(Mb); parts.push(box);
    const frm=xf(paint(new THREE.BoxGeometry(bw+0.5,bh+0.5,0.5),steelC),0,0,-0.2); frm.applyMatrix4(Mb); parts.push(frm);
    for(const s of [-1,1]){ const m=xf(paint(new THREE.CylinderGeometry(0.34,0.5,hM+0.6,6),steelC),bx+s*p.nz*2.4,by+(hM+0.6)/2-0.3,bz-s*p.nx*2.4); parts.push(m); }
    const cat=xf(paint(new THREE.BoxGeometry(bw+1.5,0.35,2.2),steelC),0,-bh/2-0.6,-0.9); cat.applyMatrix4(Mb); parts.push(cat);
    for(let j=0;j<brows;j++) for(let i=0;i<bcols;i++){ const lm=new THREE.Matrix4().makeTranslation((i-(bcols-1)/2)*sp,(j-(brows-1)/2)*sp,0.37); addBulb(Mb.clone().multiply(lm),lo?3.4:2.9,false); }
    const c0=new THREE.Vector3(0,0,1.0).applyMatrix4(Mb);
    glows.push({x:c0.x,y:c0.y,z:c0.z,s:bw*2.4,r:1.0,g:0.85,b:0.6,k:0,a:0.26}); airGlow(c0,bw,lo?8:11,0.28,[31,0.11]);   /* (polish: a soft halo and a small flare, no longer a 29 m four-point star) */
    banks.push({c:c0.clone(),w:bw});
  }
  /* the roof ring: banks of 4 x 2 floodlights (3 x 2 on FIRE TV) hung under the roof lip between the towers, aimed at the floor */
  const roofC=[];
  const nRoof=(dome||kind.roof==='hole')?0:(q.roofBanks!=null?q.roofBanks:(lo?8:det>=1?18:12)), rcols=lo?3:4, rrows=2, rsp=1.45, rimL=LV(PR.roof[0]).len;
  for(let k=0;k<nRoof;k++){
    const f=(k+0.25)/nRoof; if(gone&&gone(f)) continue; let near=false; for(const tf of towerF){ let d=Math.abs(f-tf); d=Math.min(d,1-d)*rimL; if(d<16) near=true; } if(near) continue;
    const p=ring.pts[Math.floor(f*segs)%segs], dd=PR.roof[2]+1.2;   /* under the roof lip (d 61-64), in front of the rim wall (d 64): at d 64.4 the rim hid them */
    dummy.position.set(p.x+p.nx*dd,PR.roof[1]-1.3,p.z+p.nz*dd); dummy.lookAt(cx,0,cz); dummy.updateMatrix(); const Mb=dummy.matrix.clone();
    const bw=(rcols-1)*rsp+1.6, bh=(rrows-1)*rsp+1.6;
    const box=xf(paint(new THREE.BoxGeometry(bw,bh,0.5),plate),0,0,0); box.applyMatrix4(Mb); parts.push(box);
    const frm=xf(paint(new THREE.BoxGeometry(bw+0.3,0.25,1.2),steelC),0,bh/2+0.1,-0.3); frm.applyMatrix4(Mb); parts.push(frm);
    for(let j=0;j<rrows;j++) for(let i=0;i<rcols;i++){ const lm=new THREE.Matrix4().makeTranslation((i-(rcols-1)/2)*rsp,(j-(rrows-1)/2)*rsp,0.27); addBulb(Mb.clone().multiply(lm),lo?2.8:2.3,true,lo?0.85:0.72); }
    const c0=new THREE.Vector3(0,0,0.8).applyMatrix4(Mb);
    glows.push({x:c0.x,y:c0.y,z:c0.z,s:bw*2.3,r:1.0,g:0.86,b:0.62,k:0,a:0.24}); airGlow(c0,bw,lo?7:9,k%2?0.22:0,k%3===0?[26,0.06]:null); roofC.push([c0.x,c0.y,c0.z]);
  }
  /* ---- the roof of a closed building (r3d-stadium-roof.js) and the floodlight banks that hang from it ---- */
  let roofInfo=null;
  if(kind.roof!=="open"){
    roofInfo=buildRoof(THREE,kind,{ring:ring,LV:LV,segs:segs,cx:cx,cz:cz,rimD:PR.roof[2],rimY:PR.roof[3],lo:lo,lin:lin,pool:poolAt,util:{canvas:canvas,tex:tex},nLamps:lo?10:16});
    if(roofInfo){ root.add(roofInfo.mesh);
      if(kind.lamps==="ring"||kind.roof==="hole"||kind.roof==="canopy") for(const Lp of roofInfo.lamps){ if(gone&&gone(Lp.rf)) continue;
        dummy.position.set(Lp.x,Lp.y,Lp.z); dummy.lookAt(cx,0,cz); dummy.updateMatrix(); const Mb=dummy.matrix.clone(), bw=(rcols-1)*rsp+1.6, bh=(rrows-1)*rsp+1.6;
        const box=xf(paint(new THREE.BoxGeometry(bw,bh,0.5),plate),0,0,0); box.applyMatrix4(Mb); parts.push(box);
        const frm=xf(paint(new THREE.BoxGeometry(bw+0.3,0.25,1.2),steelC),0,bh/2+0.1,-0.3); frm.applyMatrix4(Mb); parts.push(frm);
        for(let j=0;j<rrows;j++) for(let i=0;i<rcols;i++){ const lm=new THREE.Matrix4().makeTranslation((i-(rcols-1)/2)*rsp,(j-(rrows-1)/2)*rsp,0.27); addBulb(Mb.clone().multiply(lm),lo?2.8:2.3,true,lo?0.85:0.72); }
        const c0=new THREE.Vector3(0,0,0.8).applyMatrix4(Mb); glows.push({x:c0.x,y:c0.y,z:c0.z,s:bw*2.6,r:1.0,g:0.86,b:0.62,k:0,a:0.26}); airGlow(c0,bw,lo?8:11,0.26,[31,0.10]); roofC.push([c0.x,c0.y,c0.z]); banks.push({c:c0.clone(),w:bw}); } }
  }
  ctx.lightBanks=banks.map(b=>[b.c.x,b.c.y,b.c.z]).concat(roofC);   /* (milestone 2 polish, director note N6: where the light banks are, for the broadcast camera's establishing frame) */
  const discs=bulbs.map(b=>{ const g=new THREE.CircleGeometry(b.rim?0.52:0.8,lo?6:12); g.applyMatrix4(b.M); return paint(g,[4.2,4.0,3.5]); });
  const lamps=merge([(gone?cutGeo(open(MA.geo()),gone,cutY):open(MA.geo()))].concat(parts,discs));   /* (number 30 C: drawn with the video boards below: one draw call for both; the boards' texture has a white strip for whatever is plain) */
  { const nA=lo?5:8, PU=bands[bands.length-1].pr; for(let k=0;k<nA;k++){ const f=((k+0.5)/nA+0.11)%1, p=ring.pts[Math.floor(f*segs)%segs]; if(gone&&gone(f)) continue; const dd=PU[0]+(PU[2]-PU[0])*0.1, yy=PU[1]+(PU[3]-PU[1])*0.1+9;   /* the upper half of the bowl a little lighter and bluer: air (#2a3240) */
      glows.push({x:p.x+p.nx*dd,y:yy,z:p.z+p.nz*dd,s:lo?78:92,r:0.07,g:0.09,b:0.13,k:2,a:1,p:0.1}); } }
  const sheet=glowSheet(), gm=glowSprites(sheet,glows,U); root.add(gm); ctx.glowMesh=gm;
  /* ---- the roof of a dome ---- */
  /* (the old black dome is gone: every closed building has its own roof above) */
  /* ---- LIGHT SHAFTS (milestone 2; the tiers with q.post.shafts, and only while the ladder keeps q.live.post.shafts): a beam of light through the haze from every tower
     bank toward the floor, STATIC like real floodlights (the old cones swept like searchlights and faded out right at the bank, so a broadcast frame never showed them).
     Brightest near the bank, fading along its length, soft edges (brighter where the view crosses the beam's core), a slow drift of dust in it; it ends in the air
     well above the floor (no hard line where a cone would cut the dirt). Additive, no depth write, never fogged, ONE draw call. (The colour is NOT premultiplied:
     three.js' additive blending multiplies by the alpha itself, src * a + dst; the old cones wrote col * a and so added col * a * a, about 0.5% of white: invisible.) ---- */
  /* (the shafts are sprites of the glow mesh now: one draw call fewer) */
  const shafts=null;
  /* ---- the big video boards: the east and west ends and the far side, original graphics, plain text; the screens and their steel frames are ONE mesh on one texture (the canvas's last rows are white for the steel) ---- */
  const BH=272, V0=1-256/BH, bc=canvas(512,BH), bx=bc.getContext("2d"); bx.fillStyle="#ffffff"; bx.fillRect(0,256,512,BH-256);
  const bt2=tex(bc,false), board={lap:0,len:0,num:null,T:null,sec:-1,dirty:true};
  const BDK={small:[11,5.2,[1.9,1.38,0.62]],mid:[18,8,[1.75,1.7,1.55]],big:[26,11.2,[1.7,1.7,1.7]],hung:[22,10,[1.7,1.7,1.7]],halo:[26,11.2,[1.7,1.7,1.7]]}[kind.board]||[26,11.2,[1.7,1.7,1.7]], bw2=BDK[0], bh2=BDK[1], BT=BDK[2], tb=bands[bands.length-1].pr, MBd=Mesher(), parts2=[], solid=g=>{ const uv=g.attributes.uv; for(let i=0;i<uv.count;i++) uv.setXY(i,0.5,0.015); return g; };
  (place(look.year).wall?[0,Math.floor(segs/2),Math.floor(segs*0.75)]:[]).forEach((i,bi)=>{ const p=ring.pts[i]; let dd=tb[0]+(tb[2]-tb[0])*0.36, yc=tb[1]+(tb[3]-tb[1])*0.36+bh2/2+2.6, bwS=bw2;
    if(gone&&gone(i/segs)){ if(kind.keep) return; dd=PR.low1[2]+4; yc=PR.low1[3]+bh2/2+3.5; bwS=bw2*1.15; }   /* (a ballpark's scoreboard stands over the outfield seats) */
    const qx=p.x+p.nx*dd, qz=p.z+p.nz*dd, tx=-p.nz, tz=p.nx;
    const a=[qx-tx*bwS/2,yc-bh2/2,qz-tz*bwS/2], b=[qx+tx*bwS/2,yc-bh2/2,qz+tz*bwS/2], c=[qx-tx*bwS/2,yc+bh2/2,qz-tz*bwS/2], d2=[qx+tx*bwS/2,yc+bh2/2,qz+tz*bwS/2];
    const v0=MBd.vert(a[0],a[1],a[2],0,V0,BT[0],BT[1],BT[2]), v1=MBd.vert(b[0],b[1],b[2],1,V0,BT[0],BT[1],BT[2]), v2=MBd.vert(c[0],c[1],c[2],0,1,BT[0],BT[1],BT[2]), v3=MBd.vert(d2[0],d2[1],d2[2],1,1,BT[0],BT[1],BT[2]); MBd.quad(v0,v1,v2,v3);
    const fr=xf(solid(paint(new THREE.BoxGeometry(bwS+1.4,bh2+1.4,0.9),steel)),0,0,0); const Mf=new THREE.Matrix4().makeBasis(new THREE.Vector3(tx,0,tz),new THREE.Vector3(0,1,0),new THREE.Vector3(-p.nx,0,-p.nz)); Mf.setPosition(qx+p.nx*0.65,yc,qz+p.nz*0.65); fr.applyMatrix4(Mf); parts2.push(fr);
    for(const s2 of [-1,1]){ const post=xf(solid(paint(new THREE.BoxGeometry(0.8,8,0.8),steel)),qx+tx*s2*(bwS/2-1.2)+p.nx*0.6,yc-bh2/2-3.2,qz+tz*s2*(bwS/2-1.2)+p.nz*0.6); parts2.push(post); }
  });
  root.add(new THREE.Mesh(merge([MBd.geo(),solid(lamps)].concat(parts2)),new THREE.MeshBasicMaterial({map:bt2,vertexColors:true,side:THREE.DoubleSide,fog:false})));
  if(WIN&&kind.view==="window"){ const MG=Mesher(), gT=glassTex(THREE,{canvas:canvas}), gy1=PR.roof[3]+(roofInfo?3:0); loft(MG,LV,segs,[PR.rim[0]-1.0,0.0,PR.rim[0]-1.0,gy1],1,(t,r,Uu,o)=>{ o.u=Uu/16; o.v=t*gy1/16; o.r=o.g=o.b=1; });
    const gg=cutGeo(MG.geo(),rf=>!gone(rf),-1e9); const gm=new THREE.Mesh(gg,new THREE.MeshBasicMaterial({map:gT,transparent:true,depthWrite:false,side:THREE.DoubleSide,fog:false})); gm.renderOrder=-4; gm.frustumCulled=false; root.add(gm); }   /* (the glass wall of the open end) */
  if(WIN&&!kind.keep) viewParts(THREE,root,{kind:kind,win:WIN,ring:ring,cx:cx,cz:cz,segs:segs,util:{canvas:canvas},lo:lo,floorX:W/2,floorZ:D/2});   /* (what stands behind the open side: r3d-stadium-view.js) */
  const redraw=()=>{ drawBoard(bx,512,256,board); bt2.needsUpdate=true; board.dirty=false; };
  ctx.screen=function(lap,len,num){ board.lap=lap|0; board.len=len|0; if(num!=null) board.num=num; if(!lap) board.T=null; board.dirty=true; redraw(); };
  ctx.screen(0,0,null);
  /* the night sky and the haze of a big night */
  if(lo){ ctx.sky(0x030407,0x090c14,0x1b1e28); ctx.fog(0x59616f,12,850); CR.uFogK.value=0.85; }   /* (number 30 C: the night over a lit stadium is black, not navy; the air inside is full of light and dust: what is far is paler and softer. On the Fire TV's tier the fog is the only haze there is) */
  else { ctx.sky(0x04060e,0x101838,0x26253f); ctx.fog(0x141a2e,140,600); }
  /* per frame: the clock of the shaders, the ribbon's scroll, the board's clock */
  function frame(dt,tw,cam,T,lap,len,num,RST,Li,done){
    CR.frame(dt,tw,T,lap,len,RST,Li,done); U.uTime.value=tw%3600; rt.offset.x=(tw*0.011)%1;
    if(ctx.exitDark){ const p=cam&&cam.position, dx=p?p.x-EX.gate.x:0, dz=p?p.z-EX.gate.z:0; ctx.exitDark.visible=!!done&&dx*dx+dz*dz<4900; }   /* (only when somebody can ride in, after the flag; from further off nobody sees into the tunnel) */
    { const lp=q.live&&q.live.post; U.uCone.value=(!lp||lp.shafts!==false)?1:0; }
    if(len!=null){ let ch=false; if(len!==board.len){ board.len=len|0; ch=true; } if(lap!=null&&lap!==board.lap){ board.lap=lap|0; ch=true; } if(num!=null&&num!==board.num){ board.num=num; ch=true; }
      if(T!=null&&lap>0){ const s=Math.floor(T); if(s!==board.sec){ board.sec=s; board.T=T; ch=true; } } else if(board.T!=null&&!(lap>0)){ board.T=null; ch=true; }
      if(ch) redraw(); }
  }
  culture(THREE,root,{look:look,ring:ring,cx:cx,cz:cz,segs:segs,lo:lo,crowd:crowdObjs,PR:PR});   /* (number 29) */
  return {cx:cx,cz:cz,frame:frame,board:board,bowlY:bowlY,signs:signs};
}
