/* MOTOCROSS WAR 3D — THE WORLD AROUND THE TRACK (owner: stadium): the stands and the crowd, the suites, the padded wall, the light rigs and
   their glow, the big screen, the sky, the start gate, the finish line and its flag stand, the flaggers and flag textures, the speedway infield
   (the outdoor nationals: r3d-outdoor.js). Built once per layout from course.js (ES module, three.js r160
   vendored at ui/vendor). Original art only: every texture is drawn in code, every model is plain geometry; no logos, no sponsor marks,
   no copied maps, no text but lap numbers on the big screen.
   buildWorld(C, look, q) -> {root, ctx, track, fin, info, matTrack, dirt, frame}. q = quality {lo: reduce effects}. The track surface itself
   is r3d-track.js (buildWorld calls trackMaterial() and addTrack() there). Draw calls are kept low: the stands, the crowd, the lights'
   glow (one instanced mesh), the trees (two), the gate pads (one), the flaggers.
   Moved out of the old one-file r3d-world.js byte for byte (the file split: no visual change). */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;
import {lin,mixc,clamp,sstep,fbm,pfbm,canvas,tex,rngf,merge,paint,xf,clear,getAniso} from "./r3d-util.js";
import {SOIL,dirtMaps,padMaps,trackMaterial,addTrack,addTrackSteps} from "./r3d-track.js";   /* ([live] addTrackSteps: buildWorldSteps) */
import {stadium as stadiumBowl,glowSprites} from "./r3d-stadium-bowl.js";
import {glowSheet,BRAND,PROPS,propsUV,propsTex} from "./r3d-stadium-art.js";
import {dress,outdoorSteps} from "./r3d-outdoor.js";
const MXG=(typeof window!=="undefined"?window:globalThis).MXWar;
const CO=()=>MXG.Course;

/* ---------------- textures drawn in code ---------------- */
function grassTex(lo){
  /* a lawn that tiles: soft clumps, blades, a little dry straw; the green itself is in the vertex colours */
  const W=lo?256:512, c=canvas(W,W), x=c.getContext("2d"), id=x.createImageData(W,W), d=id.data, R=rngf(99);
  /* polish: calmer (the fine noise was a fuzzy carpet up close), a soft clump scale and a little dry straw */
  for(let j=0;j<W;j++) for(let i=0;i<W;i++){ const u=i/W, v=j/W, n=pfbm(u*6,v*6,6,4), m=pfbm(u*48,v*48,48,2), p=(j*W+i)*4, s=pfbm(u*12+5,v*12,12,2), c2=pfbm(u*20+3,v*20+7,20,2);
    const lv=clamp(0.84+(n-0.5)*0.3+(c2-0.5)*0.16+(m-0.5)*0.16+(R()-0.5)*0.05,0.5,1.06), dry=clamp((s-0.58)*2.2,0,0.6);
    d[p]=clamp(lv*(232+dry*30),0,255); d[p+1]=clamp(lv*252,0,255); d[p+2]=clamp(lv*(200-dry*40),0,255); d[p+3]=255; }
  x.putImageData(id,0,0);
  return tex(c,true);
}
/* the crowd: people at real size (a seat 0.55 m, a row 0.85 m up the slope), round heads and shoulders in soft shading, empty seats,
   aisles every 16 seats, the row risers in shadow; at night darker, with the odd phone light. Polish: the old crowd packed four people
   into a metre with hard rectangles, a shimmering mosaic up close. */
