/* MOTOCROSS WAR 3D — THE WORLD AROUND THE TRACK (owner: stadium): the stands and the crowd, the suites, the padded wall, the light rigs and
   their glow, the big screen, the sky, the start gate, the finish line and its flag stand, the flaggers and flag textures, the speedway infield
   (the outdoor nationals: r3d-outdoor.js). Built once per layout from course.js (ES module, three.js r160
   vendored at ui/vendor). Original art only: every texture is drawn in code, every model is plain geometry; no logos, no sponsor marks,
   no copied maps, no text but lap numbers on the big screen.
   buildWorld(C, look, q) -> {root, ctx, track, fin, info, matTrack, dirt, frame}. q = quality {lo: reduce effects}. The track surface itself
   is r3d-track.js (buildWorld calls trackMaterial() and addTrack() there). Draw calls are kept low: the stands, the crowd, the lights'
   glow (one instanced mesh), the trees (two), the gate pads (one), the flaggers.
   Moved out of the old one-file r3d-world.js byte for byte (the file split: no visual change). */
import {feathersUp} from "./r3d-era-looks.js";   /* (feather flags from 2000) */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;
import {lin,mixc,clamp,sstep,fbm,pfbm,canvas,tex,rngf,merge,paint,xf,clear,getAniso} from "./r3d-util.js";
import {SOIL,dirtMaps,padMaps,trackMaterial,addTrack,addTrackSteps} from "./r3d-track.js";   /* ([live] addTrackSteps: buildWorldSteps) */
import {stadium as stadiumBowl,glowSprites} from "./r3d-stadium-bowl.js";
import {glowSheet,BRAND,PROPS,propsUV,propsTex} from "./r3d-stadium-art.js";
import {dress,outdoorSteps} from "./r3d-outdoor.js";
import {WIND,GLSL_WIND,windFrame,createBlocks,placeBales,inTheWay} from "./r3d-props.js";
import {createCrew} from "./r3d-crew.js";
import {createSite} from "./r3d-site.js";
import {FOLD as FLAG_FOLD,DIM_UNLIT as FLAG_DIMU,TONE as FLAG_TONE} from "./r3d-flags.js";   /* round 12: the cloth of a flag (three soft folds) */
import {gateSteel} from "./r3d-gatesteel.js";
import {exitPlace,roadParts} from "./r3d-exitgate.js";   /* number 13: the way out after the flag */
import {speedwayStands} from "./r3d-stadium-speedway.js";   /* package 11: the speedway's grandstand */
import {stadiumPits} from "./r3d-paddock.js";   /* 2026-12-27: the teams' paddock on the speedway's infield (r3d-paddock.js) */
import {moodOf} from "./r3d-mood.js"; import {moodSky} from "./r3d-sky.js";   /* light and air team: the day of the round, the dusk sky over a stadium */
const MXG=(typeof window!=="undefined"?window:globalThis).MXWar;
const CO=()=>MXG.Course, PI=Math.PI;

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
  const c=canvas(256,64), x=c.getContext("2d"); for(let i=0;i<16;i++) for(let j=0;j<4;j++){ x.fillStyle=(i+j)%2?"#111114":"#f4f1e8"; x.fillRect(i*16,j*16,16,16); }
  const t=tex(c,true); t.anisotropy=Math.max(4,t.anisotropy); return t;   /* (crystal clear surfaces: 16 px a square, filtered: the line's squares kept straight edges without the stair steps that crawled) */
}

/* (the starting pad's dirt maps are cached by r3d-track.js padMaps) */
/* ---------------- steel and banners: plain parts with baked face shading on one props texture (the start gate and the finish arch are each ONE draw call) ---------------- */
const _SL=new THREE.Vector3(0.3,0.8,0.5).normalize();
function steelPart(g,rgb,k){ g=g.index?g.toNonIndexed():g; const m=g.attributes.position.count, N=g.attributes.normal, c=new Float32Array(m*3), uv=new Float32Array(m*2);
  for(let i=0;i<m;i++){ const sh=(0.5+0.5*Math.max(0,N.getX(i)*_SL.x+N.getY(i)*_SL.y+N.getZ(i)*_SL.z))*(k||1); c[i*3]=rgb[0]*sh; c[i*3+1]=rgb[1]*sh; c[i*3+2]=rgb[2]*sh; uv[i*2]=0.01; uv[i*2+1]=0.03; }
  g.setAttribute("color",new THREE.BufferAttribute(c,3)); g.setAttribute("uv",new THREE.BufferAttribute(uv,2)); return g; }
/* a light: no shading, brighter than white (the frame's bloom picks it up) */
function lampPart(g,rgb){ g=steelPart(g,rgb,1); const c=g.attributes.color; for(let i=0;i<c.count;i++) c.setXYZ(i,rgb[0],rgb[1],rgb[2]); return g; }
/* (brief 93: a banner is cloth: held along its top, its lower edge swings and ripples, more when the pack goes by; userData.cl = how freely each point hangs) */
function bannerQuad(w,h,rect,face){ const g=new THREE.PlaneGeometry(w,h,Math.max(6,Math.round(w/1.5)),2), Yb=g.attributes.position, cl=[]; for(let i=0;i<Yb.count;i++){ const f=0.5-Yb.getY(i)/h; cl.push(f*f); } g.userData.cl=cl; const uv=g.attributes.uv, r=propsUV(rect), m=g.attributes.position.count, c=new Float32Array(m*3).fill(1);
  for(let i=0;i<m;i++) uv.setXY(i,r[0]+(r[2]-r[0])*uv.getX(i),r[1]+(r[3]-r[1])*uv.getY(i)); g.rotateY(face>0?Math.PI/2:-Math.PI/2); g.setAttribute("color",new THREE.BufferAttribute(c,3)); return g; }
/* one mesh of steel and cloth. These parts are not lit (their shading is in the colours), so their normals carry the cloth: xz = the way a point swings x how freely, 0 = steel; y = 1 + the number of its feather flag, 0 = none
   (HIDF: the flags left out of this shot, one bit each: they would stand in front of the riders) */
const HIDF={value:0};
function propsMesh(parts){ const t=propsTex(), m=new THREE.MeshBasicMaterial({map:t,vertexColors:true,side:THREE.DoubleSide}); m.userData.keepMaps=true;
  parts=parts.map(g=>{ const n=g.attributes.position.count, c=g.userData.cl, d=g.userData.dir||[1,0], N=new Float32Array(n*3), fk=g.userData.fk||0; if(fk) for(let i=0;i<n;i++) N[i*3+1]=fk; if(c) for(let i=0;i<n;i++){ N[i*3]=d[0]*c[i]; N[i*3+2]=d[1]*c[i]; } g.setAttribute("normal",new THREE.BufferAttribute(N,3)); return g; });
  m.onBeforeCompile=sh=>{ Object.assign(sh.uniforms,WIND); sh.uniforms.uHid=HIDF; sh.fragmentShader=sh.fragmentShader.replace("#include <common>","#include <common>\nvarying float vFf;").replace("#include <color_fragment>","#include <color_fragment>\nif(vFf>0.5){ "+FLAG_TONE+" }");
    sh.vertexShader=sh.vertexShader.replace("#include <common>","#include <common>\nuniform float uHid; varying float vFf;\n"+GLSL_WIND+FLAG_FOLD).replace("#include <begin_vertex>",`#include <begin_vertex>
vFf=step(0.5,normal.y); { float w=length(normal.xz); if(w>0.001){ vec2 nn=normal.xz/w, wp=(modelMatrix*vec4(position,1.0)).xz; float a1=position.z*0.9+position.x*0.9, g=gustAt(wp), ph=uT*2.6+a1*1.15+position.y*0.9, p2=uT*(7.0+5.0*g)+a1*2.3-position.y*1.4;
  if(normal.y>0.5){ vec3 fo=mxFold(w/1.5,uT,normal.y*2.39+position.y*0.45,g); transformed.xz+=nn*(fo.x*0.78+0.05*w*sin(ph)); transformed.y+=fo.y*0.78; vColor.rgb*=fo.z; }   /* (round 12: a feather flag's cloth: r3d-flags.js) */
  else { transformed.xz+=nn*w*(0.19*sin(ph)+0.07*sin(p2)+g*(0.20+0.26*sin(p2*1.35))); vColor.rgb*=1.0+w*(0.16*cos(ph)+(0.10+0.22*g)*cos(p2)); } }
  if(normal.y>0.5&&mod(floor(uHid/exp2(floor(normal.y-0.5))+0.001),2.0)>0.5) transformed=vec3(0.0,-900.0,0.0); }`); }; m.customProgramCacheKey=()=>"mx-props-cloth";
  return new THREE.Mesh(merge(parts),m); }
