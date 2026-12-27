/* MOTOCROSS WAR 3D — WHAT THE LENS CANNOT SEE IS NOT DRAWN (the Fire TV budget, 2026-12-27). The Fire TV stick cannot get faster: every triangle nobody sees and every pixel
   painted twice makes the race stutter. This file holds the view's own culling: the tests that three.js' own (one bounding sphere a mesh, the sphere of a whole stand or
   of all forty bikes) cannot make. Nothing here changes a look, a colour or a camera: a thing is left out of a picture only where no pixel of it could be in that picture.
   Exports: cullOff() (tests: window.__mxCullOff = 1 draws everything as before), viewFrustum(cam) -> the frustum of the camera as it is now (one object, made once),
   sphereOut(F, x, y, z, r) -> true if the sphere lies wholly outside F. Nothing is allocated per frame. */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;
import {FILM_FS} from "./r3d-look.js";   /* (the film's curve: the glow sprites' limit below is worked out with it; read when the first stadium is built) */
const GL=typeof window!=="undefined"?window:globalThis;
/* the test switch: the same frozen picture drawn with and without the culling (the before / after proof) */
export function cullOff(){ return !!GL.__mxCullOff; }
const _F=new THREE.Frustum(), _M=new THREE.Matrix4();
/* the camera's frustum as the camera is NOW (its world matrix brought up to date by the caller) */
export function viewFrustum(cam){ _M.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse); _F.setFromProjectionMatrix(_M); return _F; }
/* a sphere wholly outside the frustum: behind one of its six planes by more than its radius */
export function sphereOut(F,x,y,z,r){ const P=F.planes; for(let k=0;k<6;k++){ const p=P[k], n=p.normal; if(n.x*x+n.y*y+n.z*z+p.constant<-r) return true; } return false; }

/* ---- the stadium's glow sprites (r3d-stadium-bowl.js glowSprites): the light of a sprite is ADDED to the frame, and where the frame is drawn straight into the 8-bit screen an addition
   of less than half a level is rounded away. Each sprite is drawn only where it adds at least that: an octagon (6 triangles) round the circle out of which no texel of its tile
   reaches that level, and in it the fragments under that level are not painted (alpha test). The picture is the same to the last bit; the air under the roof was two whole screens
   of paint. The level is worked out on the GPU, once a sprite and a frame, from the film's own curve (r3d-look.js FILM_FS) and the frame's exposure; how far out a tile still
   reaches a given alpha is read from the sheet itself when the sprites are made (glowEnv: whatever the lamps' sheet holds, the cut stays exact). uCut = 0 (the HDR chain, which
   keeps every fraction of a level; a test with cullOff()): every sprite whole as before. ---- */
let GVS=null;
const NT=7, NE=36;   /* (tiles of the sheet the cut knows; per tile 32 rings out to the edge of its circle, then the corners) */
/* the octagon: apothem 0.5 (its corners on the quad's edges), uv = position + 0.5 as the plane's; a fan, counter-clockwise like the plane */
export function glowGeo(){ const t=Math.tan(Math.PI/8)*0.5, P=[0.5,t,0, t,0.5,0, -t,0.5,0, -0.5,t,0, -0.5,-t,0, -t,-0.5,0, t,-0.5,0, 0.5,-t,0], U=[];
  for(let k=0;k<8;k++) U.push(P[k*3]+0.5,P[k*3+1]+0.5);
  const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(P,3)); g.setAttribute("uv",new THREE.Float32BufferAttribute(U,2)); g.setIndex([0,1,2,0,2,3,0,3,4,0,4,5,0,5,6,0,6,7]); return g; }
/* how far out each tile of the sheet (tiles side by side, square) still holds an alpha: E[ring] = the largest alpha at that ring or further out (ring 32: beyond the circle);
   1 everywhere when the sheet cannot be read (then only the alpha test cuts) */
export function glowEnv(sheet){ const E=new Float32Array(NT*NE).fill(1), im=sheet&&sheet.image, nt=(sheet&&sheet.userData&&sheet.userData.tiles)||2;
  try{ const W=im.width, H=im.height, S=Math.round(W/nt); if(!(S>0)||Math.abs(S-H)>1) return E; const cx=im.getContext?im.getContext("2d"):null; if(!cx) return E; const d=cx.getImageData(0,0,W,H).data;
    for(let t=0;t<Math.min(nt,NT);t++){ const e=new Float32Array(NE); for(let j=0;j<H;j++) for(let i=0;i<S;i++){ const a=d[(j*W+t*S+i)*4+3]/255; if(a<=0) continue; const px=(i+0.5)/S*2-1, py=(j+0.5)/H*2-1, b=Math.min(32,Math.floor(Math.hypot(px,py)*32)); if(a>e[b]) e[b]=a; }
      for(let b=31;b>=0;b--) e[b]=Math.max(e[b],e[b+1]); for(let b=0;b<NE;b++) E[t*NE+b]=Math.min(1,e[b]+0.004); } }   /* (+0.004: the texture's 8 bits and its filter between texels) */
  catch(e){ E.fill(1); }
  return E; }
export function glowUniforms(sheet){ return {uCut:{value:0},uExp:{value:1},uVH:{value:540},uEnv:{value:glowEnv(sheet)}}; }
/* the GLSL the vertex shader needs (declarations: before main) */
export function glowVS(){ if(GVS) return GVS;
  const film=FILM_FS.replace("CustomToneMapping","mxFilm").replace(/toneMappingExposure/g,"uExp");
  GVS=`uniform float uCut; uniform float uExp; uniform float uVH; uniform vec4 uEnv[${NT*NE/4}]; varying float vAc;
#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
${film}
float mxS8(float x){ return x<=0.0031308?x*12.92:1.055*pow(x,0.41666)-0.055; }
float mxPeak(vec3 c){ vec3 t=mxFilm(c); return max(mxS8(t.r),max(mxS8(t.g),mxS8(t.b))); }   /* the brightest channel a colour has in the 8-bit frame */
/* the alpha under which a fragment adds less than half a level (additive: src * alpha; the texture's colour at most white): lin = the alpha only in the blending, else in the colour too */
float mxAlphaCut(vec3 col,float lin){ const float T=0.45/255.0; float p=mxPeak(col); if(p<T) return 2.0; if(lin>0.5) return T/p;
  float lo=0.0, hi=1.0; for(int i=0;i<13;i++){ float m=0.5*(lo+hi); if(mxPeak(col*m)*m<T) lo=m; else hi=m; } return lo; }
float mxEnv(int k){ vec4 v=uEnv[k/4]; int c=k-(k/4)*4; return c==0?v.x:c==1?v.y:c==2?v.z:v.w; }
/* the sprite's cut: vAc = its alpha test; returned: the radius (1 = the quad's edge) outside which no texel of its tile reaches vAc, with the blur of the texture's filter at
   this size on the screen (px: the quad's height in pixels; under 24 px, or 0 for a quad that is not flat to the eye: the whole quad); 2 = the whole quad, 0 = nothing of it shows */
float mxGlowCut(vec3 col,float kind,float px,float lin){ vAc=0.0; if(uCut<0.5) return 2.0; float ac=mxAlphaCut(col,lin); vAc=ac; if(ac>1.5) return 0.0;
  int t=int(kind+0.5); if(px<24.0||t<0||t>=${NT}) return 2.0; int b0=t*${NE}; if(mxEnv(b0+32)>=ac) return 2.0;
  float r=1.0; for(int b=0;b<33;b++){ if(mxEnv(b0+b)<ac){ r=float(b)/32.0; break; } }
  r+=2.0*max(1.0,256.0/px)/128.0+2.0/px; return r>1.0?2.0:r; }
/* the corner of the cut shape this vertex takes: the octagon scaled to the radius, or (2) the quad's own corner */
vec2 mxGlowAt(float rc){ return rc>1.5?sign(position.xy)*0.5:position.xy*rc; }`;
  return GVS; }