const CROWD={cols:64,rows:16,seat:0.55,row:0.85};
function crowdTex(lo,night){
  const cols=CROWD.cols, rows=CROWD.rows, cw=lo?8:16, rh=lo?14:28, W=cols*cw, H=rows*rh, c=canvas(W,H), x=c.getContext("2d"), R=rngf(77);
  x.fillStyle=night?"#16141c":"#3a3b44"; x.fillRect(0,0,W,H);
  const shirts=night?["#9a958e","#8a2a34","#2e4384","#a08a4a","#34343c","#3f6e40","#a2602e","#62626e","#b0b0b6","#54382a","#38507a","#6a3e6c","#2c2c34","#7a7a80"]:
    ["#ece8e0","#c8102e","#1f4fc4","#f2cf1d","#2a2a2a","#57b947","#ff7a1a","#8a8a96","#f4f4f6","#6b3f2a","#3a5ba0","#d6d0c6","#9a1c28"];
  const skin=["#e0b48c","#8d5a3b","#c58c63","#5a3a26","#ecc8a2","#a8714c"], hair=["#2a1e16","#4a3020","#141216","#7a5a36","#b89a6a"];
  const seatC=night?"#23233a":"#2f3a5a";
  for(let r=0;r<rows;r++){
    const y0=r*rh;
    x.fillStyle=night?"#0c0b10":"#262630"; x.fillRect(0,y0+rh*0.86,W,rh*0.14);   /* the riser in shadow */
    for(let k=0;k<cols;k++){
      const px=k*cw;
      if(k%16===0){ x.fillStyle=night?"#2a2832":"#6a6a72"; x.fillRect(px,y0,cw,rh); x.fillStyle=night?"#38363f":"#7c7c84"; x.fillRect(px,y0+rh*0.8,cw,rh*0.06); continue; }   /* an aisle */
      if(R()<0.12){ x.fillStyle=seatC; x.fillRect(px+cw*0.12,y0+rh*0.42,cw*0.76,rh*0.4); continue; }   /* an empty seat */
      const sh=shirts[Math.floor(R()*shirts.length)], up=R()<0.07, lean=(R()-0.5)*cw*0.12;
      /* shoulders and body: a rounded block, lighter on top */
      const g=x.createLinearGradient(0,y0+rh*0.36,0,y0+rh*0.86); g.addColorStop(0,sh); g.addColorStop(1,night?"#0e0d12":"#20202a");
      x.fillStyle=g; x.beginPath(); x.ellipse(px+cw*0.5+lean,y0+rh*0.62,cw*0.42,rh*0.27,0,0,7); x.fill();
      if(up){ x.fillStyle=sh; x.fillRect(px+cw*0.1+lean,y0+rh*0.06,cw*0.14,rh*0.4); x.fillRect(px+cw*0.76+lean,y0+rh*0.06,cw*0.14,rh*0.4); }
      /* the head: skin, hair or a cap */
      x.fillStyle=skin[Math.floor(R()*skin.length)]; x.beginPath(); x.ellipse(px+cw*0.5+lean,y0+rh*0.3,cw*0.21,rh*0.13,0,0,7); x.fill();
      x.fillStyle=R()<0.3?shirts[Math.floor(R()*shirts.length)]:hair[Math.floor(R()*hair.length)]; x.beginPath(); x.ellipse(px+cw*0.5+lean,y0+rh*0.24,cw*0.22,rh*0.08,0,Math.PI,0); x.fill();
    }
  }
  if(night) for(let i=0;i<(lo?16:50);i++){ x.fillStyle="rgba(255,250,232,"+(0.7+R()*0.3)+")"; x.beginPath(); x.arc(R()*W,R()*H,lo?0.8:1.3,0,7); x.fill(); }
  const t=tex(c,true); t.anisotropy=getAniso(); return t;
}
function glowTex(){
  const c=canvas(64,64), x=c.getContext("2d"), g=x.createRadialGradient(32,32,0,32,32,32);
  g.addColorStop(0,"rgba(255,255,255,1)"); g.addColorStop(0.18,"rgba(255,246,220,.85)"); g.addColorStop(0.5,"rgba(255,230,180,.18)"); g.addColorStop(1,"rgba(255,230,180,0)");
  x.fillStyle=g; x.fillRect(0,0,64,64); const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; return t;
}
function checkerTex(){
  const c=canvas(64,16), x=c.getContext("2d"); for(let i=0;i<16;i++) for(let j=0;j<4;j++){ x.fillStyle=(i+j)%2?"#111114":"#f4f1e8"; x.fillRect(i*4,j*4,4,4); }
  const t=tex(c,true); t.magFilter=THREE.NearestFilter; return t;
}

/* (the starting pad's dirt maps are cached by r3d-track.js padMaps) */
/* ---------------- steel and banners: plain parts with baked face shading on one props texture (the start gate and the finish arch are each ONE draw call) ---------------- */
const _SL=new THREE.Vector3(0.3,0.8,0.5).normalize();
function steelPart(g,rgb,k){ g=g.index?g.toNonIndexed():g; const m=g.attributes.position.count, N=g.attributes.normal, c=new Float32Array(m*3), uv=new Float32Array(m*2);
  for(let i=0;i<m;i++){ const sh=(0.5+0.5*Math.max(0,N.getX(i)*_SL.x+N.getY(i)*_SL.y+N.getZ(i)*_SL.z))*(k||1); c[i*3]=rgb[0]*sh; c[i*3+1]=rgb[1]*sh; c[i*3+2]=rgb[2]*sh; uv[i*2]=0.01; uv[i*2+1]=0.03; }
  g.setAttribute("color",new THREE.BufferAttribute(c,3)); g.setAttribute("uv",new THREE.BufferAttribute(uv,2)); return g; }
/* a light: no shading, brighter than white (the frame's bloom picks it up) */
function lampPart(g,rgb){ g=steelPart(g,rgb,1); const c=g.attributes.color; for(let i=0;i<c.count;i++) c.setXYZ(i,rgb[0],rgb[1],rgb[2]); return g; }
function bannerQuad(w,h,rect,face){ const g=new THREE.PlaneGeometry(w,h), uv=g.attributes.uv, r=propsUV(rect), m=g.attributes.position.count, c=new Float32Array(m*3).fill(1);
  for(let i=0;i<m;i++) uv.setXY(i,r[0]+(r[2]-r[0])*uv.getX(i),r[1]+(r[3]-r[1])*uv.getY(i)); g.rotateY(face>0?Math.PI/2:-Math.PI/2); g.setAttribute("color",new THREE.BufferAttribute(c,3)); return g; }