/* tall feather flags on the floor beside the lanes (the four tall banners' art; the finish arch's mesh draws them): a bent pole, the cloth held along it. They stand where nobody rides and no lens is blocked for long */
function featherFlags(C,f,lat0,ground,signs,lo,yr){ const Co=CO(), o={}, out=[], put=[]; out.at=put; const F=C.layout&&C.layout.floor, steel=lin("#2c2f3a"), ct=Math.cos(f.th), st=Math.sin(f.th), want=lo?6:9; if(!ground||C.kind==="outdoor"||!feathersUp(yr)) return out;
  for(let q=0;q<want*3&&put.length<want;q++){ const s=C.L*((q+0.62)/(want*3)), fr=Co.frame(C,s,o); for(const sd of [1,-1]){ const lat=sd*(fr.hw+2.1), x=fr.x-Math.sin(fr.th)*lat, z=fr.z+Math.cos(fr.th)*lat; if(F&&(x<F[0]+1||x>F[1]-1||z<F[2]+1||z>F[3]-1)) continue; const g=ground(x,z); if(-g.in<1.7||C.exit&&C.exit.near(x,z)<4.5||put.some(p=>Math.hypot(p[0]-x,p[1]-z)<15)||Math.hypot(x-f.x,z-f.z)<9) continue; put.push([x,z,g.y,fr.th]); break; } }
  put.forEach((p,k)=>{ const H=3.5, W=0.78, nx=lo?6:8, ny=5, pg=steelPart(new THREE.CylinderGeometry(0.02,0.03,H,3,1,true),steel); xf(pg,0,H/2,0); const cg=new THREE.PlaneGeometry(W,H-0.5,nx,ny), P=cg.attributes.position, uv=cg.attributes.uv, r=propsUV(PROPS.ban[k%4]), cl=[], c=new Float32Array(P.count*3).fill(1.15*FLAG_DIMU);
    for(let i=0;i<P.count;i++){ const u=P.getX(i)/W+0.5, v=P.getY(i)/(H-0.5)+0.5, cut=u*Math.max(0,0.30-v)*1.6; P.setXYZ(i,u*W*(0.72+0.28*Math.sin(v*PI)),0.45+v*(H-0.5)+cut,0); uv.setXY(i,r[0]+(r[2]-r[0])*u,r[1]+(r[3]-r[1])*v); cl.push(u*1.5); } cg.setAttribute("color",new THREE.BufferAttribute(c,3));
    const a=p[3]+PI/2, dx=p[0]-f.x, dz=p[1]-f.z, lx=dx*ct+dz*st, lz=-dx*st+dz*ct, ry=-(a-f.th); xf(pg,lx,p[2]-(f.y||0),lz,0,ry,0); xf(cg,lx,p[2]-(f.y||0),lz,0,ry,0); cg.userData.cl=cl; cg.userData.dir=[Math.sin(ry),Math.cos(ry)]; pg.userData.fk=cg.userData.fk=k+1; out.push(pg,cg); if(signs) signs.push({x:p[0],z:p[1],hw:0.4,tx:Math.cos(a),tz:Math.sin(a),h:3.4}); }); return out; }   /* the props texture is shared: never freed with a gate or a world */
/* a truss: two chords, struts and zig-zag braces, along z from -len/2 to len/2 */
let LOQ=false;   /* (the TV's world: thin steel is flat strips, not boxes; buildWorldSteps sets it) */
const thin=(w,h,d)=>LOQ?new THREE.PlaneGeometry(d,h).rotateY(Math.PI/2):new THREE.BoxGeometry(w,h,d);
function trussParts(len,y,x,steel,lamp,nLamps){ const P=[], cs=0.5, st=1.2;
  P.push(xf(steelPart(new THREE.BoxGeometry(0.16,0.16,len),steel),x,y+cs/2,0), xf(steelPart(new THREE.BoxGeometry(0.16,0.16,len),steel),x,y-cs/2,0));
  const nn=Math.max(2,Math.round(len/st)); for(let i=0;i<=nn;i++){ const z=-len/2+len*i/nn; P.push(xf(steelPart(thin(0.08,cs,0.08),steel),x,y,z)); if(i<nn){ const zc=z+len/nn/2, L=Math.hypot(cs,len/nn), a=Math.atan2(len/nn,cs); P.push(xf(steelPart(thin(0.06,L,0.06),steel,0.9),x,y,zc,a*(i%2?1:-1)+0,0,0)); } }
  for(let i=0;i<nLamps;i++){ const z=-len/2+len*(i+0.5)/nLamps, sd=i%2?1:-1;   /* (the audit of the start: a lamp is a dark can hung under the truss, its glass turned down and a little to one side, a white sheet of paper by day and by night before) */
    P.push(xf(steelPart(new THREE.CylinderGeometry(0.09,0.15,0.26,6,1,true),steel,0.8),x+0.02*sd,y-cs/2-0.22,z,0,0,0.5*sd), xf(lampPart(new THREE.CircleGeometry(0.135,6).rotateX(Math.PI/2),lamp),x+0.082*sd,y-cs/2-0.33,z,0,0,0.5*sd)); }
  return P; }