/* each frame: the exposure, the frame's height, and the cut where it is allowed (r3d-look.js: userData.cutOn) and not switched off for a test (nothing allocated) */
const _vs=new THREE.Vector2();
export function glowFrame(m){ cullEach(m,glowIn); const ob=m.onBeforeRender; m.onBeforeRender=function(r,s,c,g,mt){ const u=mt.uniforms;
    if(u&&u.uExp){ u.uExp.value=r.toneMappingExposure; r.getDrawingBufferSize(_vs); u.uVH.value=_vs.y;
      u.uCut.value=m.userData.cutOn&&!cullOff()&&r.getRenderTarget()===null&&r.toneMapping===THREE.CustomToneMapping&&mt.toneMapped!==false?1:0; }   /* (only straight into the 8-bit screen through the film's curve) */
    if(ob) ob.apply(this,arguments); }; return m; }

/* ---- THE GROUND NEAR FIRST (the outdoor land, r3d-out-meadow.js landMesh: one mesh of 24k triangles with the dearest shader of the frame). Its triangles were drawn in rows across the
   venue: from half the cameras the far hills first and the near ground over them, a pixel of ground shaded two and three times. Now they are drawn in order of their distance from the
   lens: the near ground hides the far, and the depth test skips it before its shader runs. The order is made again (a counting sort into 512 rings, nothing allocated) whenever the
   lens has gone 20 m from where the last one was made: a cut, a ride along the lap. Only the order of drawing changes; the picture is the same (measured: mx-2025 round 7 at 14 s,
   a fifth of all the paint of the frame). The shadow map's camera does not reorder it. ---- */
export function eyeOrder(mesh){ const g=mesh.geometry, I=g.index; if(!I||!g.attributes.position) return mesh; LANDS.add(mesh);   /* (the land: see THE START FIELD BEFORE THE LAND) */
  const A=I.array, nT=(A.length/3)|0, src=A.slice(), key=new Uint16Array(nT), NB=512, cnt=new Uint32Array(NB+1), at=new THREE.Vector3(1e9,0,0); let cen=null, on=false;
  const ob=mesh.onBeforeRender;
  mesh.onBeforeRender=function(r,s,cam){
    if(cam&&cam.isPerspectiveCamera){ const e=cam.matrixWorld.elements, x=e[12], y=e[13], z=e[14];
      if(cullOff()){ if(on){ A.set(src); I.needsUpdate=true; on=false; at.set(1e9,0,0); } }
      else if(!on||(x-at.x)*(x-at.x)+(y-at.y)*(y-at.y)+(z-at.z)*(z-at.z)>400){
        if(!cen){ const P=g.attributes.position.array, m=mesh.matrixWorld.elements; cen=new Float32Array(nT*3);   /* (each triangle's middle in the world, once) */
          for(let t=0;t<nT;t++){ let px=0, py=0, pz=0; for(let k=0;k<3;k++){ const v=src[t*3+k]*3; px+=P[v]; py+=P[v+1]; pz+=P[v+2]; } px/=3; py/=3; pz/=3; cen[t*3]=m[0]*px+m[4]*py+m[8]*pz+m[12]; cen[t*3+1]=m[1]*px+m[5]*py+m[9]*pz+m[13]; cen[t*3+2]=m[2]*px+m[6]*py+m[10]*pz+m[14]; } }
        cnt.fill(0); for(let t=0;t<nT;t++){ const dx=cen[t*3]-x, dy=cen[t*3+1]-y, dz=cen[t*3+2]-z; let b=Math.sqrt(Math.sqrt(dx*dx+dy*dy+dz*dz))*8; b=b>NB-1?NB-1:b|0; key[t]=b; cnt[b+1]++; }   /* (rings finer near the lens: 0.8 m at 10 m, 8 m at 1 km) */
        for(let b=0;b<NB;b++) cnt[b+1]+=cnt[b];
        for(let t=0;t<nT;t++){ const p=cnt[key[t]]++*3; A[p]=src[t*3]; A[p+1]=src[t*3+1]; A[p+2]=src[t*3+2]; }
        I.needsUpdate=true; on=true; at.set(x,y,z); } }
    if(ob) ob.apply(this,arguments); };
  return mesh; }

/* ---- WHAT THE LENS DOES NOT SEE IS NOT DRAWN, part 2: boxes (installed once on the scene, r3d-look.js createLook: frameCull(scene)). three.js tests one sphere a mesh,
   and a stand, a roof, the bowl's walls or a lane of the track is a ring or a long arc round the whole place: its sphere always holds the lens, so all of it was drawn in every
   picture, even with the lens on the dirt looking down. Here every such mesh gets boxes, one for each part of it (a grid of up to 8 x 8 cells over its ground plan, each box
   round the triangles whose middle lies in that cell: made once, from the triangles themselves), and right before each picture a mesh none of whose boxes reaches into the
   lens' view is left out of that picture, and put back right after it (three.js' scene.onBeforeRender / onAfterRender: nobody else's visible flag changes between frames).
   Only meshes whose points the GPU draws where their geometry puts them: the built-in materials (a margin of 1.5 m for the ruts and the wind that shaders add), and by name
   the stand's people (their cards stand on points of their own) and rows; the riders' tags, the loose plates and fenders, and the glow sprites by each of their instances.
   With real shadows on (the better settings) nothing that throws a shadow is left out: what stands behind the lens may throw one into the picture. Nothing is allocated per
   picture; a mesh that moves gets new boxes when it has moved (the gate's plates when they drop), one that keeps moving is left to three.js. ---- */