function propsMesh(parts){ const t=propsTex(), m=new THREE.MeshBasicMaterial({map:t,vertexColors:true,side:THREE.DoubleSide}); m.userData.keepMaps=true; return new THREE.Mesh(merge(parts),m); }   /* the props texture is shared: never freed with a gate or a world */
/* a truss: two chords, struts and zig-zag braces, along z from -len/2 to len/2 */
function trussParts(len,y,x,steel,lamp,nLamps){ const P=[], cs=0.5, st=1.2;
  P.push(xf(steelPart(new THREE.BoxGeometry(0.16,0.16,len),steel),x,y+cs/2,0), xf(steelPart(new THREE.BoxGeometry(0.16,0.16,len),steel),x,y-cs/2,0));
  const nn=Math.max(2,Math.round(len/st)); for(let i=0;i<=nn;i++){ const z=-len/2+len*i/nn; P.push(xf(steelPart(new THREE.BoxGeometry(0.08,cs,0.08),steel),x,y,z)); if(i<nn){ const zc=z+len/nn/2, L=Math.hypot(cs,len/nn), a=Math.atan2(len/nn,cs); P.push(xf(steelPart(new THREE.BoxGeometry(0.06,L,0.06),steel,0.9),x,y,zc,a*(i%2?1:-1)+0,0,0)); } }
  for(let i=0;i<nLamps;i++){ const z=-len/2+len*(i+0.5)/nLamps; P.push(xf(lampPart(new THREE.BoxGeometry(0.28,0.2,0.28),lamp),x+0.12,y-cs/2-0.18,z)); }
  return P; }

/* ---------------- the starting gate: a long beam, one pad per rider slot, the concrete pad behind it ---------------- */
function gateBuild(C,look,n){
  const Co=CO(), grp=new THREE.Group(), o={}; let steelMesh=null;
  let f; if(C.S&&C.S.n) f=Co.startFrame(C,C.gateAt||2,o); else f=Co.frame(C,C.join+(C.gateAt||0),o);
  /* brief 91: one pad per rider of the front row, the riders' own pitch (course.js gateRows: the same rule as race3d.js gridBuild) */
  const GR=Co.gateRows(n,f.hw||8), th=f.th, slots=GR.per, pad=GR.P, gw=slots*pad;
  const beamG=new THREE.BoxGeometry(0.16,0.16,gw+0.6); const beam=new THREE.Mesh(beamG,new THREE.MeshLambertMaterial({color:0x4a4d55})); beam.position.set(0,0.12,0); grp.add(beam);
  const padG=new THREE.BoxGeometry(0.05,0.55,pad*0.86); padG.translate(0,0.275,0);
  const pads=new THREE.InstancedMesh(padG,new THREE.MeshLambertMaterial({color:0xb9bcc4}),slots);
  pads.frustumCulled=false;
  /* the concrete pad behind the gate */
  /* the packed starting pad behind the gate: hard dirt with the floor's grain (polish: it was a flat brown slab from above) */
  const sk=look.soil||"stadium-dirt", pm=padMaps(sk);   /* drawn once per soil (the gate is rebuilt every race) */
  const Sp=look.trk?[look.trk[1],look.trk[0],look.trk[2]]:SOIL[look.soil]||SOIL["stadium-dirt"], pc=mixc(lin(Sp[0]),lin(Sp[2]),look.trk?0.35:0.75);
  const pg=new THREE.PlaneGeometry(4.2,gw+1.0), PU=pg.attributes.uv; for(let i=0;i<PU.count;i++) PU.setXY(i,PU.getX(i)*4.2/6,PU.getY(i)*(gw+1)/6);
  const conc=new THREE.Mesh(pg,new THREE.MeshLambertMaterial({map:pm.map,normalMap:pm.normal,normalScale:new THREE.Vector2(0.6,0.6),color:new THREE.Color().setRGB(pc[0],pc[1],pc[2])}));
  conc.material.userData.keepMaps=true;   /* shared: never freed with the gate */
  conc.rotation.x=-Math.PI/2; conc.position.set(-2.2,0.025,0); conc.receiveShadow=true; grp.add(conc);
  grp.add(pads);
  /* the gate's steel: two end posts, a truss over the whole gate with a MOTOCROSS WAR START banner hung under it (both faces), lamps along it; one draw call */
  { const steel=lin("#2c2f3a"), lamp=[4.2,3.9,3.3], span=gw+2.2, parts=[];
    for(const sd of [-1,1]) parts.push(xf(steelPart(new THREE.BoxGeometry(0.34,7.2,0.34),steel),-0.35,3.6,sd*(span/2)), xf(steelPart(new THREE.BoxGeometry(0.9,0.12,0.9),steel,0.8),-0.35,0.06,sd*(span/2)));
    parts.push.apply(parts,trussParts(span,6.9,-0.35,steel,lamp,Math.max(6,Math.round(span/1.6))));
    const bw=span-0.6, bq1=bannerQuad(bw,1.8,PROPS.gate,1), bq2=bannerQuad(bw,1.8,PROPS.gate,-1); xf(bq1,-0.2,5.5,0); xf(bq2,-0.5,5.5,0); parts.push(bq1,bq2);
    steelMesh=propsMesh(parts); grp.add(steelMesh); }
  grp.position.set(f.x,(f.y||0)+0.01,f.z); grp.rotation.y=-th;
  const state={grp:grp,pads:pads,slots:slots,pad:pad,gw:gw,th:th,x:f.x,z:f.z,y:f.y||0,drop:0,dropT:-1,steel:steelMesh};
  state.slotLat=function(k){ return -gw/2+pad*(k+0.5); };   /* lateral (right +) of slot k */
  state.set=function(a){ /* a = 0 (up) .. 1 (down, flat on the dirt toward the riders' front) */
    const M=new THREE.Matrix4(), Q=new THREE.Quaternion(), E=new THREE.Euler(), V=new THREE.Vector3(), S=new THREE.Vector3(1,1,1);
    for(let k=0;k<slots;k++){ E.set(0,0,-a*Math.PI*0.47); Q.setFromEuler(E); V.set(0.05,0,-gw/2+pad*(k+0.5)); M.compose(V,Q,S); pads.setMatrixAt(k,M); }
    pads.instanceMatrix.needsUpdate=true;
  };
  state.set(0);
  return state;
}