/* ---------------- the starting gate: a long beam, one pad per rider slot, the concrete pad behind it ---------------- */
function gateBuild(C,look,n,year){
  const Co=CO(), grp=new THREE.Group(), o={}; let steelMesh=null;
  let f; if(C.S&&C.S.n) f=Co.startFrame(C,C.gateAt||2,o); else f=Co.frame(C,C.join+(C.gateAt||0),o);
  /* brief 91: one pad per rider of the front row, the riders' own pitch (course.js gateRows: the same rule as race3d.js gridBuild) */
  const GR=Co.gateRows(n,f.hw||8), th=f.th, slots=GR.per, pad=GR.P, gw=slots*pad;
  const GS=gateSteel({THREE:THREE,util:{lin:lin,xf:xf,merge:merge,paint:paint,canvas:canvas,tex:tex},steelPart:steelPart,slots:slots,pad:pad,gw:gw,year:year});   /* (r3d-gatesteel.js: the hinged plates or the rubber band, the starter's stand, the 30-second board) */
  /* the concrete pad behind the gate */
  if(!(C.S&&C.S.n)){   /* (only where the start has no road of its own: else the strip's soil runs on behind the gate: r3d-track.js startMesh) */
  /* the packed starting pad behind the gate: hard dirt with the floor's grain (polish: it was a flat brown slab from above) */
  const sk=look.soil||"stadium-dirt", pm=padMaps(sk);   /* drawn once per soil (the gate is rebuilt every race) */
  const Sp=look.trk?[look.trk[1],look.trk[0],look.trk[2]]:SOIL[look.soil]||SOIL["stadium-dirt"], pc=mixc(lin(Sp[0]),lin(Sp[2]),0.35);
  const pad0=look.edge?6.4:4.2, pg=look.edge?new THREE.PlaneGeometry(pad0,gw+3.2,4,14):new THREE.PlaneGeometry(4.2,gw+1.0,8,16), PU=pg.attributes.uv; for(let i=0;i<PU.count;i++) PU.setXY(i,PU.getX(i)*pad0/6,PU.getY(i)*(gw+(look.edge?3.2:1))/6);
  if(look.edge){ /* (number 30 D, outdoors: its rim takes the colour of the land it lies in: no dark rectangle behind the gate) */ const P=pg.attributes.position, c=new Float32Array(P.count*3); for(let i=0;i<P.count;i++){ const e=Math.max(Math.abs(P.getX(i)+1.0)/(pad0/2-1.0),(Math.abs(P.getY(i))-(gw/2-1))/2.6), k=sstep(0.45,1,e); for(let a=0;a<3;a++) c[i*3+a]=1+(look.edge[a]*1.9/pc[a]-1)*k; } pg.setAttribute("color",new THREE.BufferAttribute(c,3)); }
  if(!look.edge){ /* (the audit of the start: in a stadium the pad was a dark rectangle with hard edges under the riders: its rim now fades out into the floor's dirt) */ const P=pg.attributes.position, c=new Float32Array(P.count*4); for(let i=0;i<P.count;i++){ const ex=Math.max(0,(Math.abs(P.getX(i))-(2.1-1.5))/1.5), ey=Math.max(0,(Math.abs(P.getY(i))-((gw+1)/2-1.6))/1.6), k=sstep(0,1,Math.max(ex,ey)*0.97); c[i*4]=c[i*4+1]=c[i*4+2]=1; c[i*4+3]=1-k; } pg.setAttribute("color",new THREE.BufferAttribute(c,4)); }
  const conc=new THREE.Mesh(pg,new THREE.MeshLambertMaterial({map:pm.map,normalMap:pm.normal,normalScale:new THREE.Vector2(0.6,0.6),color:new THREE.Color().setRGB(pc[0],pc[1],pc[2]),vertexColors:true,transparent:!look.edge,depthWrite:!!look.edge,polygonOffset:!look.edge,polygonOffsetFactor:-1,polygonOffsetUnits:-2}));
  conc.material.userData.keepMaps=true;   /* shared: never freed with the gate */
  conc.rotation.x=-Math.PI/2; conc.position.set(-0.1-pad0/2,0.025,0); conc.receiveShadow=true; grp.add(conc); }
  if(GS.plates) grp.add(GS.plates); if(GS.board) grp.add(GS.board);
  /* the gate's steel: two end posts, a truss over the whole gate with a MOTOCROSS WAR START banner hung under it (both faces), lamps along it; one draw call */
  { const steel=lin("#2c2f3a"), lamp=C.kind==="stadium"&&look.night!==false?[4.2,3.9,3.3]:[0.42,0.44,0.46], span=gw+2.2, parts=[];
    for(const sd of [-1,1]) parts.push(xf(steelPart(new THREE.BoxGeometry(0.34,7.2,0.34),steel),-0.35,3.6,sd*(span/2)), xf(steelPart(new THREE.BoxGeometry(0.9,0.12,0.9),steel,0.8),-0.35,0.06,sd*(span/2)));
    parts.push.apply(parts,trussParts(span,6.9,-0.35,steel,lamp,Math.max(6,Math.round(span/1.6))));
    /* (the audit: the banner was 19 m x 1.8 m, a pixelated red wall that hung into every picture from behind; it is now the width of the art's own proportion, about a third of the gate, and hangs close under the truss) */
    const bw=Math.min(span-0.6,Math.max(5,Math.min(9.5,span*0.24))), bh=bw*96/1024*1.12, bq1=bannerQuad(bw,bh,PROPS.gate,1), bq2=bannerQuad(bw,bh,PROPS.gate,-1); xf(bq1,-0.2,6.62-bh/2,0); xf(bq2,-0.5,6.62-bh/2,0); parts.push(bq1,bq2); parts.push.apply(parts,GS.statics);
    steelMesh=propsMesh(parts); grp.add(steelMesh); }
  /* (the audit of the start: the front wheels stood 0.9 m behind the gate; the drawn gate comes to the wheels, the course and the race know nothing of it) */
  f.x+=Math.cos(th)*GS.shift; f.z+=Math.sin(th)*GS.shift;
  grp.position.set(f.x,(f.y||0)+0.01,f.z); grp.rotation.y=-th;
  const state={grp:grp,pads:GS.plates,board:GS.stage,slots:slots,pad:pad,gw:gw,th:th,x:f.x,z:f.z,y:f.y||0,drop:0,dropT:-1,steel:steelMesh};
  state.slotLat=function(k){ return -gw/2+pad*(k+0.5); };   /* lateral (right +) of slot k */
  state.made={ht:GS.ht,shift:GS.shift}; state.set=function(a){ GS.set(a); if(state.sh) state.sh(a); };   /* (state.sh: the gate's shadow on the strip goes down with it: r3d-track.js) */   /* a = 0 (up) .. 1 (down, flat on the dirt toward the riders' front) */
  state.fall=GS.fall?function(t,rs,RST,g){ const a=GS.fall(t,rs,RST,g); if(state.sh) state.sh(a); return a; }:null;   /* (the gate team: the frames fall on the race clock, each onto its rider's tyre: r3d-gatesteel.js) */
  state.set(0);
  return state;
}

/* ---------------- the finish line: a checkered stripe across the track, the flagger's stand ---------------- */
function finishBuild(C,look,ground,signs,lo){
  const Co=CO(), o={}, f=Co.frame(C,0,o), grp=new THREE.Group(); let feathers=[]; HIDF.value=0;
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
    for(const zz of [zi,zo]){ for(const cx of [-0.155,0.155]) for(const cz of [-0.155,0.155]) parts.push(xf(steelPart(new THREE.BoxGeometry(0.05,7.6,0.05),steel),cx,3.8,zz+cz));   /* (a lattice of four 5 cm tubes, not a solid 36 cm box: a lens close to it sees the arch through it, no black pillar) */
      parts.push(xf(steelPart(new THREE.BoxGeometry(1.0,0.12,1.0),steel,0.8),0,0.06,zz)); }
    const nPre=parts.length; parts.push.apply(parts,trussParts(span+0.4,7.3,0,steel,lamp,Math.max(5,Math.round(span/1.6)))); parts.forEach((p,i)=>{ if(i>=nPre) p.translate(0,0,zc); });
    const bq1=bannerQuad(span-0.2,1.15,PROPS.finish,1), bq2=bannerQuad(span-0.2,1.15,PROPS.finish,-1); xf(bq1,0.12,6.3,zc); xf(bq2,-0.12,6.3,zc); parts.push(bq1,bq2); const ff=featherFlags(C,f,lat,ground,signs,lo,look&&look.year); parts.push.apply(parts,ff); feathers=ff.at;
    grp.add(propsMesh(parts)); }
  grp.position.set(f.x,f.y||0,f.z); grp.rotation.y=-f.th;
  return {grp:grp,flagAt:new THREE.Vector3(f.x+Math.cos(f.th)*0.9-Math.sin(f.th)*lat,(f.y||0)+2.47,f.z+Math.sin(f.th)*0.9+Math.cos(f.th)*lat),th:f.th,side:side,lat:lat,
    /* at a cut: a feather flag between the lens and the riders is left out for this shot */
    clear:function(e,way){ let b=0; for(let k=0;k<feathers.length;k++) if(inTheWay(e,way,feathers[k][0],feathers[k][1],0.8,feathers[k][2]+0.4,feathers[k][2]+3.5)) b+=1<<k; HIDF.value=b; return b; }};
}

