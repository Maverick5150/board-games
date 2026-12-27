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
   of less than half a level is rounded away. Each sprite is drawn only where it adds at least that: an octagon (6 triangles) round the circle where its soft light falls under half a
   level, and in it the fragments under that level are not painted (alpha test). The picture is the same to the last bit; the air under the roof was two whole screens of paint.
   The limit is worked out on the GPU once a sprite and a frame from the film's own curve (r3d-look.js FILM_FS) and the frame's exposure. uCut = 0 (the HDR chain, which keeps
   every fraction of a level): every sprite whole as before. ---- */
let GVS=null;
/* the octagon: apothem 0.5 (its corners on the quad's edges), uv = position + 0.5 as the plane's; a fan, counter-clockwise like the plane */
export function glowGeo(){ const t=Math.tan(Math.PI/8)*0.5, P=[0.5,t,0, t,0.5,0, -t,0.5,0, -0.5,t,0, -0.5,-t,0, -t,-0.5,0, t,-0.5,0, 0.5,-t,0], U=[];
  for(let k=0;k<8;k++) U.push(P[k*3]+0.5,P[k*3+1]+0.5);
  const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(P,3)); g.setAttribute("uv",new THREE.Float32BufferAttribute(U,2)); g.setIndex([0,1,2,0,2,3,0,3,4,0,4,5,0,5,6,0,6,7]); return g; }
export function glowUniforms(){ return {uCut:{value:0},uExp:{value:1},uVH:{value:540}}; }
/* the GLSL the vertex shader needs (declarations: before main) */
export function glowVS(){ if(GVS) return GVS;
  const film=FILM_FS.replace("CustomToneMapping","mxFilm").replace(/toneMappingExposure/g,"uExp");
  GVS=`uniform float uCut; uniform float uExp; uniform float uVH; varying float vAc;
#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
${film}
float mxS8(float x){ return x<=0.0031308?x*12.92:1.055*pow(x,0.41666)-0.055; }
float mxAdd(vec3 c,float a){ vec3 t=mxFilm(c*a); return max(mxS8(t.r),max(mxS8(t.g),mxS8(t.b)))*a; }   /* what a fragment of colour c * a and alpha a adds to the 8-bit frame (additive: src * alpha) */
/* the sprite's limit: vAc = the alpha under which it adds less than half a level (the texture's colour is at most white), returned: the radius (1 = the quad's edge) outside which no texel
   of the soft tile reaches vAc (its falloff 0.92 (1 - r)^1.9, a little over for its stops and its 8 bits, and the blur of the texture's filter at this size on the screen); 2 = the whole quad */
float mxGlowCut(vec3 col,float kind,float px){ vAc=0.0; if(uCut<0.5) return 2.0; const float T=0.45/255.0;
  if(mxAdd(col,1.0)<T){ vAc=2.0; return 0.0; }
  float lo=0.0, hi=1.0; for(int i=0;i<13;i++){ float m=0.5*(lo+hi); if(mxAdd(col,m)<T) lo=m; else hi=m; } vAc=lo;
  if(px<24.0||kind>1.5) return 2.0; if(kind>0.5) return 1.0;
  float r=lo>0.006?1.0-pow((lo-0.006)/0.92,1.0/1.9):1.0; return min(1.0,r+2.0*max(1.0,256.0/px)/128.0+2.0/px); }
/* the corner of the cut shape this vertex takes: the octagon scaled to the radius, or (2) the quad's own corner */
vec2 mxGlowAt(float rc){ return rc>1.5?sign(position.xy)*0.5:position.xy*rc; }`;
  return GVS; }
/* each frame: the exposure, the frame's height, and the cut where it is allowed (glowCutOn) and not switched off for a test (nothing allocated) */
const _vs=new THREE.Vector2();
export function glowFrame(m){ const ob=m.onBeforeRender; m.onBeforeRender=function(r,s,c,g,mt){ const u=mt.uniforms; if(u&&u.uExp){ u.uExp.value=r.toneMappingExposure; r.getDrawingBufferSize(_vs); u.uVH.value=_vs.y; u.uCut.value=m.userData.cutOn&&!cullOff()?1:0; } if(ob) ob.apply(this,arguments); }; return m; }

/* ---- THE GROUND NEAR FIRST (the outdoor land, r3d-out-meadow.js landMesh: one mesh of 24k triangles with the dearest shader of the frame). Its triangles were drawn in rows across the
   venue: from half the cameras the far hills first and the near ground over them, a pixel of ground shaded two and three times. Now they are drawn in order of their distance from the
   lens: the near ground hides the far, and the depth test skips it before its shader runs. The order is made again (a counting sort into 512 rings, nothing allocated) whenever the
   lens has gone 20 m from where the last one was made: a cut, a ride along the lap. Only the order of drawing changes; the picture is the same (measured: mx-2025 round 7 at 14 s,
   a fifth of all the paint of the frame). The shadow map's camera does not reorder it. ---- */
export function eyeOrder(mesh){ const g=mesh.geometry, I=g.index; if(!I||!g.attributes.position) return mesh;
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