const CE=[], CEM=new WeakMap(), HID=[], PLN=new Float32Array(24); let nHid=0, nScan=0, inst=null, scanN=-1;
const BUILTIN=m=>!!m&&(m.isMeshBasicMaterial||m.isMeshLambertMaterial||m.isMeshPhongMaterial||m.isMeshStandardMaterial||m.isMeshToonMaterial||m.isMeshMatcapMaterial)&&!m.displacementMap;
const OWNBC=m=>Object.prototype.hasOwnProperty.call(m,"onBeforeCompile");
function planesOf(cam){ const F=viewFrustum(cam); for(let k=0;k<6;k++){ const p=F.planes[k]; PLN[k*4]=p.normal.x; PLN[k*4+1]=p.normal.y; PLN[k*4+2]=p.normal.z; PLN[k*4+3]=p.constant; } }
/* a box (x0 y0 z0 x1 y1 z1 at B[o]) wholly outside the view: its corner furthest in along some plane is still behind it */
function boxOut(B,o){ for(let k=0;k<6;k++){ const nx=PLN[k*4], ny=PLN[k*4+1], nz=PLN[k*4+2]; if(nx*(nx>0?B[o+3]:B[o])+ny*(ny>0?B[o+4]:B[o+1])+nz*(nz>0?B[o+5]:B[o+2])+PLN[k*4+3]<0) return true; } return false; }
function ballOut(x,y,z,r){ for(let k=0;k<6;k++) if(PLN[k*4]*x+PLN[k*4+1]*y+PLN[k*4+2]*z+PLN[k*4+3]<-r) return true; return false; }
/* boxes round a set of triangles (or points): pts(i) gives point i in the world into _p; tri: the point indices of a triangle, or null (points, each its own) */
const _p=new THREE.Vector3(), _q=new THREE.Vector3();
function gridBoxes(n,pts,tri,nT,pad,padY){
  let x0=1e30,z0=1e30,x1=-1e30,z1=-1e30; for(let i=0;i<n;i++){ pts(i); if(_p.x<x0) x0=_p.x; if(_p.x>x1) x1=_p.x; if(_p.z<z0) z0=_p.z; if(_p.z>z1) z1=_p.z; }
  if(!(x1>=x0)) return null; const span=Math.max(x1-x0,z1-z0), G=span<24?1:8, cs=span/G+1e-6, B=new Float32Array(G*G*6);
  for(let c=0;c<G*G;c++){ B[c*6]=B[c*6+1]=B[c*6+2]=1e30; B[c*6+3]=B[c*6+4]=B[c*6+5]=-1e30; }
  const add=(c,v)=>{ const o=c*6; if(v.x<B[o]) B[o]=v.x; if(v.y<B[o+1]) B[o+1]=v.y; if(v.z<B[o+2]) B[o+2]=v.z; if(v.x>B[o+3]) B[o+3]=v.x; if(v.y>B[o+4]) B[o+4]=v.y; if(v.z>B[o+5]) B[o+5]=v.z; };
  const cellOf=(x,z)=>Math.min(G-1,Math.max(0,((z-z0)/cs)|0))*G+Math.min(G-1,Math.max(0,((x-x0)/cs)|0));
  if(tri){ const T=[0,0,0]; for(let t=0;t<nT;t++){ tri(t,T); let cx=0, cz=0; for(let k=0;k<3;k++){ pts(T[k]); cx+=_p.x; cz+=_p.z; } const c=cellOf(cx/3,cz/3); for(let k=0;k<3;k++){ pts(T[k]); add(c,_p); } } }
  else for(let i=0;i<n;i++){ pts(i); add(cellOf(_p.x,_p.z),_p); }
  let m=0; for(let c=0;c<G*G;c++){ const o=c*6; if(B[o]>B[o+3]) continue; B[m*6]=B[o]-pad; B[m*6+1]=B[o+1]-pad-padY; B[m*6+2]=B[o+2]-pad; B[m*6+3]=B[o+3]+pad; B[m*6+4]=B[o+4]+pad+padY; B[m*6+5]=B[o+5]+pad; m++; }
  return B.slice(0,m*6); }
/* the boxes of one mesh, from its own triangles (world = the mesh's matrix, or the positions themselves when the shader ignores it) */
function meshBoxes(o,world,pad){ const g=o.geometry, P=g.attributes.position, I=g.index, e=o.matrixWorld.elements, A=P.array, st=P.isInterleavedBufferAttribute?P.data.stride:3, of=P.isInterleavedBufferAttribute?P.offset:0;
  if(!A||P.itemSize<3) return null;
  const pts=world?i=>_p.set(A[i*st+of],A[i*st+of+1],A[i*st+of+2]):i=>{ const x=A[i*st+of], y=A[i*st+of+1], z=A[i*st+of+2]; _p.set(e[0]*x+e[4]*y+e[8]*z+e[12],e[1]*x+e[5]*y+e[9]*z+e[13],e[2]*x+e[6]*y+e[10]*z+e[14]); };
  const ia=I?I.array:null, nT=((ia?ia.length:P.count)/3)|0;
  return gridBoxes(P.count,pts,(t,T)=>{ if(ia){ T[0]=ia[t*3]; T[1]=ia[t*3+1]; T[2]=ia[t*3+2]; } else { T[0]=t*3; T[1]=t*3+1; T[2]=t*3+2; } },nT,pad,0); }
/* the stand's people: a card on each point of aP (x, y, z, turn), two metres wide and high at most */
function cardBoxes(o){ const a=o.geometry.attributes.aP; if(!a||!a.array) return null; const A=a.array, n=Math.min(a.count,o.geometry.instanceCount|0);
  return gridBoxes(n,i=>_p.set(A[i*4],A[i*4+1]+1,A[i*4+2]),null,0,2.5,0); }
/* has the mesh moved or changed since its boxes were made (its world matrix, its points, its cards) */
function changed(c){ const o=c.o, e=o.matrixWorld.elements, g=o.geometry, P=g.attributes.position, aP=g.attributes.aP, M=c.M; let d=false;
  for(let k=0;k<16;k++) if(M[k]!==e[k]){ M[k]=e[k]; d=true; }
  const v=(P?P.version:0)*7+(g.index?g.index.count:0)*3+(aP?aP.version:0)*11+(g.instanceCount|0); if(v!==c.v){ c.v=v; d=true; } return d; }
/* which meshes, and how: kind 1 the mesh's boxes, 2 world positions (the stand rows), 3 cards, 4 instances one by one (fn: a test that returns true if one of them may be in view) */
function kindOf(o){
  if(!o.isMesh||o.isSkinnedMesh||o.children.length||!o.geometry||!o.geometry.attributes.position||(o.parent&&o.parent.isLOD)) return 0;
  const g=o.geometry, M=o.material, ms=Array.isArray(M)?M:[M];
  if(o.name==="mx-stand-rows"&&!g.isInstancedBufferGeometry) return 2;
  if(o.name==="mx-stand-people"&&g.isInstancedBufferGeometry&&g.attributes.aP) return 3;
  if(o.isInstancedMesh||g.isInstancedBufferGeometry||g.morphAttributes&&Object.keys(g.morphAttributes).length) return 0;
  if(!ms.every(BUILTIN)) return 0;
  if(o.frustumCulled===false&&ms.some(OWNBC)) return 0;   /* (culling off and a shader of its own: it may draw its points elsewhere) */
  return 1; }