/* ---------------- the starter and the marshal at a fall: two of the crew (r3d-crew.js, brief 93): the same calls as before: {grp, wave(t, amp), setTex(tex)}; race3d.js makes them right after a world is built ---------------- */
let CREW=null;
export function flaggerBuild(flagTex,o){ const m=CREW.flagman(o||{}); m.setTex(flagTex); return m; }
export function flagTex(kind){
  /* the cloth: a plain colour with a hemmed edge and a little weave shading (the checkered flag keeps its squares) */
  const c=canvas(128,96), x=c.getContext("2d");
  if(kind==="checkered"){ for(let i=0;i<8;i++) for(let j=0;j<6;j++){ x.fillStyle=(i+j)%2?"#111114":"#f6f2e8"; x.fillRect(i*16,j*16,16,16); } }
  else { x.fillStyle=kind==="white"?"#fbfaf5":kind==="yellow"?"#f6d21c":kind==="green"?"#2fa84f":"#c8102e"; x.fillRect(0,0,128,96);
    x.fillStyle="rgba(0,0,0,0.10)"; for(let yy=0;yy<96;yy+=3) x.fillRect(0,yy,128,1); }
  x.fillStyle="rgba(0,0,0,0.16)"; x.fillRect(0,0,6,96); x.fillRect(0,0,128,3); x.fillRect(0,93,128,3); x.fillRect(125,0,3,96);   /* the hem and the pole sleeve */
  const t=tex(c,false); t.userData.flag=kind; return t;
}

/* (the stadium itself - floor, wall, the bowl and its crowd, the light towers, the video boards - is r3d-stadium-bowl.js) */

/* (outdoors - the land, the trees, the people, the fences, the horizon and the sky of every national - is r3d-outdoor.js: brief 112) */

/* the infield's grass from near by (2026-12-29; it was one smooth yellow-green felt that met the dirt in a hard line): lush and dry patches, blades that show within some 25 m, bare sand here and there; along the
   track the grass is worn away in ragged patches before the dirt's own edge comes (a picture of the course, drawn once: wide strokes over narrow ones) */
function infieldGrass(m,C,B,lo){
  const n=lo?256:512, cv=canvas(n,n), x=cv.getContext("2d"), kx=n/B[2], kz=n/B[3]; x.fillStyle="#000"; x.fillRect(0,0,n,n); x.lineJoin=x.lineCap="round";
  const run=(X,Z,HW,N,closed)=>{ const st=Math.max(1,Math.round(2/C.ds)); for(let k=0;k<8;k++){ x.beginPath(); for(let i=0;i<N;i+=st){ const a=(X[i]-B[0])*kx, b=(Z[i]-B[1])*kz; if(i) x.lineTo(a,b); else x.moveTo(a,b); } if(closed) x.closePath(); x.lineWidth=(2*HW[0]+0.5+(7-k)*1.5)*(kx+kz)/2; x.strokeStyle="rgba(255,255,255,0.27)"; x.stroke(); } };
  run(C.x,C.z,C.hw,C.N,true); if(C.S&&C.S.n) run(C.S.x,C.S.z,C.S.hw,C.S.n,false);
  const t=new THREE.CanvasTexture(cv); t.colorSpace=THREE.NoColorSpace; t.flipY=false; t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;
  const U={uWear:{value:t},uWB:{value:new THREE.Vector4(B[0],B[1],1/B[2],1/B[3])}};
  m.customProgramCacheKey=()=>"infield"+(lo?1:0);
  m.onBeforeCompile=sh=>{ Object.assign(sh.uniforms,U);
    sh.vertexShader=sh.vertexShader.replace("#include <common>","#include <common>\nvarying vec2 vIG;").replace("#include <begin_vertex>","#include <begin_vertex>\nvIG=(modelMatrix*vec4(position,1.0)).xz;");
    /* the TV's own setting: the same colours from three looks into the lawn's picture, no noise to reckon */
    if(lo){ sh.fragmentShader=sh.fragmentShader.replace("#include <common>","#include <common>\nvarying vec2 vIG; uniform sampler2D uWear; uniform vec4 uWB;").replace("#include <color_fragment>",`#include <color_fragment>
{ vec2 p=vIG; float a=clamp((texture2D(map,p*0.0061).g-0.62)*2.6,0.0,1.0), b=clamp((texture2D(map,p*0.047+0.3).g-0.62)*2.6,0.0,1.0), lv=dot(diffuseColor.rgb,vec3(0.3,0.6,0.1))/0.185;
  vec3 g=mix(vec3(0.074,0.112,0.031),vec3(0.165,0.142,0.066),smoothstep(0.30,0.80,a*0.6+b*0.4))*(0.35+0.70*lv);
  vec2 w=(p-uWB.xy)*uWB.zw; float we=(w.x>0.0&&w.x<1.0&&w.y>0.0&&w.y<1.0)?texture2D(uWear,w).r:0.0;
  diffuseColor.rgb=mix(g,vec3(0.205,0.140,0.086)*(0.60+0.45*b),smoothstep(0.62,0.82,we*0.80+(b-0.5)*0.42)); }`); return; }
    sh.fragmentShader=sh.fragmentShader.replace("#include <common>",`#include <common>
varying vec2 vIG; uniform sampler2D uWear; uniform vec4 uWB;
float igH(vec2 p){ p=fract(p*vec2(0.1031,0.1137)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
float igN(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(igH(i),igH(i+vec2(1.0,0.0)),f.x),mix(igH(i+vec2(0.0,1.0)),igH(i+vec2(1.0,1.0)),f.x),f.y); }`).replace("#include <color_fragment>",`#include <color_fragment>
{ vec2 p=vIG; float fw=max(length(dFdx(p)),length(dFdy(p))), a=igN(p*0.055+3.1), b=igN(p*0.31), c=igN(p*1.7), near=clamp(1.0-fw*9.0,0.0,1.0), mid=clamp(1.0-fw*2.2,0.0,1.0);
  float bl=mix(0.5,igN(vec2(p.x*26.0+b*3.0,p.y*9.0))*0.62+igN(p*37.0)*0.38,near), cl=mix(0.5,c*0.6+igN(p*4.3)*0.4,mid);
  float lv=dot(diffuseColor.rgb,vec3(0.3,0.6,0.1))/0.185, dry=smoothstep(0.42,0.78,a*0.62+b*0.38+(cl-0.5)*0.35);
  vec3 g=mix(vec3(0.074,0.112,0.031),vec3(0.165,0.142,0.066),dry)*(0.62+0.38*lv)*(0.50+0.62*cl)*(0.42+1.16*bl);
  vec2 w=(p-uWB.xy)*uWB.zw; float we=(w.x>0.0&&w.x<1.0&&w.y>0.0&&w.y<1.0)?texture2D(uWear,w).r:0.0;
  float bare=smoothstep(0.66,0.84,we*0.80+(cl-0.5)*0.52+(b-0.5)*0.30+(bl-0.5)*0.12+smoothstep(0.80,0.92,a)*0.30);
  diffuseColor.rgb=mix(g,vec3(0.205,0.140,0.086)*(0.62+0.45*cl)*(0.72+0.56*bl),bare); }`); };
}
/* ---------------- the cabbage palms of the speedway's infield (2026-12-29: they were seven green cones on a stick): a thin trunk that leans and bends a little, ringed by its old leaves, and a round
   crown: young leaves standing up, the full ones arching out, the old brown ones hanging. A leaf is a folded strip that sinks under its own weight, its fingers cut out of a small picture; lit as one ball, not as flat paper ---------------- */
