/* MOTOCROSS WAR 3D — MEMORY (the CEO, 2026-12-26: "The entire app just shut off on the Fire Stick"; a Fire TV Stick 4K Max has 2 GB for everything and the system ends the
   app without a word when it takes too much). ONE job: everything the view made is given back when the view lets go of it. race3d.js calls into this file in a few
   lines (disposeTree, freeView); nothing here changes a picture.
   What it fixes (each one measured, see the numbers in the commit message):
   - disposeTree used to free the geometry, four texture slots and the material. It left the GPU buffers of every InstancedMesh (matrix and colour: about 16 buffers a race,
     riders / stands / crowd / clods), the textures of the other material slots and of uniform ARRAYS, the skeleton textures and the textures held in material.userData.keepMaps.
   - V.dispose freed the GPU side only: its visibilitychange listener kept the whole view (world, riders, particles, replay ring, canvases, typed arrays) alive for ever, so
     every phone that began and ended drawing cost the TV about 10 MB of typed arrays and canvases, 1.7 MB of heap and a listener, until the Stick was ended.
   Plain module (ES module like the rest of the view). */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;

/* EVERY texture a renderer has uploaded holds a 'dispose' listener of that renderer (three: initTexture). A texture that lives longer than a view (the page's caches: soil patches, gear, liveries,
   the camp and stadium sheets) therefore kept the dead renderer, and through its closures the whole dead view, for the page's life. We know who they are without walking anything: the
   listener is added through this one door. freeTextures() = dispose them all (their GPU copy goes, their listener goes, the image / data stays for the next view to upload again). */
const TREG=[]; let TPATCH=false;
function patchTexture(){
  if(TPATCH) return; TPATCH=true;
  const P=THREE.Texture.prototype, add=P.addEventListener;
  P.addEventListener=function(type,fn){ if(type==="dispose"&&!this.__mxReg){ this.__mxReg=true; if(typeof WeakRef!=="undefined") TREG.push(new WeakRef(this)); } return add.apply(this,arguments); };
}
patchTexture();
export function freeTextures(){
  let n=0; for(let i=0;i<TREG.length;i++){ const t=TREG[i].deref(); if(t){ t.__mxReg=false; try{ t.dispose(); n++; }catch(e){} } } TREG.length=0; return n;
}

/* how many views are alive on this page (a picture file's decoded image is let go only by the last one: a second view may still draw with it) */
let LIVE_VIEWS=0;
export function viewUp(){ return ++LIVE_VIEWS; }
export function viewDown(){ return LIVE_VIEWS=Math.max(0,LIVE_VIEWS-1); }
export function views(){ return LIVE_VIEWS; }

/* free one texture's GPU copy; a picture that came from a file (r3d-outdoor.js photo(): one texture for the page) also lets go of its decoded image, and asks for it again at the next world */
function freeTexture(t,keepImg){
  if(!t||!t.isTexture) return;
  try{ t.dispose(); }catch(e){}
  const u=t.userData;
  if(!keepImg&&u&&u.get&&u.cb&&t.image&&typeof HTMLImageElement!=="undefined"&&t.image instanceof HTMLImageElement){ t.image=null; u.ok=false; u.bad=true; }   /* (photo(): bad = "ask again at the next use": the file comes from the HTTP cache) */
}
function freeUniform(v,keepImg){
  if(!v) return;
  if(v.isTexture){ freeTexture(v,keepImg); return; }
  if(Array.isArray(v)){ for(let i=0;i<v.length;i++) if(v[i]&&v[i].isTexture) freeTexture(v[i],keepImg); }
}

/* the whole subtree: geometries, materials, every texture they hold, instance buffers, skeletons. `keepImg`: leave decoded pictures alone (a view that is only being rebuilt) */
export function disposeTree(root,keepImg){
  if(!root) return 0;
  const gs=new Set(), ms=new Set(); let n=0;
  root.traverse(o=>{
    if(o.isInstancedMesh){ try{ o.dispose(); n++; }catch(e){} }
    if(o.isSkinnedMesh&&o.skeleton&&o.skeleton.dispose){ try{ o.skeleton.dispose(); }catch(e){} }
    const g=o.geometry; if(g&&!gs.has(g)){ gs.add(g); try{ g.dispose(); n++; }catch(e){} }
    const m=o.material; if(!m) return;
    (Array.isArray(m)?m:[m]).forEach(x=>{
      if(!x||ms.has(x)) return; ms.add(x);
      for(const k in x){ const v=x[k]; if(v&&v.isTexture) freeTexture(v,keepImg); }
      if(x.uniforms) for(const k in x.uniforms){ const u=x.uniforms[k]; if(u) freeUniform(u.value,keepImg); }
      if(x.userData&&x.userData.keepMaps&&x.userData.keepList) x.userData.keepList.forEach(t=>freeTexture(t,keepImg));
      try{ x.dispose(); n++; }catch(e){}
    });
  });
  return n;
}

/* one view, all of it: the loop, the listeners, the GPU, and the references a closure would keep. parts = {stop, trees:[...], post:[fn,...], renderer, canvas, scene, off:[fn,...]} */
export function freeView(p){
  try{ if(p.stop) p.stop(); }catch(e){}
  (p.off||[]).forEach(f=>{ try{ f(); }catch(e){} });
  (p.trees||[]).forEach(t=>{ try{ disposeTree(t); }catch(e){} });
  try{ freeTextures(); }catch(e){}   /* (the page's long-lived textures let go of this renderer) */
  (p.post||[]).forEach(f=>{ try{ f(); }catch(e){} });
  try{ if(p.scene){ const kids=p.scene.children.slice(); kids.forEach(k=>p.scene.remove(k)); } }catch(e){}
  try{ if(p.renderer){ p.renderer.dispose(); p.renderer.renderLists&&p.renderer.renderLists.dispose(); } }catch(e){}
  try{ if(p.renderer) p.renderer.forceContextLoss(); }catch(e){}   /* (the chip gives the memory back at once and not when the browser gets round to it) */
  try{ if(p.canvas){ p.canvas.width=1; p.canvas.height=1; p.canvas.remove(); } }catch(e){}
}

/* the 2D canvases the view paints once-a-page atlases on and reads back are CPU canvases while a world is built (race3d.js, the warm notes): a small patch of getContext, ONCE per page.
   It lives here, outside every view: made inside create() its closure chained to that view's whole scope (world, look, caches, replay ring) and kept it for the page's life. */
export function patchGetContext(GL){
  const HC=GL.HTMLCanvasElement&&GL.HTMLCanvasElement.prototype;
  if(!HC||!HC.getContext||HC.getContext.__mxLive) return;
  const gc0=HC.getContext, gc=function(t,o){ if((GL.__mxWRF|0)>0&&!GL.__mxWRFdone&&t==="2d") o=Object.assign({willReadFrequently:true},o||{}); return gc0.call(this,t,o); };
  gc.__mxLive=true; HC.getContext=gc;
}
