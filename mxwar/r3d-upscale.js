/* MOTOCROSS WAR 3D — THE SHARP UPSCALE (N3, 2026-12-27; the CEO: "it needs to be crystal clear, as close to 4K as we can get it").
   A Fire TV Stick 4K Max draws the race at 960x540 .. 1280x720 (what its GPU holds at 30 pictures a second) on a page that has 1920x1080 device pixels. Until now the canvas had the
   size of the picture and the browser stretched it over the screen with a plain bilinear filter: every edge two pixels wide, every number plate soft. Now the picture is drawn into
   an off-screen target of the ladder's size (4x multisampled) and ONE cheap pass puts it on a canvas of the full 1920x1080:
     1. an edge-friendly cubic filter (Catmull-Rom, five bilinear taps, the weights of Jimenez / MJP "Bicubic in 5 taps"), clamped to the four nearest source pixels so that it never rings;
     2. a contrast-adaptive sharpen of the result (the idea of AMD FidelityFX CAS, MIT licence: weights from the local minimum and maximum, nothing is sharpened that is already at an
        extreme, so no halos round the lamps and the white of a number plate): written here from the published idea, no code copied (mxwar/assets/LICENSES.md).
   The target holds the picture as the screen would get it (tone mapping and sRGB done by the materials, as on the canvas: the target is marked isXRRenderTarget, which makes three.js
   treat it like the screen), so the look is the lead's own look, only sharper. The TV glass (veil, vignette) is in the scene and is drawn into the target as before.
   What it costs: one full-screen pass at the OUTPUT size (13 texture reads a pixel) and the target's resolve; a resolution step of the quality ladder now only resizes the
   target, the canvas keeps its size (no new drawing buffer, no stall).
   createUpscaler(renderer, {maxW, samples}) -> UP: UP.on (enabled by the owner of the renderer), UP.active() (true when the picture is smaller than the screen), UP.sharp (0..1),
   UP.render(scene, cam), UP.bench(n) -> ms of the pass (GPU finished), UP.info(). It takes over renderer.setPixelRatio / setSize / getPixelRatio: the callers keep talking in
   the ladder's ratio; the canvas gets the output ratio. ES module. */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;
const GL=typeof window!=="undefined"?window:globalThis;

const VERT="varying vec2 vUv; void main(){ vUv=position.xy*0.5+0.5; gl_Position=vec4(position.xy,0.0,1.0); }";
const FRAG=`
precision highp float;
uniform sampler2D tSrc; uniform vec2 uSize; uniform vec2 uInv; uniform vec2 uOutInv; uniform float uSharp; uniform float uMode;
varying vec2 vUv;
vec3 tp(vec2 uv){ return texture2D(tSrc,uv).rgb; }
void main(){
  vec2 pos=vUv*uSize, tc=floor(pos-0.5)+0.5, f=pos-tc, f2=f*f, f3=f2*f;
  vec3 c;
  if(uMode<0.5){ c=tp(vUv); }                                                            /* 0: the plain bilinear stretch (what the browser did): for comparison */
  else {
    vec2 w0=f2-0.5*(f3+f), w1=1.5*f3-2.5*f2+1.0, w3=0.5*(f3-f2), w2=1.0-w0-w1-w3;       /* Catmull-Rom */
    vec2 w12=w1+w2, tc12=(tc+w2/w12)*uInv, tc0=(tc-1.0)*uInv, tc3=(tc+2.0)*uInv;
    float k0=w12.x*w0.y, k1=w0.x*w12.y, k2=w12.x*w12.y, k3=w3.x*w12.y, k4=w12.x*w3.y;
    c=(tp(vec2(tc12.x,tc0.y))*k0+tp(vec2(tc0.x,tc12.y))*k1+tp(tc12)*k2+tp(vec2(tc3.x,tc12.y))*k3+tp(vec2(tc12.x,tc3.y))*k4)/(k0+k1+k2+k3+k4);
    ivec2 mx=ivec2(uSize)-1, i0=ivec2(tc-0.5);                                           /* never rings: held to the four source pixels nearest to this one */
    vec3 a=texelFetch(tSrc,clamp(i0,ivec2(0),mx),0).rgb, b=texelFetch(tSrc,clamp(i0+ivec2(1,0),ivec2(0),mx),0).rgb, d=texelFetch(tSrc,clamp(i0+ivec2(0,1),ivec2(0),mx),0).rgb, e=texelFetch(tSrc,clamp(i0+ivec2(1,1),ivec2(0),mx),0).rgb;
    c=clamp(c,min(min(a,b),min(d,e)),max(max(a,b),max(d,e)));
    if(uMode>1.5){                                                                        /* 2: and sharpened (contrast adaptive) */
      vec3 n1=tp(vUv+vec2(uOutInv.x,0.0)), n2=tp(vUv-vec2(uOutInv.x,0.0)), n3=tp(vUv+vec2(0.0,uOutInv.y)), n4=tp(vUv-vec2(0.0,uOutInv.y));
      vec3 mn=min(min(min(n1,n2),min(n3,n4)),c), mxx=max(max(max(n1,n2),max(n3,n4)),c);
      vec3 amp=sqrt(clamp(min(mn,1.0-mxx)/max(mxx,vec3(0.02)),0.0,1.0));
      vec3 w=amp*(-1.0/mix(8.0,5.0,uSharp));
      c=clamp((c+(n1+n2+n3+n4)*w)/(1.0+4.0*w),0.0,1.0);
    }
  }
  gl_FragColor=vec4(c,1.0);
}`;