function palmTree(lo){
  const P=[],N=[],U=[],K=[], H=9.4, R=rngf(77), tri=(a,b,c)=>{ for(const v of [a,b,c]){ P.push(v[0],v[1],v[2]); N.push(v[3],v[4],v[5]); U.push(v[6],v[7]); K.push(v[8],v[9],v[10]); } }, nrm=(x,y,z)=>{ const l=Math.hypot(x,y,z)||1; return [x/l,y/l,z/l]; };
  const bx=t=>0.55*t*t, bz=t=>-0.22*Math.sin(t*2.2), G=lo?6:9, n=lo?6:9, c0=lin("#6e5a45"), c1=lin("#8d7a62");
  const ring=k=>{ const t=k/n, r=0.30-0.10*Math.min(1,t*1.6)+(t>0.86?0.10*(t-0.86)/0.14:0)+(k===0?0.10:0), m=k%2?0.82:1, o=[]; for(let i=0;i<=G;i++){ const a=i/G*Math.PI*2, c=Math.cos(a), s=Math.sin(a), q=nrm(c,0.05,s); o.push([bx(t)+c*r,H*t,bz(t)+s*r,q[0],q[1],q[2],0.03,0.02,(c0[0]+(c1[0]-c0[0])*t)*m,(c0[1]+(c1[1]-c0[1])*t)*m,(c0[2]+(c1[2]-c0[2])*t)*m]); } return o; };
  for(let k=0;k<n;k++){ const A=ring(k), B=ring(k+1); for(let i=0;i<G;i++){ tri(A[i],B[i],B[i+1]); tri(A[i],B[i+1],A[i+1]); } }
  /* the crown: [leaves, how steep they start, how far they sink, length, colour] from the top down */
  const cx=bx(1), cy=H+0.05, cz=bz(1), TI=lo?[[4,1.15,1.1,2.3,"#7fa04a"],[6,0.62,1.35,2.9,"#5f8a3a"],[5,0.05,1.2,2.8,"#4c7431"],[3,-0.55,0.7,2.1,"#74663f"]]:[[6,1.22,1.0,2.2,"#86a850"],[9,0.80,1.30,2.8,"#6a953f"],[10,0.34,1.40,3.1,"#567f35"],[8,-0.12,1.15,2.8,"#476c2e"],[6,-0.70,0.65,2.1,"#796b47"]], sg=lo?3:5;
  TI.forEach((T,q)=>{ const col=lin(T[4]); for(let i=0;i<T[0];i++){ const a=(i+0.5*(q%2)+(R()-0.5)*0.55)/T[0]*Math.PI*2, e0=T[1]+(R()-0.5)*0.24, L=T[3]*(0.88+R()*0.26), dr=T[2]*(0.85+R()*0.3), W=0.62*(0.9+R()*0.2), v=0.86+R()*0.28, ca=Math.cos(a), sa=Math.sin(a), PT=[]; let x=0.12, y=0;
      for(let k=0;k<=sg;k++){ const t=k/sg, e=e0-dr*t*t*0.9-dr*0.12*t; if(k){ x+=Math.cos(e)*L/sg; y+=Math.sin(e)*L/sg; } const w=W*Math.pow(Math.sin(Math.PI*(0.10+0.86*t)),0.75), f=0.34*w, sh=0.42+0.58*Math.min(1,t*1.7), O=[];
        for(const sd of [-1,0,1]){ const X=cx+ca*x-sa*sd*w, Y=cy+y-(sd?f:0), Z=cz+sa*x+ca*sd*w, m=nrm(X-cx,(Y-cy)*0.9+1.1,Z-cz), g=v*sh*(sd?1:0.92); O.push([X,Y,Z,m[0],m[1],m[2],0.5+sd*0.47,0.04+0.94*t,col[0]*g,col[1]*g,col[2]*g]); } PT.push(O); }
      for(let k=0;k<sg;k++) for(let d=0;d<2;d++){ const A=PT[k][d],B=PT[k][d+1],C2=PT[k+1][d],D=PT[k+1][d+1]; tri(A,C2,D); tri(A,D,B); } } });
  const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(P,3)); g.setAttribute("normal",new THREE.Float32BufferAttribute(N,3)); g.setAttribute("uv",new THREE.Float32BufferAttribute(U,2)); g.setAttribute("color",new THREE.Float32BufferAttribute(K,3)); return g;
}
/* the leaf's picture: the rib from the foot (below) to the tip, its fingers slanting out to both sides, each a thin blade; the lower left corner is full (the trunk's own piece of it) */
function palmMat(lo){
  const w=lo?64:128, h=lo?128:256, cv=canvas(w,h), x=cv.getContext("2d"), R=rngf(9); x.clearRect(0,0,w,h); x.fillStyle="#fff"; x.fillRect(0,h*0.955,w*0.09,h*0.045); x.fillRect(w*0.475,h*0.02,w*0.05,h*0.96);
  const nf=lo?15:26; for(const sd of [-1,1]) for(let i=0;i<nf;i++){ const t=(i+0.3)/nf, y0=h*(0.93-0.90*t), l=w*0.47*(0.72+0.28*Math.sin(Math.PI*Math.min(1,t*1.1+0.1))), up=h*(0.07+0.05*t), b=h/nf*0.62*(1-0.25*t), v=208+R()*47|0; x.fillStyle="rgb("+v+","+v+","+v+")"; x.beginPath(); x.moveTo(w/2,y0+b/2); x.quadraticCurveTo(w/2+sd*l*0.55,y0-up*0.35+b*0.45,w/2+sd*l,y0-up); x.quadraticCurveTo(w/2+sd*l*0.5,y0-up*0.55-b*0.45,w/2,y0-b/2); x.fill(); }
  const t=new THREE.CanvasTexture(cv); t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=lo?1:4; t.generateMipmaps=true; t.minFilter=THREE.LinearMipmapLinearFilter;
  return new THREE.MeshLambertMaterial({vertexColors:true,map:t,alphaTest:0.32,side:THREE.DoubleSide});
}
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
  const EX=exitPlace(C,{hf:(x,z)=>hf(x,z)-0.15});   /* number 13: the pit road the riders leave by (part of this mesh) */
  root.add(new THREE.Mesh(EX?merge([og].concat(roadParts(EX))):og,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide})));
  /* the grandstand along the front stretch (south), with the crowd */
  const ST=speedwayStands(THREE,root,ctx,{cx:cx,cz:cz+40,A:A,B:B,lo:!!q.lo,night:look.night!==false,year:look.year,rank:q.rank|0,look:look});   /* (package 11: the grandstand with its rows, suites, roof and lamps: r3d-stadium-speedway.js; it was one flat sheet of a crowd) */
  /* the infield ground */
  const W=1500, D=900, cs=q.lo?40:24, nx=Math.ceil(W/cs), nz=Math.ceil(D/cs);
  const g=new THREE.PlaneGeometry(W,D,nx,nz); g.rotateX(-Math.PI/2); g.translate(cx,0,cz+40);
  const P=g.attributes.position, cl=new Float32Array(P.count*3), g1=lin("#6f7f45"), g2=lin("#a08f62");
  for(let i=0;i<P.count;i++){ const x=P.getX(i), z=P.getZ(i); P.setY(i,hf(x,z)-0.15); const n=fbm(x/50,z/50,3); const c=mixc(g1,g2,n*0.8); cl[i*3]=c[0]; cl[i*3+1]=c[1]; cl[i*3+2]=c[2]; }
  g.setAttribute("color",new THREE.BufferAttribute(cl,3)); g.computeVertexNormals();
  const gt=grassTex(q.lo); gt.repeat.set(W/12,D/12);
  { const mt=new THREE.MeshLambertMaterial({map:gt,vertexColors:true}); infieldGrass(mt,C,[x0-60,z0-60,x1-x0+120,z1-z0+120],!!q.lo); const ig=new THREE.Mesh(g,mt); ig.receiveShadow=true; root.add(ig); }
  /* the lake (north of the track) */
  const lake=new THREE.Mesh(new THREE.CircleGeometry(160,40),new THREE.MeshLambertMaterial({color:0x0a1a2c,emissive:0x02060c}));
  lake.rotation.x=-Math.PI/2; lake.scale.set(1.6,1,1); lake.position.set(cx+60,0.02,cz-220); root.add(lake);
  /* palms and light towers round the track */
  const R=rngf(4242), palms=[], towers=[];
  for(let k=0;k<400&&palms.length<(q.lo?30:70)-(EX?5:0);k++){ const x=cx+(R()-0.5)*520, z=cz+(R()-0.5)*360; if(!clear(C,x,z,12)||EX&&(EX.near(x,z)<7||EX.yard(x,z))) continue; palms.push([x,z,0.8+R()*0.6]); }
  const palm=palmTree(!!q.lo), pm=new THREE.InstancedMesh(palm,palmMat(!!q.lo),palms.length), M=new THREE.Matrix4(), Q=new THREE.Quaternion(), V=new THREE.Vector3(), S=new THREE.Vector3();
  palms.forEach((p,i)=>{ Q.setFromAxisAngle(new THREE.Vector3(0,1,0),p[0]); V.set(p[0],0,p[1]); S.set(p[2],p[2],p[2]); M.compose(V,Q,S); pm.setMatrixAt(i,M); }); pm.instanceMatrix.needsUpdate=true; root.add(pm);
  const glows=[];
  for(let i=0;i<10;i++){ const a=i/10*Math.PI*2, x=cx+Math.cos(a)*150, z=cz+Math.sin(a)*95; if(!clear(C,x,z,8)||EX&&(EX.near(x,z)<6||EX.yard(x,z))) continue; towers.push([x,z]); }
  /* a light tower (2026-12-29: a stick with one ball of light and a white sail of haze beside it): a tapered mast with its rungs' box, two cross beams and two rows of floodlights, tilted down to the track, their
     glass bright at night; every lamp has its own glow (r3d-stadium-speedway.js tower) */
  const LCOL=q.lo?4:6, LROW=[29.5,30.9], dark=lin("#33363d"), glass=look.night!==false?[5.2,4.9,4.3]:[0.72,0.76,0.80], bx=(w,h,d,c)=>paint(new THREE.BoxGeometry(w,h,d),c), PT=[paint(new THREE.CylinderGeometry(0.20,0.46,31.4,q.lo?6:10).translate(0,15.7,0),lin("#4a4d56"))], HD=[];
  for(const y of LROW){ PT.push(bx(LCOL*1.12+0.3,0.14,0.14,dark).translate(0,y,0.28)); for(let c=0;c<LCOL;c++){ const X=(c-(LCOL-1)/2)*1.12; PT.push(bx(0.92,0.80,0.34,dark).rotateX(0.42).translate(X,y+0.05,0.52),bx(0.78,0.66,0.05,glass).rotateX(0.42).translate(X,y-0.03,0.70)); HD.push([X,y-0.05,0.86]); } }
  if(!q.lo) PT.push(bx(LCOL*1.12+0.5,0.06,0.9,dark).translate(0,28.7,0.1),bx(LCOL*1.12+0.5,0.05,0.05,dark).translate(0,29.6,-0.34));
  const tg=merge(PT), tAt=t=>Math.atan2(cx-t[0],cz-t[1]);
  for(const t of towers){ const a=tAt(t), ca=Math.cos(a), sa=Math.sin(a); glows.push([t[0],30.2,t[1],10,HD.map(p=>[t[0]+p[0]*ca+p[2]*sa,p[1],t[1]-p[0]*sa+p[2]*ca])]); }
  const tm=new THREE.InstancedMesh(tg,new THREE.MeshLambertMaterial({vertexColors:true}),Math.max(1,towers.length)); towers.forEach((t,i)=>{ M.makeRotationY(tAt(t)).setPosition(t[0],0,t[1]); tm.setMatrixAt(i,M); }); tm.instanceMatrix.needsUpdate=true; root.add(tm);
  { const PD=stadiumPits(root,{C,look,lo:!!q.lo,rank:q.rank|0,plane:[cx,cz+40,W,D,nx,nz],geo:g,hf,free:(x,z,r)=>clear(C,x,z,r)&&!(EX&&(EX.near(x,z)<r+2||EX.yard(x,z)))&&!palms.some(p=>Math.hypot(p[0]-x,p[1]-z)<r+1.2)&&!towers.some(t=>Math.hypot(t[0]-x,t[1]-z)<r+1.5)}); if(PD) ctx.paddock=PD; }   /* (2026-12-27: the teams' trucks, motorhomes and pop-ups on the infield, r3d-paddock.js) */
  /* stadium-style lights along the far grandstand roof */
  if(look.night!==false) ST.lamps(glows);   /* (package 11: the towers' lamps as the stadium's, with the grandstand's in one draw call) */   /* (number 29: Daytona ran in the early afternoon until 2003 and under the lights from 2004: no glow in the day) */
  ctx.hf=hf;
  if(look.night===false){ ctx.sky(0x3f78c4,0x7fb0e0,0xc9e0ee,true); ctx.fog(0xb8d0e4,260,1500); }
  else { ctx.sky(0x0a1024,0x2b3a66,0x6a4a5a); ctx.fog(0x101626,220,1100); }
  return {cx:cx,cz:cz,frame:ST.frame};
}