function scan(scene){ nScan++; const RL=[]; GRD.length=0; SCL.length=0; SCS.length=0; SCA.length=0; scene.traverse(o=>{ if(o.userData.mxSplit) return; if(o.userData.mxEach) o.userData.mxEach.seen=nScan;
    if(o.isMesh){ SCA.push(o); if(o.userData.mxGround) GRD.push(o); if(LANDS.has(o)) SCL.push(o); else if(o.material&&!Array.isArray(o.material)&&o.material.defines&&o.material.defines.MX_START!==undefined&&o.geometry&&o.geometry.index&&o.geometry.attributes.aDir&&o.parent) SCS.push(o); }
    if(o.isMesh&&!o.userData.mxRuns){ if(runOk(o)) RL.push(o); if(o.material&&o.material.transparent){ let R=null; for(const q of RING) if(q.o===o) R=q; if(R) R.seen=nScan; else { R=ringOf(o); if(R) RING.push(R); } } }
    if(CEM.has(o)) { const c=CEM.get(o); if(c) c.seen=nScan; return; } const k=kindOf(o); if(!k){ CEM.set(o,null); return; }
    const c={o:o,k:k,B:null,M:new Float64Array(16).fill(NaN),v:-1,moves:0,dead:false,seen:nScan}; CEM.set(o,c); CE.push(c); });
  for(let i=CE.length-1;i>=0;i--) if(CE[i].seen!==nScan){ CEM.delete(CE[i].o); CE.splice(i,1); }
  for(let i=SPECIAL.length-1;i>=0;i--) if(nScan-SPECIAL[i].seen>10){ delete SPECIAL[i].o.userData.mxEach; SPECIAL.splice(i,1); }
  runsScan(RL); for(let i=RING.length-1;i>=0;i--) if(RING[i].seen!==nScan){ ringUse(RING[i],false); RING.splice(i,1); } startsScan(); }   /* (a world that is gone: its things go too) */
/* instanced things tested one by one: the riders' floating tags (pulled up to 1.8 m toward the lens), the loose plates and fenders, the glow sprites */
const SPECIAL=[];
export function cullEach(mesh,test){ if(mesh.userData.mxEach) return mesh; const e={o:mesh,t:test,seen:nScan}; mesh.userData.mxEach=e; SPECIAL.push(e); return mesh; }
export function instancesIn(mesh,rad,pull){ const A=mesh.instanceMatrix.array, n=mesh.count;
  for(let i=0;i<n;i++){ const o=i*16, s=Math.hypot(A[o],A[o+1],A[o+2]); if(!(s>1e-6)) continue; if(!ballOut(A[o+12],A[o+13],A[o+14],s*rad+pull)) return true; } return false; }
function hideOut(scene,cam,r){
  if(nScan===0||(++scanN%30)===0) scan(scene);
  planesOf(cam); const shadows=r.shadowMap&&r.shadowMap.enabled;
  for(let i=0;i<CE.length;i++){ const c=CE[i], o=c.o; if(c.dead||!o.visible||shadows&&o.castShadow) continue;
    if(changed(c)){ if(c.B&&++c.moves>8){ c.dead=true; c.B=null; continue; } c.B=c.k===3?cardBoxes(o):meshBoxes(o,c.k===2,c.k===1?1.5:0.5); }
    const B=c.B; if(!B) continue; let out=true; for(let b=0;b<B.length;b+=6) if(!boxOut(B,b)){ out=false; break; }
    if(out){ o.visible=false; HID[nHid++]=o; } }
  for(let i=0;i<SPECIAL.length;i++){ const s=SPECIAL[i], o=s.o; if(!o.visible||!o.parent||shadows&&o.castShadow) continue; if(!s.t(o)){ o.visible=false; HID[nHid++]=o; } } }
export function frameCull(scene){ if(!scene||scene.userData.mxFrameCull) return; scene.userData.mxFrameCull=true;
  const b0=scene.onBeforeRender, a0=scene.onAfterRender;
  scene.onBeforeRender=function(r,s,cam){ if(b0) b0.apply(this,arguments); if(cam&&cam.isPerspectiveCamera){ const off=cullOff(); backsFrame(cam,off); if(!off){ hideOut(s,cam,r); runsFrame(cam); startsFrame(cam); groundFrame(); } ringFrame(cam,off); } };
  scene.onAfterRender=function(){ for(let i=0;i<nHid;i++){ HID[i].visible=true; HID[i]=null; } nHid=0; runsAfter(); ringAfter(); backsAfter(); startsAfter(); groundAfter(); if(a0) a0.apply(this,arguments); }; }
/* a glow sprite: a square of side s round its point, pulled toward the lens by up to 2 m (a big one slides along its line of sight: as big on the screen) (r3d-stadium-bowl.js);
   a beam or a line of step lights (kind 2, 5): along column 1 from its point, s wide; a section of seats where phones flash (aAmp below 0): columns 0 and 1 span it from its corner, column 2 = the flash */
function glowIn(m){ const A=m.instanceMatrix.array, K=m.geometry.attributes.aKind, P=m.geometry.attributes.aAmp, n=m.count; if(!K) return true; const k=K.array, a=P?P.array:null;
  for(let i=0;i<n;i++){ const o=i*16, s=Math.hypot(A[o],A[o+1],A[o+2]);
    if(a&&a[i]<0){ const ux=A[o]+A[o+4], uy=A[o+1]+A[o+5], uz=A[o+2]+A[o+6], wx=A[o]-A[o+4], wy=A[o+1]-A[o+5], wz=A[o+2]-A[o+6];
      if(!ballOut(A[o+12]+ux*0.5,A[o+13]+uy*0.5,A[o+14]+uz*0.5,Math.max(Math.hypot(ux,uy,uz),Math.hypot(wx,wy,wz))*0.5+Math.hypot(A[o+8],A[o+9],A[o+10])*0.9+0.5)) return true; }
    else if(k[i]>1.5&&k[i]<2.5||k[i]>4.5){ const ax=A[o+4], ay=A[o+5], az=A[o+6]; if(!ballOut(A[o+12]+ax*0.5,A[o+13]+ay*0.5,A[o+14]+az*0.5,Math.hypot(ax,ay,az)*0.5+s+1)) return true; }
    else if(!ballOut(A[o+12],A[o+13],A[o+14],s*0.75+Math.min(s*0.35,2)+(s>=12?Math.min(s*0.12,9):0)+0.5)) return true; }
  return false; }