/* ---------------- the finish line: a checkered stripe across the track, the flagger's stand ---------------- */
function finishBuild(C,look){
  const Co=CO(), o={}, f=Co.frame(C,0,o), grp=new THREE.Group();
  const stripe=new THREE.Mesh(new THREE.PlaneGeometry(1.1,f.hw*2+0.4),new THREE.MeshBasicMaterial({map:checkerTex(),transparent:false}));
  stripe.material.map.repeat.set(1,Math.max(2,Math.round(f.hw*2/1.1))*0.5);
  stripe.rotation.x=-Math.PI/2; stripe.position.set(0,Co.ground(C,0,0)-(f.y||0)+0.04,0); grp.add(stripe);
  /* the stand: on the inside (finSide) just past the line */
  const side=C.finSide||-1, lat=side*(f.hw+1.6);
  const stand=new THREE.Group(), st=lin("#3a3d46"), pl=lin("#d9d9de"), parts=[];
  [[-0.6,-0.6],[0.6,-0.6],[-0.6,0.6],[0.6,0.6]].forEach(c=>parts.push(xf(paint(new THREE.BoxGeometry(0.09,2.4,0.09),st),c[0],1.2,c[1])));
  parts.push(xf(paint(new THREE.BoxGeometry(1.5,0.1,1.5),pl),0,2.42,0));
  [[0,0.72,1.5,0.05],[0,-0.72,1.5,0.05]].forEach(r=>parts.push(xf(paint(new THREE.BoxGeometry(r[2],r[3],r[3]),st),r[0],3.4,r[1])));
  parts.push(xf(paint(new THREE.BoxGeometry(0.05,0.05,1.5),st),-0.72,3.4,0));
  [[-0.72,0.72],[-0.72,-0.72],[0.72,0.72],[0.72,-0.72]].forEach(c=>parts.push(xf(paint(new THREE.BoxGeometry(0.05,1.0,0.05),st),c[0],2.95,c[1])));
  [0.5,1.1,1.7].forEach(y=>parts.push(xf(paint(new THREE.BoxGeometry(0.05,0.05,1.2),st),-0.62,y,0)));   /* the ladder rungs */
  stand.add(new THREE.Mesh(merge(parts),new THREE.MeshLambertMaterial({vertexColors:true})));
  stand.position.set(0.9,0,lat); grp.add(stand);
  /* the finish arch: two legs either side of the lane (clear of the flag stand and of the next lane's blocks), a truss with the checkered FINISH banner (both faces) and lamps; one draw call */
  { const steel=lin("#2c2f3a"), lamp=[4.2,3.9,3.3], zi=-side*(f.hw+2.3), zo=side*(f.hw+3.5), z0=Math.min(zi,zo), z1=Math.max(zi,zo), span=z1-z0, zc=(z0+z1)/2, parts=[];
    for(const zz of [zi,zo]) parts.push(xf(steelPart(new THREE.BoxGeometry(0.36,7.6,0.36),steel),0,3.8,zz), xf(steelPart(new THREE.BoxGeometry(1.0,0.12,1.0),steel,0.8),0,0.06,zz));
    const nPre=parts.length; parts.push.apply(parts,trussParts(span+0.4,7.3,0,steel,lamp,Math.max(5,Math.round(span/1.6)))); parts.forEach((p,i)=>{ if(i>=nPre) p.translate(0,0,zc); });
    const bq1=bannerQuad(span-0.2,1.15,PROPS.finish,1), bq2=bannerQuad(span-0.2,1.15,PROPS.finish,-1); xf(bq1,0.12,6.3,zc); xf(bq2,-0.12,6.3,zc); parts.push(bq1,bq2);
    grp.add(propsMesh(parts)); }
  grp.position.set(f.x,f.y||0,f.z); grp.rotation.y=-f.th;
  return {grp:grp,flagAt:new THREE.Vector3(f.x+Math.cos(f.th)*0.9-Math.sin(f.th)*lat,(f.y||0)+2.47,f.z+Math.sin(f.th)*0.9+Math.cos(f.th)*lat),th:f.th,side:side,lat:lat};
}

/* ---------------- a flagger (a person on a stand or beside the track) waving a flag ----------------
   Milestone 2: a real figure instead of boxes (about 1.4k triangles, smooth low-poly limbs: shoes, shins, thighs, hips, a tapered torso, shoulders, a neck, a head with a cap
   and its brim; the free arm hangs bent with a gloved hand; the starter in a white shirt and dark trousers, a marshal in a hi-vis orange vest with two reflective bands),
   and the flag is CLOTH: a 14 x 8 grid that a wave travels along from the pole to the free edge, flutters at the edge, gathers toward the pole as it swings and sags when it
   rests, with its normals recomputed every frame so the folds catch the floodlights (it used to be a flat square that glowed its own colour). API unchanged:
   {grp, arm, flag, wave(t, amp), setTex(tex)}; front = +z, the flag arm at the right shoulder. */