/* ---------------- the whole world ---------------- */
/* [live] buildWorld in STEPS (a generator: each yield is a point where the live game may hand the page back to the browser: race3d.js V.prepareWorld builds a race's
   world over several tasks, none of them long; mxlive 2026-10-19). buildWorld() runs every step at once, exactly as before. */
export function buildWorld(C,look,q){ const it=buildWorldSteps(C,look,q); let r=it.next(); while(!r.done) r=it.next(); return r.value; }
/* (sky team: the far hills' painted ring keeps 2048 pixels round the course (4096 from the high setting on). The tier's texture cap would make it 512 x 19 on the TV: 1.4 pixels a degree on a screen
   of 15, a green smear with a ruler-straight top over every tree line. As pixels (ImageData) the cap leaves it: 0.8 MB on the TV, 3.2 MB on high, painted once) */
/* The ring also takes the sky's own colour, a third of it at the same brightness: far woods go blue-grey in the air, they stay land (darker than the sky over them) */
/* (sky team: the air between the rows of trees comes from the day: on a clear day a wood 100 m off keeps its dark green and every row behind it is a few hundredths paler and bluer;
   in haze and rain the air is thicker. The trees' own shader (r3d-trees.js, uHz: from x m, y m to two thirds, z at most, w its shade) is kept; only y and z come from the mood: tair = [y, z]) */