export function cullStats(){ let b=0; for(const c of CE) b+=c.B?c.B.length/6:0; return {meshes:CE.length,boxes:b,each:SPECIAL.length,runs:RUNS.map(R=>R.P.length),rings:RING.length,backs:BACKS.map(B=>[B.use,B.b.geometry.index.count/3,Math.round(B.r)]),starts:SPL.map(E=>[E.use,E.pre.length,E.i.geometry.index.count/3,E.r.geometry.index.count/3]),ground:GRD.length}; }
/* ---- CARDS NEAR FIRST (the Fire TV budget, step 5): the trees are thousands of cards in one draw call, in the order they were planted, so a far card is painted before the near
   one that hides it (mx-2025 round 7 at 14 s: 340k points shaded for the 55k that stay). The mesh draws them nearest first instead: a card behind a nearer one fails the depth test.
   The owner's attributes stay as they are (it writes them by index: which tree a shot hides, its tint); the mesh draws copies in that order, gathered again when the lens has moved
   20 m or the owner has changed one (its version). A card's blending replaces and its alpha is only its coverage: the nearest covered sample wins in any order, the picture is the
   same. Off for a test (cullOff): the owner's own attributes, in their own order. Nothing allocated per picture. */
export function nearFirst(mesh){ const g=mesh&&mesh.geometry; if(!g||!g.isInstancedBufferGeometry||!g.attributes.aP||mesh.userData.mxNear) return mesh; mesh.userData.mxNear=true;
  const names=[], src=[], dst=[];
  for(const k in g.attributes){ const a=g.attributes[k]; if(!a.isInstancedBufferAttribute||a.meshPerAttribute!==1||a.isInterleavedBufferAttribute) continue;
    const c=new THREE.InstancedBufferAttribute(new a.array.constructor(a.array.length),a.itemSize,a.normalized,1); c.setUsage(THREE.DynamicDrawUsage); names.push(k); src.push(a); dst.push(c); }
  const P=g.attributes.aP, n=P.count, ord=new Uint32Array(n), key=new Uint16Array(n), NB=1024, cnt=new Uint32Array(NB+1), ver=new Int32Array(src.length).fill(-1), at=new THREE.Vector3(1e9,0,0); let sw=false;
  const swap=on=>{ if(on===sw) return; for(let j=0;j<names.length;j++) g.setAttribute(names[j],on?dst[j]:src[j]); sw=on; if(!on) at.set(1e9,0,0); };
  const gather=j=>{ const S=src[j].array, D=dst[j].array, s=src[j].itemSize; for(let q=0;q<n;q++){ const i=ord[q]*s, o=q*s; for(let c=0;c<s;c++) D[o+c]=S[i+c]; } dst[j].needsUpdate=true; ver[j]=src[j].version; };
  const ob=mesh.onBeforeRender;
  mesh.onBeforeRender=function(r,s,cam){
    if(cam&&cam.isPerspectiveCamera){
      if(cullOff()) swap(false);
      else { const e=cam.matrixWorld.elements, x=e[12], y=e[13], z=e[14];
        if(!sw||(x-at.x)*(x-at.x)+(y-at.y)*(y-at.y)+(z-at.z)*(z-at.z)>400){
          const A=P.array, m=Math.min(n,g.instanceCount==null||g.instanceCount===Infinity?n:g.instanceCount|0); cnt.fill(0);   /* (only the cards the owner draws are sorted; the rest keep their places) */
          for(let i=0;i<m;i++){ const dx=A[i*4]-x, dy=A[i*4+1]+A[i*4+3]*0.5-y, dz=A[i*4+2]-z; let b=Math.sqrt(Math.sqrt(dx*dx+dy*dy+dz*dz))*16; b=b>NB-1?NB-1:b|0; key[i]=b; cnt[b+1]++; }   /* (0.4 m apart at 10 m, 4 m at 1 km) */
          for(let b=0;b<NB;b++) cnt[b+1]+=cnt[b];
          for(let i=0;i<m;i++) ord[cnt[key[i]]++]=i; for(let i=m;i<n;i++) ord[i]=i;
          for(let j=0;j<names.length;j++) gather(j); swap(true); at.set(x,y,z); }
        else for(let j=0;j<names.length;j++) if(src[j].version!==ver[j]) gather(j); } }
    if(ob) ob.apply(this,arguments); };
  return mesh; }
/* ---- RUNS (the Fire TV budget, draw calls): the track is one mesh cut in pieces that share its vertices and its material, each with its own culling sphere (r3d-track.js pieces(),
   brief 93), one draw call each. The pieces in view that follow each other on the lap are drawn as one call instead: one index buffer holds every piece's triangles in their own order,
   a run is a range of it. Opaque and depth-tested, the pieces make the same picture in any order; the runs are drawn nearest first, as the pieces were. Found by the scan (meshes on
   one parent that share their vertices and material, plain: no hook, no groups, no shadow cast); off for a test (cullOff): the pieces themselves. */
const RUNS=[], RUNK=new Map(), BR0=THREE.Object3D.prototype.onBeforeRender, AR0=THREE.Object3D.prototype.onAfterRender, _bx=new THREE.Box3(), _bv=new THREE.Vector3();
function runOk(o){ const g=o.geometry, m=o.material; if(!o.isMesh||o.isInstancedMesh||o.isSkinnedMesh||o.isBatchedMesh||o.children.length||!o.frustumCulled||o.castShadow||!g||!g.index||g.isInstancedBufferGeometry||!m||Array.isArray(m)||m.transparent) return false;
  if(g.groups.length||g.drawRange.start!==0||g.drawRange.count!==Infinity||!g.boundingSphere||o.onBeforeRender!==BR0||o.onAfterRender!==AR0||(o.parent&&o.parent.isLOD)) return false;
  for(const k in g.morphAttributes) return false; return true; }
function sameRun(a,o){ const g=a.geometry, h=o.geometry; if(o.material!==a.material||o.parent!==a.parent||o.renderOrder!==a.renderOrder||o.layers.mask!==a.layers.mask||o.receiveShadow!==a.receiveShadow||!o.matrixWorld.equals(a.matrixWorld)) return false;
  let n=0; for(const k in g.attributes){ if(h.attributes[k]!==g.attributes[k]) return false; n++; } for(const k in h.attributes) n--; return n===0&&h.index.array.constructor===g.index.array.constructor; }