export function flaggerBuild(flagTex,o){
  o=o||{}; const mar=!!o.marshal, grp=new THREE.Group(), lo=!!o.lo, cs=lo?6:10, ss=lo?8:12, sh=lo?6:9;   /* o.lo (FIRE TV, Reduce effects): coarser limbs, about half the triangles */
  const shirt=lin(mar?"#2a2c34":"#ecebe6"), pants=lin(mar?"#1c1e25":"#23252c"), shoe=lin("#131316"), skin=lin(mar?"#b07a52":"#c58c63"), cap=lin(mar?"#ff6a12":"#1d2a4a"), glove=lin(mar?"#2a2a30":"#e8e6e0");
  const vest=lin("#ff6a12"), refl=[0.92,0.94,0.96], hair=lin("#2a1e16");
  const cyl=(r0,r1,h,c,x,y,z,rx,rz,sz)=>{ const g=paint(new THREE.CylinderGeometry(r0,r1,h,cs,1,false),c); if(sz) g.scale(1,1,sz); return xf(g,x,y,z,rx||0,0,rz||0); };
  const sph=(r,c,x,y,z,sx,sy,sz)=>{ const g=paint(new THREE.SphereGeometry(r,ss,sh),c); g.scale(sx||1,sy||1,sz||1); return xf(g,x,y,z); };
  const parts=[];
  for(const s of [-1,1]){
    parts.push(xf(paint(new THREE.BoxGeometry(0.11,0.075,0.27),shoe),s*0.1,0.038,0.04));                                   /* the shoes */
    parts.push(cyl(0.056,0.046,0.46,pants,s*0.1,0.31,0,0,s*0.03));                                                          /* the shins */
    parts.push(cyl(0.078,0.06,0.44,pants,s*0.1,0.74,0,0,s*0.03));                                                           /* the thighs */
  }
  parts.push(cyl(0.165,0.15,0.22,pants,0,0.98,0,0,0,0.7));                                                                    /* the hips */
  parts.push(cyl(0.192,0.152,0.52,shirt,0,1.3,0,0,0,0.64));                                                                   /* the torso */
  parts.push(sph(0.088,shirt,-0.19,1.5,0,1,0.85,0.9), sph(0.088,mar?vest:shirt,0.19,1.5,0,1,0.85,0.9));                       /* the shoulders */
  parts.push(cyl(0.05,0.056,0.12,skin,0,1.61,0));                                                                             /* the neck */
  parts.push(sph(0.104,skin,0,1.735,0.005,0.92,1.08,1.0));                                                                    /* the head */
  { const h=paint(new THREE.SphereGeometry(0.111,ss,lo?4:6,0,Math.PI*2,0,Math.PI*0.5),cap); h.scale(1,0.9,1.04); parts.push(xf(h,0,1.755,0)); }   /* the cap */
  { const b=paint(new THREE.CylinderGeometry(0.075,0.078,0.014,ss),cap); b.scale(1,1,1.25); parts.push(xf(b,0,1.758,0.105)); }             /* its brim */
  parts.push(sph(0.06,hair,0,1.70,-0.07,1.4,0.9,0.6));                                                                        /* the hair at the back */
  /* the free (left) arm: hanging a little out and bent forward, a glove */
  parts.push(cyl(0.05,0.044,0.3,mar?vest:shirt,-0.22,1.34,0.0,0,-0.1));
  parts.push(cyl(0.044,0.037,0.27,skin,-0.24,1.07,0.06,-0.35,-0.06));
  parts.push(sph(0.046,glove,-0.25,0.92,0.11,0.9,1.1,0.8));
  if(mar){ parts.push(cyl(0.2,0.166,0.42,vest,0,1.32,0,0,0,0.7));                                                             /* the hi-vis vest */
    parts.push(cyl(0.203,0.19,0.036,refl,0,1.23,0,0,0,0.71), cyl(0.2,0.196,0.036,refl,0,1.4,0,0,0,0.71)); }                 /* its reflective bands */
  else parts.push(cyl(0.194,0.154,0.06,lin("#1d2a4a"),0,1.08,0,0,0,0.65));                                                 /* the starter's belt */
  const man=new THREE.Mesh(merge(parts),new THREE.MeshLambertMaterial({vertexColors:true})); grp.add(man);
  /* the flag arm: a pivot at the right shoulder, the arm raised (upper arm, forearm, glove), the pole in the hand, the cloth on the pole */
  const arm=new THREE.Group(); arm.position.set(0.2,1.49,0);
  const ap=[cyl(0.05,0.045,0.3,mar?vest:shirt,0,0.15,0), cyl(0.045,0.038,0.27,mar?vest:shirt,0,0.43,0), sph(0.047,glove,0,0.6,0.01,0.9,1.1,0.85)];
  const armM=new THREE.Mesh(merge(ap),new THREE.MeshLambertMaterial({vertexColors:true})); arm.add(armM);
  const fw=mar?1.25:0.9, fh=mar?0.86:0.6, pl=mar?1.5:1.1;
  const pole=new THREE.Mesh(new THREE.CylinderGeometry(0.014,0.016,pl,6),new THREE.MeshLambertMaterial({color:0xd8d8dc})); pole.position.set(0,0.52+pl/2,0.0); arm.add(pole);
  const NX=lo?9:14, NY=lo?5:8, fg=new THREE.PlaneGeometry(fw,fh,NX,NY); fg.translate(fw/2,0,0);
  /* a little of the cloth's own colour so it reads in the shade; the folds are lit by the floodlights */
  const flag=new THREE.Mesh(fg,new THREE.MeshLambertMaterial({map:flagTex,side:THREE.DoubleSide,emissive:0xffffff,emissiveMap:flagTex,emissiveIntensity:mar?0.2:0.13}));
  flag.position.set(0.012,0.52+pl-fh/2-0.02,0); arm.add(flag);
  grp.add(arm);
  const P=fg.attributes.position, X0=Float32Array.from(P.array);
  return {grp,arm,flag,wave(t,amp){
      const a=Math.min(1,amp), sag=(1-a)*0.42*fh;
      for(let i=0;i<P.count;i++){ const x=X0[i*3], y=X0[i*3+1], u=x/fw, v=y/fh;
        const w=Math.sin(t*7.4-u*6.2+v*1.3)*0.11*u*a*fw+Math.sin(t*13.1-u*11.0+v*3.1)*0.032*u*u*a*fw+Math.sin(t*1.7+v*2.0)*0.02*u;
        P.array[i*3]=x-Math.abs(w)*0.4*u-sag*0.25*u*u;
        P.array[i*3+1]=y-sag*u*u+Math.sin(t*4.6-u*4.2)*0.03*u*a*fw;
        P.array[i*3+2]=w; }
      P.needsUpdate=true; fg.computeVertexNormals();
      if(mar){ arm.rotation.z=-0.15+Math.sin(t*5.2)*0.75*amp; arm.rotation.x=Math.sin(t*2.6)*0.22*amp; flag.rotation.y=Math.sin(t*5.2+0.9)*0.95*amp; }   /* a marshal waves it hard, side to side over the head, the cloth sweeping round the pole (it shows from every side) */
      else { arm.rotation.z=-0.35+Math.sin(t*6)*0.55*amp; arm.rotation.x=Math.sin(t*3)*0.1*amp; } },
    setTex(t){ flag.material.map=t; flag.material.emissiveMap=t; flag.material.needsUpdate=true; }};
}
export function flagTex(kind){
  /* the cloth: a plain colour with a hemmed edge and a little weave shading (the checkered flag keeps its squares) */
  const c=canvas(128,96), x=c.getContext("2d");
  if(kind==="checkered"){ for(let i=0;i<8;i++) for(let j=0;j<6;j++){ x.fillStyle=(i+j)%2?"#111114":"#f6f2e8"; x.fillRect(i*16,j*16,16,16); } }
  else { x.fillStyle=kind==="white"?"#fbfaf5":kind==="yellow"?"#f6d21c":kind==="green"?"#2fa84f":"#c8102e"; x.fillRect(0,0,128,96);
    x.fillStyle="rgba(0,0,0,0.10)"; for(let yy=0;yy<96;yy+=3) x.fillRect(0,yy,128,1); }
  x.fillStyle="rgba(0,0,0,0.16)"; x.fillRect(0,0,6,96); x.fillRect(0,0,128,3); x.fillRect(0,93,128,3); x.fillRect(125,0,3,96);   /* the hem and the pole sleeve */
  return tex(c,false);
}