function treeAir(root,look){ const T=moodOf(look).tair, A="gl_FragColor.rgb=mix(mix(gl_FragColor.rgb,fogColor*uHz.w,hz),fogColor,ff);"; root.traverse(o=>{ const m=o.material, u=m&&m.uniforms&&m.uniforms.uHz; if(!(u&&u.value&&u.value.isVector4)) return; if(T) u.value.set(T[2]!=null?T[2]:u.value.x,T[0],T[1],u.value.w);
    if(m.isShaderMaterial&&!m.userData.mxAir&&m.fragmentShader.indexOf(A)>=0){ m.fragmentShader=m.fragmentShader.replace(A,A+" mxAir( gl_FragColor.rgb, vFogV, fogColor, ff );"); m.userData.mxAir=1; m.needsUpdate=true; } }); }   /* (where the air starts and its colour stay the trees team's; the sun-lit air of every place (r3d-look.js mxAir) goes into their own fog line, so a wood far off is veiled as the land round it is) */
/* (sky team, the air of every place: the dust of the pack hangs over turn 1, the busiest corner: its middle a few metres past the end of the run to it, on the ground; 34 m across, 7 m high (r3d-look.js mxDust)) */
function dustAt(C,ctx){ const M=(typeof window!=="undefined"?window:globalThis).MXWar, K=M&&M.Course; if(!K||!C||!(C.hsD>0)) return; try{ const D=C.hsD+6, a=K.atD(C,D,{}), f=a.onStart?K.startFrame(C,D,{}):K.frame(C,a.s,{}); if(!isFinite(f.x)||!isFinite(f.z)) return;
  const y=ctx.hf?ctx.hf(f.x,f.z):(f.y||0); ctx.dust=[f.x,isFinite(y)?y:(f.y||0),f.z,34,7,null]; }catch(e){} }
/* (sky team, after the lead's 133 film: the far air answers the curve as the sky does, r3d-look.js SKY_FILM: the ring of far woods and the band of haze at its foot) */
const FAR_FILM="{ float L=max(dot(outgoingLight*uFilm.z,vec3(0.3,0.6,0.1)),1e-5); outgoingLight*=uFilm.x*pow(L,uFilm.y-1.0); }\n#include <opaque_fragment>";
/* (the air of every place on the two that have no fog: the sky's own foot, r3d-sky.js: brighter toward the sun and lit by it, a cooler blue away from it (uFarA.x: the day's amount, r3d-look.js); sd = the sun's side, 0..1) */
const FAR_AIR=`vec3 farAir(vec3 v,out float sd){ vec3 d=normalize((vec4(v,0.0)*viewMatrix).xyz); float mu=dot(d,normalize(uSunA)); sd=max(mu,0.0);
  vec3 k=vec3(1.0+0.35*sd*sd*sd)+vec3(1.0,0.80,0.52)*(0.10*pow(sd,5.0)+0.30*pow(sd,40.0))*1.6; k=mix(k,vec3(0.86,0.92,1.02),smoothstep(0.1,-0.9,mu)); return mix(vec3(1.0),k,uFarA.x); }`;
/* (the air of every place, "cloud shadows wandering over the hills": slow patches of shade drift over the far ring with the wind, 300 m to 1 km across at its distance, about 6 m/s (uFarA.y: the day's sun on them, r3d-look.js; none under a grey sky). Around the ring the noise wraps) */
const FAR_CS=`float csh(vec2 p,float n){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float a=mod(i.x,n), b=mod(i.x+1.0,n);
  float h00=fract(sin(a*127.1+i.y*311.7)*43758.5453), h10=fract(sin(b*127.1+i.y*311.7)*43758.5453), h01=fract(sin(a*127.1+(i.y+1.0)*311.7)*43758.5453), h11=fract(sin(b*127.1+(i.y+1.0)*311.7)*43758.5453);
  return mix(mix(h00,h10,f.x),mix(h01,h11,f.x),f.y); }
float farShadow(vec2 uv){ vec2 q=vec2(uv.x*40.0+uT*0.019,uv.y*3.0); return smoothstep(0.50,0.74,0.64*csh(q,40.0)+0.36*csh(q*vec2(2.3,2.0)+vec2(5.2,1.3),92.0)); }`;
function airFilm(root,su,ctx){ if(!su||!su.uFilm) return; root.traverse(o=>{ if(o.name!=="haze"||!o.material||o.material.isShaderMaterial) return; const m=o.material;
  m.onBeforeCompile=sh=>{ sh.uniforms.uFilm=su.uFilm; sh.uniforms.uSunA=su.uSun; sh.uniforms.uFarA=ctx.farAir;
    sh.vertexShader=sh.vertexShader.replace("#include <common>","#include <common>\nvarying vec3 vAirV;").replace("#include <project_vertex>","#include <project_vertex>\nvAirV=mvPosition.xyz;");
    sh.fragmentShader=sh.fragmentShader.replace("#include <common>","#include <common>\nuniform vec3 uFilm; uniform vec3 uSunA; uniform vec4 uFarA; varying vec3 vAirV;\n"+FAR_AIR).replace("#include <opaque_fragment>","{ float sd; outgoingLight*=farAir(vAirV,sd); }\n"+FAR_FILM); };
  m.customProgramCacheKey=()=>"mx-haze-air2"; m.needsUpdate=true; }); }
function keepFar(root,q,ctx){ let me=null; root.traverse(o=>{ if(o.name==="ridges"&&o.material&&o.material.map) me=o; }); const t=me&&me.material.map, im=t&&t.image; if(!im) return;
  const su=ctx&&ctx.skyMesh&&ctx.skyMesh.material.userData.skyU, m=me.material;
  if(su){ const uA={value:su.uHor.value}; ctx.farAir=ctx.farAir||{value:new THREE.Vector4(0,0,0,0)}; m.onBeforeCompile=sh=>{ sh.uniforms.uAir=uA; sh.uniforms.uFilm=su.uFilm; sh.uniforms.uSunA=su.uSun; sh.uniforms.uFarA=ctx.farAir; sh.uniforms.uT=su.uT;
    sh.vertexShader=sh.vertexShader.replace("#include <common>","#include <common>\nvarying vec3 vAirV;").replace("#include <project_vertex>","#include <project_vertex>\nvAirV=mvPosition.xyz;");
    sh.fragmentShader=sh.fragmentShader.replace("#include <common>","#include <common>\nuniform vec3 uAir; uniform vec3 uFilm; uniform vec3 uSunA; uniform vec4 uFarA; uniform float uT; varying vec3 vAirV;\n"+FAR_AIR+"\n"+FAR_CS).replace("#include <opaque_fragment>",FAR_FILM).replace("#include <map_fragment>",
    "#include <map_fragment>\n{ diffuseColor.rgb*=1.0-uFarA.y*farShadow(vMapUv); float l=dot(diffuseColor.rgb,vec3(0.2126,0.7152,0.0722)), h=max(1e-3,dot(uAir,vec3(0.2126,0.7152,0.0722))), sd; vec3 ka=farAir(vAirV,sd); diffuseColor.rgb=mix(diffuseColor.rgb,uAir*ka*(l/h)*1.04,0.45+0.22*uFarA.x*sd*sd*sd)*0.80; diffuseColor.rgb=mix(diffuseColor.rgb,uAir*0.96,uFarA.z); }"); if(me.userData.mxFar) me.userData.mxFar(sh); };   /* (review 2: a pale teal wall: the far woods take the sky's blue-grey, a little darker than they were painted) (horizon team: then the crowns and the crisp crests, r3d-land.js panoLook) */
    m.customProgramCacheKey=()=>me.userData.mxFar?"mx-far-air5p":"mx-far-air5"; m.needsUpdate=true; airFilm(root,su,ctx); }
  if(t.userData&&t.userData.mxOwn) return;   /* (horizon team, review 3: the ring brings its own crisp crests and its uneven top: smoothing it was the blur) */
  if(!im.getContext){ if(im.data&&im.data.length===im.width*im.height*4){ roughTop(im); t.needsUpdate=true; } return; }   /* (the land team now hands the ring over as data, already at the tier's size) */
  const W=q&&q.rank>=2?4096:2048; if(im.width<=W) { try{ t.image=roughTop(im.getContext("2d").getImageData(0,0,im.width,im.height)); t.needsUpdate=true; }catch(e){} return; }
  const H=Math.max(8,Math.round(im.height*W/im.width)), c=canvas(W,H), x=c.getContext("2d"); x.imageSmoothingQuality="high"; x.drawImage(im,0,0,W,H);
  try{ t.image=roughTop(x.getImageData(0,0,W,H)); t.needsUpdate=true; }catch(e){ t.image=c; } }