function makeRun(P){ const g0=P[0].geometry, C=g0.index.array.constructor, n=P.length; let t=0; for(const o of P) t+=o.geometry.index.array.length;
  const ix=new C(t), S=new Uint32Array(n), N=new Uint32Array(n), V=new Int32Array(n); t=0; _bx.makeEmpty();
  for(let i=0;i<n;i++){ const I=P[i].geometry.index, s=P[i].geometry.boundingSphere; ix.set(I.array,t); S[i]=t; N[i]=I.array.length; V[i]=I.version; t+=I.array.length;
    _bx.expandByPoint(_bv.set(s.center.x-s.radius,s.center.y-s.radius,s.center.z-s.radius)); _bx.expandByPoint(_bv.set(s.center.x+s.radius,s.center.y+s.radius,s.center.z+s.radius)); }
  const g=new THREE.BufferGeometry(); for(const k in g0.attributes) g.setAttribute(k,g0.attributes[k]); g.setIndex(new THREE.BufferAttribute(ix,1)); g.boundingSphere=_bx.getBoundingSphere(new THREE.Sphere());
  const o=P[0], me=new THREE.Mesh(g,[o.material]); me.name="mx-runs"; me.frustumCulled=false; me.visible=false; me.renderOrder=o.renderOrder; me.receiveShadow=o.receiveShadow; me.castShadow=false; me.layers.mask=o.layers.mask;
  me.matrixAutoUpdate=false; me.matrix.copy(o.matrix); me.matrixWorld.copy(o.matrixWorld); me.userData.mxRuns=true; o.parent.add(me);
  const GA=[]; for(let i=0;i<n;i++) GA.push({start:0,count:0,materialIndex:0});
  return {P:P,me:me,S:S,N:N,V:V,GA:GA,d:new Float64Array(n),q:new Int32Array(n),seen:nScan}; }
function dropRun(R){ const i=RUNS.indexOf(R); if(i>=0) RUNS.splice(i,1); RUNK.delete(R.P[0].geometry.attributes.position); const g=R.me.geometry; if(R.me.parent) R.me.parent.remove(R.me);
  for(const k in R.P[0].geometry.attributes) g.deleteAttribute(k); g.dispose(); }   /* (the pieces' own vertices stay: only the run's index goes) */
function runsScan(L){ const by=new Map();
  for(const o of L){ const k=o.geometry.attributes.position; let a=by.get(k); if(!a){ a=[]; by.set(k,a); } a.push(o); }
  for(const [k,a] of by){ if(a.length<2) continue; let ok=true; for(let i=1;i<a.length&&ok;i++) ok=sameRun(a[0],a[i]); if(!ok) continue;
    let R=RUNK.get(k); if(R){ let same=R.P.length===a.length; for(let i=0;i<a.length&&same;i++) same=R.P[i]===a[i]&&R.V[i]===a[i].geometry.index.version; if(!same){ dropRun(R); R=null; } }
    if(!R){ R=makeRun(a); RUNK.set(k,R); RUNS.push(R); } R.seen=nScan; }
  for(let i=RUNS.length-1;i>=0;i--) if(RUNS[i].seen!==nScan) dropRun(RUNS[i]); }
function runsFrame(cam){ const F=viewFrustum(cam), e=cam.matrixWorld.elements, ex=e[12], ey=e[13], ez=e[14];
  for(let r=0;r<RUNS.length;r++){ const R=RUNS[r], P=R.P, g=R.me.geometry, G=g.groups; let k=0, last=-2;
    if(!R.me.parent) continue;
    for(let i=0;i<P.length;i++){ const o=P[i]; if(!o.visible||!o.layers.test(cam.layers)||!F.intersectsObject(o)) continue;
      const c=o.geometry.boundingSphere.center, d=(c.x-ex)*(c.x-ex)+(c.y-ey)*(c.y-ey)+(c.z-ez)*(c.z-ez);
      if(last===i-1&&k>0){ R.GA[R.q[k-1]].count+=R.N[i]; if(d<R.d[k-1]) R.d[k-1]=d; }
      else { const A=R.GA[k]; A.start=R.S[i]; A.count=R.N[i]; R.q[k]=k; R.d[k]=d; k++; }
      last=i; o.visible=false; HID[nHid++]=o; }
    for(let i=1;i<k;i++){ const qi=R.q[i], di=R.d[i]; let j=i-1; while(j>=0&&R.d[j]>di){ R.d[j+1]=R.d[j]; R.q[j+1]=R.q[j]; j--; } R.d[j+1]=di; R.q[j+1]=qi; }   /* (nearest run first) */
    G.length=0; for(let i=0;i<k;i++) G.push(R.GA[R.q[i]]); R.me.visible=k>0; } }
function runsAfter(){ for(let r=0;r<RUNS.length;r++) RUNS[r].me.visible=false; }
/* ---- ONE PASS FOR A SEE-THROUGH TWO-SIDED MESH (the Fire TV budget, draw calls): three.js draws such a mesh twice, all its faces turned away from the lens first, then all
   that face it, each pass in the order of its triangles, so that a mesh that lies over itself blends in that order (the far country's painted ring and the haze band outdoors,
   the city behind the open end and its glass wall in a stadium: r3d-land.js, r3d-outdoor.js, r3d-stadium-view.js, r3d-stadium-bowl.js). The same order in ONE pass: its triangles
   are put in that order for the lens of the picture (which face looks at the lens: the side of its plane the lens is on, as the rasterizer finds it) and drawn with both sides on;
   the order is made again only when a face turns. Unlit meshes only (their colour does not depend on the side). Off for a test (cullOff): the owner's own index, two passes. */
const RING=[], _mi=new THREE.Matrix4(), _ev=new THREE.Vector3();
function ringOf(o){ const m=o.material, g=o.geometry; if(!o.isMesh||o.isInstancedMesh||o.isSkinnedMesh||Array.isArray(m)||!m||!m.isMeshBasicMaterial||!m.transparent||m.side!==THREE.DoubleSide||m.forceSinglePass) return null;
  if(!g||g.isInstancedBufferGeometry||!g.index||!g.attributes.position||g.groups.length||g.drawRange.start!==0||g.drawRange.count!==Infinity||g.index.count>24576||g.attributes.position.isInterleavedBufferAttribute) return null;
  for(const k in g.morphAttributes) return null; const n=g.index.count/3|0;
  return {o:o,m:m,g:g,src:g.index,ix:new THREE.BufferAttribute(new (g.index.array.constructor)(g.index.array.length),1),f:new Uint8Array(n).fill(2),n:n,v:-1,on:false,seen:nScan}; }
