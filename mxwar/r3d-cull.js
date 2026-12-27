/* MOTOCROSS WAR 3D — WHAT THE LENS CANNOT SEE IS NOT DRAWN (the Fire TV budget, 2026-12-27). The Fire TV stick cannot get faster: every triangle nobody sees and every pixel
   painted twice makes the race stutter. This file holds the view's own culling: the tests that three.js' own (one bounding sphere a mesh, the sphere of a whole stand or
   of all forty bikes) cannot make. Nothing here changes a look, a colour or a camera: a thing is left out of a picture only where no pixel of it could be in that picture.
   Exports: cullOff() (tests: window.__mxCullOff = 1 draws everything as before), viewFrustum(cam) -> the frustum of the camera as it is now (one object, made once),
   sphereOut(F, x, y, z, r) -> true if the sphere lies wholly outside F. Nothing is allocated per frame. */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;
const GL=typeof window!=="undefined"?window:globalThis;
/* the test switch: the same frozen picture drawn with and without the culling (the before / after proof) */
export function cullOff(){ return !!GL.__mxCullOff; }
const _F=new THREE.Frustum(), _M=new THREE.Matrix4();
/* the camera's frustum as the camera is NOW (its world matrix brought up to date by the caller) */
export function viewFrustum(cam){ _M.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse); _F.setFromProjectionMatrix(_M); return _F; }
/* a sphere wholly outside the frustum: behind one of its six planes by more than its radius */
export function sphereOut(F,x,y,z,r){ const P=F.planes; for(let k=0;k<6;k++){ const p=P[k], n=p.normal; if(n.x*x+n.y*y+n.z*z+p.constant<-r) return true; } return false; }