/* (review 2, "a backdrop strip with a ruler-straight top and vertical streaks": once, on the ring's picture: the painted strokes are softened along the row, and the top of the far woods
   is lowered by a few metres here and there (clumps of crowns, 6 to 60 m wide), so the line against the sky is uneven like a real wood's) */
function roughTop(img){ const W=img.width, H=img.height, d=img.data, k=W/2048, row=new Float32Array(W*4);
  for(let pass=0;pass<2;pass++) for(let y=0;y<H;y++){ const o=y*W*4; for(let x=0;x<W;x++){ const a=o+((x+W-1)%W)*4, b=o+x*4, c=o+((x+1)%W)*4; for(let j=0;j<3;j++) row[x*4+j]=(d[a+j]+2*d[b+j]+d[c+j])*0.25; }
    for(let x=0;x<W;x++){ const b=o+x*4; if(d[b+3]>0) for(let j=0;j<3;j++) d[b+j]=row[x*4+j]; } }
  const hz=i=>{ const v=Math.sin(i*127.1+311.7)*43758.5453; return v-Math.floor(v); }, vn=(x,p)=>{ const f=x/p, i=Math.floor(f), u=f-i, s=u*u*(3-2*u), n=Math.round(W/p); return hz(((i%n)+n)%n+p*7)*(1-s)+hz((((i+1)%n)+n)%n+p*7)*s; };
  const cut=3.2*H/75;
  for(let x=0;x<W;x++){ let t=-1; for(let y=0;y<H;y++){ if(d[(y*W+x)*4+3]>20){ t=y; break; } } if(t<0) continue;
    const n=0.5*vn(x,6*k)+0.3*vn(x,18*k)+0.2*vn(x,56*k), c=Math.max(0,(n-0.35)/0.65)*cut, ci=Math.floor(c), cf=c-ci;
    for(let y=t;y<Math.min(H,t+ci);y++) d[(y*W+x)*4+3]=0; const y2=t+ci; if(y2<H) d[(y2*W+x)*4+3]=Math.round(d[(y2*W+x)*4+3]*(1-cf)); }
  return img; }
export function* buildWorldSteps(C,look,q){
  LOQ=!!q.lo; const root=new THREE.Group(), ctx={}, OUT=C.kind!=="stadium"&&look.around!=="beach-speedway"&&C.kind!=="hybrid";
  moodOf(look);   /* (light and air team: the round's day first: look.wet, 0..1, is for the soil, the puddles and the spray) */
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
    const sky=new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide,fog:false,depthWrite:false})); sky.renderOrder=900; root.add(sky);   /* (speed: drawn AFTER the opaque world, the depth test keeps it out of every pixel the world covers: the cloud shader is paid only where the sky is seen) */ ctx.skyMesh=sky;
    if(sun){ const s=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:ctx.glowTex,transparent:true,depthWrite:false,fog:false,blending:THREE.AdditiveBlending,color:0xfff3d0}));
      s.scale.set(420,420,1); ctx.sunMesh=s; root.add(s); }
  };
  ctx.fog=function(col,near,far,cap){ ctx.fogC=[col,near,far,cap||0]; };   /* (cap: no air brighter than this in the finished picture: the sky over a grey day's horizon) */
  yield "world:around";   /* [live] */
  let info;
  if(C.kind==="stadium"){ info=stadiumBowl(C,look,q,root,ctx); ctx.bowlY=info.bowlY; ctx.signs=info.signs; }   /* ctx.signs: the hero sign panels on the floor's edge, [{x, z, hw, tx, tz, h}] (centre, half width, the panel's direction, height);   ctx.bowlY(x, z) -> {y, d}: the height of the stands at a place (for cameras) */
  else if(!OUT) info=speedway(C,look,q,root,ctx);
  else { info=yield* outdoorSteps(C,look,q,root,ctx); keepFar(root,q,ctx); treeAir(root,look); dustAt(C,ctx); }
  yield "world:track";   /* [live] */
  const dirt=yield* addTrackSteps(C,look,q,root,matTrack), track=dirt.track;   /* ([live] the steps of addTrack) */   /* the track surface (r3d-track.js) joins the scene where it always did */
  if(OUT) look.light=null;   /* (the shade map was for the dirt's colours only) */
  /* (brief 93) the ground beside the lanes for whoever stands there: the blocks' own, outdoors the hills */
  let props=dirt.props; if(!props){ props=createBlocks(C,look,q,{bales:(look.year||1998)<1995,floor:ctx.hf?(x,z)=>ctx.hf(x,z):()=>-0.55,list:placeBales}); if(props.n) root.add(props.mesh); yield "world:bales"; }   /* (outdoors: bales of hay at the turns and the landings, solid like the blocks) */
  const GR=props.ground, gAt=(x,z)=>GR.exact(x,z), signs=ctx.signs||(C.kind==="stadium"?ctx.signs=[]:null);
  const fin=finishBuild(C,look,gAt,signs,!!q.lo); root.add(fin.grp);
  yield "world:crew";   /* [live] */
  const exit=exitPlace(C,{ground:GR,hf:ctx.hf,road:ctx.exitRoad});   /* (the place was chosen before the wall, the fences and the blocks were made: C.exit; now its heights and its lenses) */
  const crew=CREW=createCrew(C,look,q,{ground:gAt,avoid:signs,exit:exit,props:props}); root.add(crew.mesh);
  const site=createSite(C,look,q,{ground:gAt,avoid:signs,exit:exit,people:crew.people}); root.add(site.mesh);   /* (2026-12-27: the medic post, the water truck, tents, tyres, bins: r3d-site.js) */
  const around=info&&info.frame, frame=function(dt,tw,cam,T,lap,len,num,RST,Li,done){ windFrame(dt,tw,cam,RST); if(around) around(dt,tw,cam,T,lap,len,num,RST,Li,done); };
  /* (brief 84's rule for brief 93's things) at every cut, live or in a replay: whoever and whatever of ours stands between the lens and the riders' way (CAMS.way) is left out until the next one */
  const after0=info&&info.after, eyeL=new THREE.Vector3(1e9,0,0); let shotL=null; const after=function(cam,tgt,shot,way){ if(after0) after0(cam,tgt,shot,way); const p=cam.position, on=shot===shotL&&eyeL.distanceToSquared(p)<9; eyeL.copy(p); if(on) return; shotL=shot; const w=way?way():null; crew.clear(p,w); fin.clear(p,w); props.clear(p,w); };
  if(!OUT) moodSky(ctx,moodOf(look),q.rank>=2);   /* (light and air team: a dusk sky over a stadium or a speedway) */
  return {root,ctx,track,fin,info,matTrack,dirt,props:props,crew:crew,site:site,exit:exit,frame:frame,after:after};   /* frame(dt, tw, cam): optional per-frame work for the surroundings (race3d.js calls it if set) */
}

/* the helpers the old one-file module exported: still importable from here (they live in r3d-util.js now) */
export {gateBuild,glowTex};
export {setAniso,merge,paint,xf,clear,clearDist,lin,mixc,fbm,vnoise,canvas,tex,rngf} from "./r3d-util.js";