function ringUse(R,on){ if(R.on===on) return; R.g.setIndex(on?R.ix:R.src); R.m.forceSinglePass=on; R.on=on; if(!on) R.v=-1; }
function ringFrame(cam,off){ const ce=cam.matrixWorld.elements;
  for(let r=0;r<RING.length;r++){ const R=RING[r], o=R.o; if(off||!o.visible){ ringUse(R,false); continue; }
    _ev.set(ce[12],ce[13],ce[14]).applyMatrix4(_mi.copy(o.matrixWorld).invert()); const ex=_ev.x, ey=_ev.y, ez=_ev.z, P=R.g.attributes.position.array, I=R.src.array, F=R.f, flip=o.matrixWorld.determinant()<0;
    let moved=R.v!==R.src.version, nb=0;
    for(let t=0;t<R.n;t++){ const a=I[t*3]*3, b=I[t*3+1]*3, c=I[t*3+2]*3, ax=P[a], ay=P[a+1], az=P[a+2], ux=P[b]-ax, uy=P[b+1]-ay, uz=P[b+2]-az, vx=P[c]-ax, vy=P[c+1]-ay, vz=P[c+2]-az;
      const s=(uy*vz-uz*vy)*(ex-ax)+(uz*vx-ux*vz)*(ey-ay)+(ux*vy-uy*vx)*(ez-az), fr=(s>0)!==flip?1:0; if(F[t]!==fr){ F[t]=fr; moved=true; } if(!fr) nb++; }
    if(moved){ const D=R.ix.array; let q=0, w=nb*3; for(let t=0;t<R.n;t++){ const o3=t*3; if(F[t]){ D[w]=I[o3]; D[w+1]=I[o3+1]; D[w+2]=I[o3+2]; w+=3; } else { D[q]=I[o3]; D[q+1]=I[o3+1]; D[q+2]=I[o3+2]; q+=3; } }
      R.ix.needsUpdate=true; R.v=R.src.version; }
    ringUse(R,true); } }
function ringAfter(){}
/* ---- THE BACK OF THE STANDS AFTER THE SEATS (the Fire TV budget, painted twice): the stand frame (r3d-stadium-bowl.js) is drawn before the seat rows, which are drawn last on
   purpose (their points are the dearest of the picture); so the whole back of the stands, the slope from the top edge down to the ground behind them, was painted and then hidden
   by the rows: 150k points in a frame of sx-2025 round 4. For a lens inside the bowl the back lies behind the rows wherever they meet: drawn right after them instead, the depth test
   leaves out what they hide and keeps what shows (through a gap). The back = the frame's triangles whose middle lies beyond the outer edge of the rows at that angle, below their
   top and higher than 4.5 m (the exit tunnel and anything a shadow can fall on keep their place). A lens outside the bowl, or the test switch: the frame as it was. */
const BACKS=[];
export function backLast(mesh,root){ try{ const g=mesh&&mesh.geometry, A=g&&g.index&&g.index.array, P=g&&g.attributes.position; if(!A||!P||!root) return mesh;
  const RW=[]; root.traverse(q=>{ if(q.name==="mx-stand-rows"&&q.isMesh&&q.geometry&&q.geometry.attributes.position) RW.push(q); }); if(!RW.length) return mesh;
  root.updateMatrixWorld(true); mesh.updateMatrix(); const v=new THREE.Vector3(), MW=mesh.matrix, RI=new THREE.Matrix4().copy(root.matrixWorld).invert(), RM=new THREE.Matrix4(); let x0=1e9, x1=-1e9, z0=1e9, z1=-1e9;   /* (all in the root's own space: the frame is not in it yet) */
  for(let i=0;i<P.count;i++){ v.fromBufferAttribute(P,i).applyMatrix4(MW); if(v.x<x0) x0=v.x; if(v.x>x1) x1=v.x; if(v.z<z0) z0=v.z; if(v.z>z1) z1=v.z; }
  const cx=(x0+x1)/2, cz=(z0+z1)/2, NB=72, RR=new Float32Array(NB), YT=new Float32Array(NB).fill(-1e9), bin=(x,z)=>{ const b=Math.floor((Math.atan2(z-cz,x-cx)+Math.PI)/(2*Math.PI)*NB); return b<0?0:b>=NB?NB-1:b; };
  let ro=-1e9; for(const rw of RW){ ro=Math.max(ro,rw.renderOrder); const p=rw.geometry.attributes.position; RM.multiplyMatrices(RI,rw.matrixWorld); for(let i=0;i<p.count;i++){ v.fromBufferAttribute(p,i).applyMatrix4(RM); const b=bin(v.x,v.z), r=Math.hypot(v.x-cx,v.z-cz); if(r>RR[b]) RR[b]=r; if(v.y>YT[b]) YT[b]=v.y; } }
  const bk=[], fr=[]; let rin=1e9;
  for(let t=0;t<A.length;t+=3){ let sx=0, sy=0, sz=0; for(let k=0;k<3;k++){ v.fromBufferAttribute(P,A[t+k]).applyMatrix4(MW); sx+=v.x/3; sy+=v.y/3; sz+=v.z/3; } const b=bin(sx,sz);
    const isB=RR[b]>0&&Math.hypot(sx-cx,sz-cz)>RR[b]+0.5&&sy<YT[b]-0.2&&sy>4.5; (isB?bk:fr).push(A[t],A[t+1],A[t+2]);
    if(isB) for(let k=0;k<3;k++){ v.fromBufferAttribute(P,A[t+k]).applyMatrix4(MW); rin=Math.min(rin,Math.hypot(v.x-cx,v.z-cz)); } }
  if(!bk.length) return mesh;
  const part=(arr,o)=>{ const h=new THREE.BufferGeometry(); for(const k in g.attributes) h.setAttribute(k,g.attributes[k]); h.setIndex(new THREE.BufferAttribute(new A.constructor(arr),1)); h.computeBoundingSphere();
    const m=new THREE.Mesh(h,mesh.material); m.renderOrder=o; m.visible=false; m.userData.mxRuns=true; m.position.copy(mesh.position); m.quaternion.copy(mesh.quaternion); m.scale.copy(mesh.scale); m.name="mx-stand-back"; root.add(m); return m; };
  BACKS.push({o:mesh,root:root,f:part(fr,mesh.renderOrder),b:part(bk,ro+0.5),cx:cx,cz:cz,r:rin-1,ov:true,use:false}); return mesh; }catch(e){ return mesh; } }
function backsFrame(cam,off){ const e=cam.matrixWorld.elements;
  for(let i=BACKS.length-1;i>=0;i--){ const B=BACKS[i]; if(!B.o.parent){ if(B.f.parent) B.f.parent.remove(B.f); if(B.b.parent) B.b.parent.remove(B.b); BACKS.splice(i,1); continue; }
    _ev.set(e[12],e[13],e[14]).applyMatrix4(_mi.copy(B.root.matrixWorld).invert()); const dx=_ev.x-B.cx, dz=_ev.z-B.cz; B.ov=B.o.visible; B.use=B.ov&&!off&&dx*dx+dz*dz<B.r*B.r; B.o.visible=B.ov&&!B.use; B.f.visible=B.b.visible=B.use; } }
