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