export function createUpscaler(renderer,o){
  o=o||{};
  const UP={on:false,sharp:o.sharp!=null?o.sharp:0.55,mode:2,samples:o.samples!=null?o.samples:4,maxW:o.maxW||1920,ok:false,frames:0,rt:null,note:""};
  UP.ok=!!(renderer.capabilities&&renderer.capabilities.isWebGL2);
  if(!UP.ok){ UP.note="no WebGL2"; UP.active=()=>false; UP.render=(s,c)=>renderer.render(s,c); UP.info=()=>({ok:false,note:UP.note}); return UP; }
  const cv=renderer.domElement, gl=renderer.getContext();
  const origSPR=renderer.setPixelRatio.bind(renderer), origSS=renderer.setSize.bind(renderer);
  let ip=renderer.getPixelRatio(), W=0, H=0, busy=0, curPR=ip, rt=null, rw=0, rh=0;
  /* the pass: one triangle over the whole screen */
  const geo=new THREE.BufferGeometry(); geo.setAttribute("position",new THREE.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));
  const mat=new THREE.ShaderMaterial({vertexShader:VERT,fragmentShader:FRAG,depthTest:false,depthWrite:false,toneMapped:false,blending:THREE.NoBlending,
    uniforms:{tSrc:{value:null},uSize:{value:new THREE.Vector2(1,1)},uInv:{value:new THREE.Vector2(1,1)},uOutInv:{value:new THREE.Vector2(1,1)},uSharp:{value:UP.sharp},uMode:{value:2}}});
  const mesh=new THREE.Mesh(geo,mat); mesh.frustumCulled=false; const ps=new THREE.Scene(); ps.add(mesh); const pc=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
  function outPR(){ const d=GL.devicePixelRatio||1; return Math.max(1,Math.min(d,UP.maxW/Math.max(1,W))); }
  function act(){ return UP.on&&W>0&&ip<outPR()*0.97; }
  UP.active=act;
  function target(){
    const w=Math.max(1,Math.round(W*ip)), h=Math.max(1,Math.round(H*ip));
    if(rt&&w===rw&&h===rh) return rt;
    if(!rt){
      rt=new THREE.WebGLRenderTarget(w,h,{type:THREE.UnsignedByteType,format:THREE.RGBAFormat,depthBuffer:true,stencilBuffer:false,samples:UP.samples,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,generateMipmaps:false});
      rt.texture.colorSpace=THREE.NoColorSpace; rt.isXRRenderTarget=true;   /* (treated like the screen: tone mapping and the colour space are done by the materials; stored as plain RGBA8, no second encoding by the hardware) */
      UP.rt=rt;
    } else rt.setSize(w,h);
    rw=w; rh=h; return rt;
  }
  /* the canvas follows the OUTPUT ratio while the picture is smaller than the screen, else the ratio of the picture itself; a call that changes nothing for the canvas is not passed on
     (setting a canvas size, even to the same number, throws its buffer away) */
  function apply(){
    if(!(W>0)) return;
    const a=act(), want=a?outPR():ip, cw=Math.floor(W*want), ch=Math.floor(H*want);
    if(a) target();
    if(cw!==cv.width||ch!==cv.height||Math.abs(want-curPR)>1e-4){ busy++; try{ origSPR(want); origSS(W,H,false); } finally { busy--; } curPR=want; }
  }
  renderer.getPixelRatio=()=>ip;
  renderer.setPixelRatio=function(p){ if(p===undefined) return; ip=p; if(W>0) apply(); else { busy++; try{ origSPR(p); } finally { busy--; } curPR=p; } };
  renderer.setSize=function(w,h,u){ if(busy) return origSS(w,h,u); W=w; H=h; apply(); };
  UP.setOn=function(on){ on=!!on; if(on===UP.on) return; UP.on=on; apply(); };
  UP.resync=apply;
  /* one frame: the scene into the target, then the pass onto the canvas */
  UP.render=function(sc,cam){
    const t=target(); UP.frames++;
    t.texture.colorSpace=THREE.NoColorSpace; renderer.setRenderTarget(t); t.texture.colorSpace=THREE.SRGBColorSpace;   /* (allocated plain, drawn as the screen: the three.js programs read this flag when they are made) */
    renderer.render(sc,cam);
    renderer.setRenderTarget(null);
    pass(t);
  };
  function pass(t){
    const u=mat.uniforms; u.tSrc.value=t.texture; u.uSize.value.set(rw,rh); u.uInv.value.set(1/rw,1/rh); u.uOutInv.value.set(1/cv.width,1/cv.height); u.uSharp.value=UP.sharp; u.uMode.value=UP.mode;
    const ac=renderer.autoClear; renderer.autoClear=false; renderer.render(ps,pc); renderer.autoClear=ac;
  }
  /* tests: the cost of the pass alone (the target must have been drawn once): ms per pass with the GPU finished each time */
  UP.bench=function(n,mode){
    n=n||30; const m0=UP.mode; if(mode!=null) UP.mode=mode; const t=rt; if(!t){ UP.mode=m0; return -1; }
    renderer.setRenderTarget(null); pass(t); gl.finish(); const t0=performance.now(); for(let i=0;i<n;i++){ pass(t); gl.finish(); } const ms=(performance.now()-t0)/n; UP.mode=m0; return +ms.toFixed(3);
  };
  UP.info=function(){ return {ok:true,on:UP.on,active:act(),sharp:UP.sharp,mode:UP.mode,samples:UP.samples,inner:[rw,rh],canvas:[cv.width,cv.height],ip:+ip.toFixed(3),op:+outPR().toFixed(3),frames:UP.frames}; };
  UP.dispose=function(){ try{ if(rt) rt.dispose(); geo.dispose(); mat.dispose(); }catch(e){} renderer.setPixelRatio=origSPR; renderer.setSize=origSS; };
  return UP;
}