function backsAfter(){ for(let i=0;i<BACKS.length;i++){ const B=BACKS[i]; B.o.visible=B.ov; B.f.visible=B.b.visible=false; } }
/* ---- THE GROUND AFTER WHAT STANDS ON IT (the Fire TV budget, painted twice): three.js draws the solid things of one renderOrder in the order their materials were made, and the
   stadium's floor (r3d-stadium-bowl.js), made early, was drawn before the start field, the gate and the stands that hide most of it: at the start 100k points were painted and then
   painted over. The floor lies under everything (under the deepest rut of the track): drawn after every other solid thing of its renderOrder, it is left out wherever they stand, and as
   nothing lies below it, nothing changes. groundLast(mesh) marks it (one line where it is made); its renderOrder is raised by a millionth during each picture and put back after. ---- */
const GRD=[], SCL=[], SCS=[], SCA=[], LANDS=new WeakSet();
export function groundLast(m){ if(m&&m.isMesh&&!m.userData.mxGround) m.userData.mxGround={base:m.renderOrder,set:NaN}; return m; }
function groundFrame(){ for(let i=0;i<GRD.length;i++){ const o=GRD[i], u=o.userData.mxGround; if(!u) continue; if(o.renderOrder!==u.set) u.base=o.renderOrder; u.set=u.base+1e-6; o.renderOrder=u.set; } }
function groundAfter(){ for(let i=0;i<GRD.length;i++){ const o=GRD[i], u=o.userData.mxGround; if(!u||o.renderOrder!==u.set) continue; o.renderOrder=u.base; u.set=u.base; } }
/* ---- THE START FIELD BEFORE THE LAND (the Fire TV budget, painted twice): outdoors the land is drawn before the start field that lies on it (r3d-track.js startMesh), so at the
   start the land under the whole field, 110k to 180k points, was painted and then painted over. The middle of the field (|aDir.w| <= 1, 2 cm above the land) is drawn right before
   the land instead, after everything that was drawn before the land (moved a millionth earlier with it); its rim, which runs under the land, keeps its place after the land, so
   where they cross, the points of equal depth go to the one drawn later, as before. One draw call more while the field is in view; the test switch: the field as it was. ---- */
const SPL=[], SPLM=new WeakMap();
function splitOf(o){ const g=o.geometry, A=g.index.array, D=g.attributes.aDir.array, inn=[], rim=[];
  for(let t=0;t+2<A.length;t+=3){ const ok=Math.abs(D[A[t]*4+3])<=1&&Math.abs(D[A[t+1]*4+3])<=1&&Math.abs(D[A[t+2]*4+3])<=1; (ok?inn:rim).push(A[t],A[t+1],A[t+2]); }
  if(!inn.length||!rim.length) return null; if(!g.boundingSphere) g.computeBoundingSphere();
  const part=arr=>{ const h=new THREE.BufferGeometry(); for(const k in g.attributes) h.setAttribute(k,g.attributes[k]); h.setIndex(new THREE.BufferAttribute(new A.constructor(arr),1)); h.boundingSphere=g.boundingSphere;
    const m=new THREE.Mesh(h,o.material); m.name="mx-start-part"; m.visible=false; m.matrixAutoUpdate=false; m.frustumCulled=false; m.userData.mxSplit=true; m.userData.mxRuns=true; o.parent.add(m); return m; };
  return {o:o,i:part(inn),r:part(rim),pre:[],ro:[],v:g.index.version,par:o.parent,use:false,seen:nScan}; }
function dropSplit(E){ const i=SPL.indexOf(E); if(i>=0) SPL.splice(i,1); SPLM.delete(E.o); for(const m of [E.i,E.r]){ if(m.parent) m.parent.remove(m); const h=m.geometry; for(const k in E.o.geometry.attributes) h.deleteAttribute(k); h.dispose(); } }
function opaqueIds(o,id){ const ms=o.material; let lo=0, hi=0, eq=0; const one=m=>{ if(!m||m.transparent||m.transmission>0) return; if(m.id<id) lo++; else if(m.id>id) hi++; else eq++; };
  if(Array.isArray(ms)) for(let k=0;k<ms.length;k++) one(ms[k]); else one(ms); return eq?3:lo&&hi?3:lo?1:hi?2:0; }   /* (1: all before, 2: all after, 0: none solid, 3: mixed or level: leave the field alone) */
function startsScan(){
  for(let s=0;s<SCS.length;s++){ const o=SCS[s]; let land=null; for(let l=0;l<SCL.length;l++){ const L=SCL[l]; if(L.renderOrder===o.renderOrder&&L.material&&!Array.isArray(L.material)&&!L.material.transparent&&L.material.id<o.material.id&&!o.material.transparent){ land=L; break; } }
    let E=SPLM.get(o); if(E&&(E.v!==o.geometry.index.version||E.par!==o.parent)){ dropSplit(E); E=null; } if(!land) continue;
    if(!E){ E=splitOf(o); if(!E){ SPLM.set(o,null); continue; } SPLM.set(o,E); SPL.push(E); }
    E.seen=nScan; E.pre.length=0; let bad=false; const id=land.material.id;
    const take=q=>{ if(q===o||q===land||q.renderOrder!==o.renderOrder||E.pre.indexOf(q)>=0) return; const k=opaqueIds(q,id); if(k===1) E.pre.push(q); else if(k===3) bad=true; };
    for(let a=0;a<SCA.length;a++) take(SCA[a]); for(let r=0;r<RUNS.length;r++) if(RUNS[r].me.parent) take(RUNS[r].me);
    if(bad) E.pre.length=0, E.seen=-1; }
  for(let i=SPL.length-1;i>=0;i--) if(SPL[i].seen!==nScan) dropSplit(SPL[i]); SCA.length=0; }
function startsFrame(cam){ const F=viewFrustum(cam);
  for(let i=0;i<SPL.length;i++){ const E=SPL[i], o=E.o; E.use=false; if(!o.visible||!o.parent||o.parent!==E.par||!o.layers.test(cam.layers)||!F.intersectsObject(o)) continue;
    E.use=true; o.visible=false; for(const m of [E.i,E.r]){ m.matrix.copy(o.matrix); m.matrixWorld.copy(o.matrixWorld); m.layers.mask=o.layers.mask; m.receiveShadow=o.receiveShadow; m.castShadow=o.castShadow; m.material=o.material; m.visible=true; }
    E.i.renderOrder=o.renderOrder-1e-6; E.r.renderOrder=o.renderOrder; for(let k=0;k<E.pre.length;k++){ E.ro[k]=E.pre[k].renderOrder; E.pre[k].renderOrder=E.ro[k]-2e-6; } } }
function startsAfter(){ for(let i=0;i<SPL.length;i++){ const E=SPL[i]; if(!E.use) continue; E.use=false; E.o.visible=true; E.i.visible=E.r.visible=false; for(let k=0;k<E.pre.length;k++) E.pre[k].renderOrder=E.ro[k]; } }