/* (the stadium itself - floor, wall, the bowl and its crowd, the light towers, the video boards - is r3d-stadium-bowl.js) */

/* (outdoors - the land, the trees, the people, the fences, the horizon and the sky of every national - is r3d-outdoor.js: brief 112) */

/* ---------------- the speedway infield (Daytona-style): flat sandy infield, the banked oval, a grandstand, light towers, palms, a lake ---------------- */
function speedway(C,look,q,root,ctx){
  const [x0,x1,z0,z1]=C.layout.floor||[-150,90,-40,125], cx=(x0+x1)/2, cz=(z0+z1)/2;
  /* the infield: flat ground with sandy grass */
  const hf=(x,z)=>(fbm(x/80,z/80,2)-0.5)*0.3-0.32;   /* always under the track's shoulders (no grass poking through the dirt) */
  const flat={layout:{floor:[cx-700,cx+700,cz-420,cz+420]},L:C.L,N:C.N,x:C.x,z:C.z,hw:C.hw,y:C.y,S:C.S,feats:C.feats,ds:C.ds,k:C.k};
  const look2=Object.assign({},look,{around:"beach-speedway"});
  /* the oval: an ellipse-ish tri-oval ribbon of asphalt, banked in the turns */
  const ov=[], A=640, B=300, segs=q.lo?72:128;
  for(let i=0;i<=segs;i++){ const a=i/segs*Math.PI*2, ca=Math.cos(a), sa=Math.sin(a), e=3.2; const px=Math.sign(ca)*Math.pow(Math.abs(ca),2/e)*A, pz=Math.sign(sa)*Math.pow(Math.abs(sa),2/e)*B;
    ov.push([cx+px,cz+pz+40,Math.abs(ca)>0.75?1:0]); }
  const op=[], oc=[], oi=[];
  for(let i=0;i<=segs;i++){ const p=ov[i%segs], pn=ov[(i+1)%segs], dx=pn[0]-p[0], dz=pn[1]-p[1], L=Math.hypot(dx,dz)||1, nx=dz/L, nz=-dx/L;
    const bank=p[2]?9:1.2; const inn=[p[0]-nx*14,0.1,p[1]-nz*14], out=[p[0]+nx*14,bank,p[1]+nz*14], wall=[p[0]+nx*15,bank+1.4,p[1]+nz*15];
    op.push(inn[0],inn[1],inn[2],out[0],out[1],out[2],wall[0],wall[1],wall[2]); const g=lin("#3a3b40"), w=lin("#d9d9de"); oc.push(g[0],g[1],g[2],g[0]*1.1,g[1]*1.1,g[2]*1.1,w[0],w[1],w[2]); }
  for(let i=0;i<segs;i++){ const a=i*3; oi.push(a,a+3,a+1,a+1,a+3,a+4,a+1,a+4,a+2,a+2,a+4,a+5); }
  const og=new THREE.BufferGeometry(); og.setAttribute("position",new THREE.Float32BufferAttribute(op,3)); og.setAttribute("color",new THREE.Float32BufferAttribute(oc,3)); og.setIndex(oi); og.computeVertexNormals();
  root.add(new THREE.Mesh(og,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide})));
  /* the grandstand along the front stretch (south), with the crowd */
  const gsW=900, gs=new THREE.Mesh(new THREE.PlaneGeometry(gsW,60),new THREE.MeshLambertMaterial({map:(()=>{ const t=crowdTex(q.lo,true); t.repeat.set(gsW/(CROWD.cols*CROWD.seat),60/(CROWD.rows*CROWD.row)); return t; })(),side:THREE.DoubleSide}));
  gs.position.set(cx,22,cz+B+40+28); gs.rotation.x=-0.78; root.add(gs);
  const gsBack=new THREE.Mesh(new THREE.BoxGeometry(gsW,4,4),new THREE.MeshLambertMaterial({color:0x22222a})); gsBack.position.set(cx,44,cz+B+40+50); root.add(gsBack);
  /* the infield ground */
  const W=1500, D=900, cs=q.lo?40:24, nx=Math.ceil(W/cs), nz=Math.ceil(D/cs);
  const g=new THREE.PlaneGeometry(W,D,nx,nz); g.rotateX(-Math.PI/2); g.translate(cx,0,cz+40);
  const P=g.attributes.position, cl=new Float32Array(P.count*3), g1=lin("#6f7f45"), g2=lin("#a08f62");
  for(let i=0;i<P.count;i++){ const x=P.getX(i), z=P.getZ(i); P.setY(i,hf(x,z)-0.15); const n=fbm(x/50,z/50,3); const c=mixc(g1,g2,n*0.8); cl[i*3]=c[0]; cl[i*3+1]=c[1]; cl[i*3+2]=c[2]; }
  g.setAttribute("color",new THREE.BufferAttribute(cl,3)); g.computeVertexNormals();
  const gt=grassTex(q.lo); gt.repeat.set(W/12,D/12);
  { const ig=new THREE.Mesh(g,new THREE.MeshLambertMaterial({map:gt,vertexColors:true})); ig.receiveShadow=true; root.add(ig); }
  /* the lake (north of the track) */
  const lake=new THREE.Mesh(new THREE.CircleGeometry(160,40),new THREE.MeshLambertMaterial({color:0x0a1a2c,emissive:0x02060c}));
  lake.rotation.x=-Math.PI/2; lake.scale.set(1.6,1,1); lake.position.set(cx+60,0.02,cz-220); root.add(lake);
  /* palms and light towers round the track */
  const R=rngf(4242), palms=[], towers=[];
  for(let k=0;k<400&&palms.length<(q.lo?30:70);k++){ const x=cx+(R()-0.5)*520, z=cz+(R()-0.5)*360; if(!clear(C,x,z,12)) continue; palms.push([x,z,0.8+R()*0.6]); }
  const palm=merge([xf(paint(new THREE.CylinderGeometry(0.22,0.34,9,6),lin("#6b5238")),0,4.5,0)].concat([0,1,2,3,4,5,6].map(i=>{ const g2=paint(new THREE.ConeGeometry(0.7,4.2,4),lin("#3c6b2c")); g2.rotateZ(Math.PI/2.2); g2.translate(2.0,0,0); g2.rotateY(i/7*Math.PI*2); g2.translate(0,9,0); return g2; })));
  const pm=new THREE.InstancedMesh(palm,new THREE.MeshLambertMaterial({vertexColors:true}),palms.length), M=new THREE.Matrix4(), Q=new THREE.Quaternion(), V=new THREE.Vector3(), S=new THREE.Vector3();
  palms.forEach((p,i)=>{ Q.setFromAxisAngle(new THREE.Vector3(0,1,0),p[0]); V.set(p[0],0,p[1]); S.set(p[2],p[2],p[2]); M.compose(V,Q,S); pm.setMatrixAt(i,M); }); pm.instanceMatrix.needsUpdate=true; root.add(pm);
  const glows=[];
  for(let i=0;i<10;i++){ const a=i/10*Math.PI*2, x=cx+Math.cos(a)*150, z=cz+Math.sin(a)*95; if(!clear(C,x,z,8)) continue; towers.push([x,z]); glows.push([x,31,z,10]); }
  const tg=paint(new THREE.CylinderGeometry(0.35,0.5,30,6),lin("#3a3c44")); tg.translate(0,15,0);
  const tm=new THREE.InstancedMesh(tg,new THREE.MeshLambertMaterial({vertexColors:true}),Math.max(1,towers.length)); towers.forEach((t,i)=>{ M.makeTranslation(t[0],0,t[1]); tm.setMatrixAt(i,M); }); tm.instanceMatrix.needsUpdate=true; root.add(tm);
  /* stadium-style lights along the far grandstand roof */
  for(let i=0;i<14;i++) glows.push([cx-gsW/2+gsW*(i+0.5)/14,48,cz+B+40+52,9]);
  ctx.glow(glows,0xfff1d6);
  ctx.hf=hf;
  ctx.sky(0x0a1024,0x2b3a66,0x6a4a5a);
  ctx.fog(0x101626,220,1100);
  return {cx:cx,cz:cz};
}

/* ---------------- the whole world ---------------- */
/* [live] buildWorld in STEPS (a generator: each yield is a point where the live game may hand the page back to the browser: race3d.js V.prepareWorld builds a race's
   world over several tasks, none of them long; mxlive 2026-10-19). buildWorld() runs every step at once, exactly as before. */
export function buildWorld(C,look,q){ const it=buildWorldSteps(C,look,q); let r=it.next(); while(!r.done) r=it.next(); return r.value; }
export function* buildWorldSteps(C,look,q){
  const root=new THREE.Group(), ctx={}, OUT=C.kind!=="stadium"&&look.around!=="beach-speedway"&&C.kind!=="hybrid";
  if(OUT) dress(C,look);   /* the venue's look first: the dirt has its own colours there too */
  const tm=trackMaterial(look,q), matTrack=tm.mat; ctx.dirt=tm.dirt;
  ctx.glowTex=glowTex();
  /* the lights' glow (outdoor night lights, the speedway): instanced camera-facing soft lights, additive; list = [x, y, z, size] (r3d-stadium-bowl.js glowSprites: the same sprite shader as the stadium's towers) */
  ctx.glow=function(list,color){
    if(q.lo) list=list.filter((g,i)=>i%2===0);
    const c=new THREE.Color(color), L=list.map(g=>({x:g[0],y:g[1],z:g[2],s:g[3],r:c.r,g:c.g,b:c.b,k:0,a:1.15}));
    const m=glowSprites(glowSheet(),L,{uTime:{value:0}}); root.add(m); ctx.glowMesh=m;
  };
  ctx.sky=function(top,mid,hor,sun){
    const g=new THREE.SphereGeometry(2600,24,12), P=g.attributes.position, c=new Float32Array(P.count*3), t=lin("#"+top.toString(16).padStart(6,"0")), m=lin("#"+mid.toString(16).padStart(6,"0")), h=lin("#"+hor.toString(16).padStart(6,"0"));
    for(let i=0;i<P.count;i++){ const y=P.getY(i)/2600; const col=y>0.25?mixc(m,t,clamp((y-0.25)/0.6,0,1)):mixc(h,m,clamp(y/0.25+0.15,0,1)); c[i*3]=col[0]; c[i*3+1]=col[1]; c[i*3+2]=col[2]; }
    g.setAttribute("color",new THREE.BufferAttribute(c,3));
    const sky=new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide,fog:false,depthWrite:false})); sky.renderOrder=-10; root.add(sky); ctx.skyMesh=sky;
    if(sun){ const s=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:ctx.glowTex,transparent:true,depthWrite:false,fog:false,blending:THREE.AdditiveBlending,color:0xfff3d0}));
      s.scale.set(420,420,1); ctx.sunMesh=s; root.add(s); }
  };
  ctx.fog=function(col,near,far){ ctx.fogC=[col,near,far]; };
  yield "world:around";   /* [live] */
  let info;
  if(C.kind==="stadium"){ info=stadiumBowl(C,look,q,root,ctx); ctx.bowlY=info.bowlY; ctx.signs=info.signs; }   /* ctx.signs: the hero sign panels on the floor's edge, [{x, z, hw, tx, tz, h}] (centre, half width, the panel's direction, height);   ctx.bowlY(x, z) -> {y, d}: the height of the stands at a place (for cameras) */
  else if(!OUT) info=speedway(C,look,q,root,ctx);
  else info=yield* outdoorSteps(C,look,q,root,ctx);
  yield "world:track";   /* [live] */
  const dirt=yield* addTrackSteps(C,look,q,root,matTrack), track=dirt.track;   /* ([live] the steps of addTrack) */   /* the track surface (r3d-track.js) joins the scene where it always did */
  if(OUT) look.light=null;   /* (the shade map was for the dirt's colours only) */
  const fin=finishBuild(C,look); root.add(fin.grp);
  return {root,ctx,track,fin,info,matTrack,dirt,frame:(info&&info.frame)||null,after:(info&&info.after)||null};   /* frame(dt, tw, cam): optional per-frame work for the surroundings (race3d.js calls it if set) */
}

/* the helpers the old one-file module exported: still importable from here (they live in r3d-util.js now) */
export {gateBuild,glowTex};
export {setAniso,merge,paint,xf,clear,clearDist,lin,mixc,fbm,vnoise,canvas,tex,rngf} from "./r3d-util.js";
