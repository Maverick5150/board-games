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
   the ladder's ratio; the canvas gets the output ratio. ES module.
   THE SAFETY NET (coordinator, 2026-12-27: nobody has measured this on a real Fire TV Stick 4K Max, a tile-based PowerVR GE9215; the owner says motion is number 1, so the pass must never cost frames):
     UP.level is "full" (cubic + sharpen, 4x multisampled target, canvas up to 1920), "light" (one bilinear read + four neighbours for the sharpen, no multisampling, canvas up to 1280) or "off" (exactly the
     plain draw of build 137). UP.selfTest(scene, cam, {fake}) runs behind the loading screen, never in a race: it draws the real first frame the plain way and with the pass (a true sync by readPixels of
     one pixel), keeps "full" when the pass costs at most 2.5 ms more and the frame stays under 24 ms, else tries "light", else "off"; under 400 ms; the answer is kept in localStorage per GPU string and version.
     UP.request(level, why) switches at the START of the next drawn frame (the size change and the draw happen in one call: no black or stretched frame); UP.frame(scene, cam) is the one entry the look
     draws through: any failure (no WebGL2, an incomplete target, a lost context, an exception) switches to the plain way in the same frame. UP.status() -> {up:"on"|"light"|"off", upMs, why, ...}. */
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
  if(uMode<0.5||uMode>2.5){ c=tp(vUv); }                                                 /* 0: the plain bilinear stretch (what the browser did); 3: the same, then sharpened (the light version) */
  else {
    vec2 w0=f2-0.5*(f3+f), w1=1.5*f3-2.5*f2+1.0, w3=0.5*(f3-f2), w2=1.0-w0-w1-w3;       /* Catmull-Rom */
    vec2 w12=w1+w2, tc12=(tc+w2/w12)*uInv, tc0=(tc-1.0)*uInv, tc3=(tc+2.0)*uInv;
    float k0=w12.x*w0.y, k1=w0.x*w12.y, k2=w12.x*w12.y, k3=w3.x*w12.y, k4=w12.x*w3.y;
    c=(tp(vec2(tc12.x,tc0.y))*k0+tp(vec2(tc0.x,tc12.y))*k1+tp(tc12)*k2+tp(vec2(tc3.x,tc12.y))*k3+tp(vec2(tc12.x,tc3.y))*k4)/(k0+k1+k2+k3+k4);
    ivec2 mx=ivec2(uSize)-1, i0=ivec2(tc-0.5);                                           /* never rings: held to the four source pixels nearest to this one */
    vec3 a=texelFetch(tSrc,clamp(i0,ivec2(0),mx),0).rgb, b=texelFetch(tSrc,clamp(i0+ivec2(1,0),ivec2(0),mx),0).rgb, d=texelFetch(tSrc,clamp(i0+ivec2(0,1),ivec2(0),mx),0).rgb, e=texelFetch(tSrc,clamp(i0+ivec2(1,1),ivec2(0),mx),0).rgb;
    c=clamp(c,min(min(a,b),min(d,e)),max(max(a,b),max(d,e)));
  }
  if(uMode>1.5){                                                                          /* 2 and 3: sharpened (contrast adaptive) */
    vec3 n1=tp(vUv+vec2(uOutInv.x,0.0)), n2=tp(vUv-vec2(uOutInv.x,0.0)), n3=tp(vUv+vec2(0.0,uOutInv.y)), n4=tp(vUv-vec2(0.0,uOutInv.y));
    vec3 mn=min(min(min(n1,n2),min(n3,n4)),c), mxx=max(max(max(n1,n2),max(n3,n4)),c);
    vec3 amp=sqrt(clamp(min(mn,1.0-mxx)/max(mxx,vec3(0.02)),0.0,1.0));
    vec3 w=amp*(-1.0/mix(8.0,5.0,uSharp));
    c=clamp((c+(n1+n2+n3+n4)*w)/(1.0+4.0*w),0.0,1.0);
  }
  gl_FragColor=vec4(c,1.0);
}`;

const realNow=(GL.Performance&&GL.Performance.prototype&&GL.Performance.prototype.now&&GL.performance)?()=>GL.Performance.prototype.now.call(GL.performance):()=>Date.now();
export const UP_VERSION="n3-up-1";   /* bump when the pass or the test changes: the stored answers of a device are asked again */
const STORE="mxwar.up.v1";   /* the limits of the self-test: at most 2.5 ms extra, the frame under 24 ms, the whole test under 400 ms (UP.lim; ?uplim=extra,frame,budget lets a test on a slow laptop use other ones) */
const LEVELS={full:{samples:4,mode:2,maxW:1920},light:{samples:0,mode:3,maxW:1280}};
/* the answer a device gave on this GPU in this version (null = never asked) */
export function readUpStore(gpu){ try{ const j=JSON.parse(GL.localStorage.getItem(STORE)||"null"); return (j&&gpu&&j.gpu===gpu&&j.ver===UP_VERSION&&(LEVELS[j.level]||j.level==="off"))?j:null; }catch(e){ return null; } }

export function createUpscaler(renderer,o){
  o=o||{};
  const UP={on:false,tierOK:false,level:"off",forced:false,failed:"",why:"",upMs:0,tested:null,fake:o.fake||0,fakeLight:o.fakeLight||0,fromStore:false,lim:{extra:2.5,frame:24,budget:400},failNext:0,modeForce:null,gpu:o.gpu||"",
    sharp:o.sharp!=null?o.sharp:0.55,mode:2,samples:4,maxW:1920,ok:false,frames:0,rt:null,note:""};
  UP.ok=!!(renderer.capabilities&&renderer.capabilities.isWebGL2);
  if(!UP.ok){ UP.note="no WebGL2"; UP.why=UP.note; UP.active=()=>false; UP.render=(s,c)=>renderer.render(s,c); UP.frame=UP.render; UP.request=()=>{}; UP.setOn=()=>{}; UP.setLevel=()=>{}; UP.selfTest=()=>({ran:false,level:"off",why:UP.note});
    UP.status=()=>({up:"off",upMs:0,why:UP.note}); UP.info=()=>({ok:false,note:UP.note}); return UP; }
  const cv=renderer.domElement, gl=renderer.getContext();
  const origSPR=renderer.setPixelRatio.bind(renderer), origSS=renderer.setSize.bind(renderer);
  let ip=renderer.getPixelRatio(), W=0, H=0, busy=0, curPR=ip, rt=null, rw=0, rh=0, pend=null, fbOK=false;
  /* the pass: one triangle over the whole screen */
  const geo=new THREE.BufferGeometry(); geo.setAttribute("position",new THREE.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));
  const mat=new THREE.ShaderMaterial({vertexShader:VERT,fragmentShader:FRAG,depthTest:false,depthWrite:false,toneMapped:false,blending:THREE.NoBlending,
    uniforms:{tSrc:{value:null},uSize:{value:new THREE.Vector2(1,1)},uInv:{value:new THREE.Vector2(1,1)},uOutInv:{value:new THREE.Vector2(1,1)},uSharp:{value:UP.sharp},uMode:{value:2}}});
  const mesh=new THREE.Mesh(geo,mat); mesh.frustumCulled=false; const ps=new THREE.Scene(); ps.add(mesh); const pc=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
  function outPR(){ const d=GL.devicePixelRatio||1; return Math.max(1,Math.min(d,UP.maxW/Math.max(1,W))); }
  function act(){ return UP.on&&W>0&&ip<outPR()*0.97; }
  UP.active=act;
  function killRT(){ if(rt){ try{ rt.dispose(); }catch(e){} rt=null; UP.rt=null; rw=rh=0; } }
  function target(){
    const w=Math.max(1,Math.round(W*ip)), h=Math.max(1,Math.round(H*ip));
    if(rt&&w===rw&&h===rh) return rt;
    if(!rt){
      rt=new THREE.WebGLRenderTarget(w,h,{type:THREE.UnsignedByteType,format:THREE.RGBAFormat,depthBuffer:true,stencilBuffer:false,samples:UP.samples,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,generateMipmaps:false});
      rt.texture.colorSpace=THREE.NoColorSpace; rt.isXRRenderTarget=true;   /* (treated like the screen: tone mapping and the colour space are done by the materials; stored as plain RGBA8, no second encoding by the hardware) */
      UP.rt=rt;
    } else rt.setSize(w,h);
    rw=w; rh=h; fbOK=false; return rt;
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
  UP.setOn=function(on){ on=!!on; UP.tierOK=on; const e=on&&UP.level!=="off"&&!UP.failed; if(e===UP.on) return; UP.on=e; apply(); };   /* the tier says whether it may (no post chain) */
  /* the level NOW (the size change is made here: call it where a draw follows at once, or in a test) */
  function setLevelNow(l,why){
    const c=LEVELS[l]; UP.level=c?l:"off"; if(why) UP.why=why;
    if(c){ if(UP.samples!==c.samples){ UP.samples=c.samples; killRT(); } UP.mode=c.mode; UP.maxW=c.maxW; }
    UP.on=UP.tierOK&&UP.level!=="off"&&!UP.failed; apply();
  }
  UP.setLevel=setLevelNow;
  /* the switch a race asks for: it happens at the start of the next frame that is drawn (UP.frame), so the new canvas size and the picture are made in one call: no black frame */
  /* a request to go OFF locks the pass for this visit: it never comes back (no flicker of sharpness); only the self-test at the gate and ?up=1 set a level without a lock */
  UP.lock=false;
  UP.request=function(l,why){ if(l==="off") UP.lock=true; else if(UP.lock) return; if(l===UP.level&&!pend) return; pend={l:l,why:why||""}; };
  /* THE STRICT WATCH (coordinator, 2026-12-27: nobody can measure a real stick here): in a race the pass stays on only if the measured frame cost WITH it (JavaScript + a true GPU finish, every 4th frame)
     is under 20 ms over the first 3 seconds of real racing; after that every second is a spell: a spell whose median cost is 20 ms or more (or whose frames run over 45 ms apart) is a slow one, and the
     second slow spell turns the pass off for good. Off is never undone in the same visit. */
  const WS={racing:false,t:0,verified:false,samples:[],spell:0,sT:0,sSamples:[],slowSpells:0,fr:0,gap:0,gapN:0,why:""}; UP.ws=WS; UP.racingFn=null; UP.watchMs=20;
  const med=a=>{ const s=a.slice().sort((x,y)=>x-y); return s[s.length>>1]; };
  UP.watch=function(dt,js){
    const r=UP.racingFn?UP.racingFn():false;
    if(!r){ WS.racing=false; return; }
    if(!WS.racing){ WS.racing=true; WS.t=0; WS.verified=false; WS.samples.length=0; WS.sT=0; WS.sSamples.length=0; WS.fr=0; WS.gap=0; WS.gapN=0; }
    if(!(UP.on&&act())||UP.level==="off") return;
    if(dt>0.5) return;   /* (a hitch, a tab wake-up: not a measure) */
    WS.t+=dt; WS.sT+=dt; WS.fr++; WS.gap+=dt; WS.gapN++;
    const every=WS.verified?10:4; let cost=-1;
    if(WS.fr%every===0){ try{ const t0=realNow(); gl.finish(); cost=(js||0)+(realNow()-t0); }catch(e){} }
    if(cost>=0){ if(WS.verified) WS.sSamples.push(cost); else WS.samples.push(cost); }
    if(!WS.verified){
      if(WS.t>=3){ const m=WS.samples.length>=4?med(WS.samples):-1;
        if(m>=0&&m<UP.watchMs){ WS.verified=true; WS.sT=0; WS.sSamples.length=0; WS.gap=0; WS.gapN=0; UP.why="verified in the race: "+m.toFixed(1)+" ms"; UP.upMs=+m.toFixed(1); }
        else{ WS.why="the first 3 s of racing cost "+(m<0?"too few samples":m.toFixed(1)+" ms")+" with the pass (limit "+UP.watchMs+" ms)"; UP.request("off",WS.why); }
      }
      return;
    }
    if(WS.sT>=1){ const m=WS.sSamples.length>=2?med(WS.sSamples):0, g=WS.gap/Math.max(1,WS.gapN)*1000; WS.sT=0; WS.sSamples.length=0; WS.gap=0; WS.gapN=0;
      if(m>=UP.watchMs||g>45){ WS.slowSpells++; if(WS.slowSpells>=2){ WS.why="two slow spells with the pass ("+m.toFixed(1)+" ms cost, "+g.toFixed(0)+" ms between frames)"; UP.request("off",WS.why); } } }
  };
  UP.resync=apply;
  function fail(why){ UP.failed=why; UP.why=why; UP.level="off"; UP.on=false; pend=null; try{ apply(); }catch(e){} }
  UP.fail=fail;
  const plain=(sc,cam)=>{ renderer.setRenderTarget(null); renderer.render(sc,cam); };
  /* one frame, the only entry the look draws through: any trouble is the plain way in the same frame */
  UP.frame=function(sc,cam){
    if(pend){ const p=pend; pend=null; try{ setLevelNow(p.l,p.why); }catch(e){ fail("switch: "+(e&&e.message||e)); } }
    if(UP.on&&act()){
      try{ if(gl.isContextLost()) return; UP.render(sc,cam); return; }catch(e){ try{ renderer.autoClear=true; }catch(e2){} fail("exception: "+(e&&e.message||e)); }
    }
    plain(sc,cam);
  };
  /* the pass frame: the scene into the target, then the pass onto the canvas */
  UP.render=function(sc,cam){
    const t=target(); UP.frames++;
    if(UP.failNext){ UP.failNext=0; throw new Error("test failure"); }
    t.texture.colorSpace=THREE.NoColorSpace; renderer.setRenderTarget(t); t.texture.colorSpace=THREE.SRGBColorSpace;   /* (allocated plain, drawn as the screen: the three.js programs read this flag when they are made) */
    if(!fbOK){ const st=gl.checkFramebufferStatus(gl.FRAMEBUFFER); if(st!==gl.FRAMEBUFFER_COMPLETE){ renderer.setRenderTarget(null); throw new Error("the target is incomplete (0x"+st.toString(16)+")"); } fbOK=true; }
    renderer.render(sc,cam);
    renderer.setRenderTarget(null);
    pass(t);
  };
  function pass(t){
    const u=mat.uniforms; u.tSrc.value=t.texture; u.uSize.value.set(rw,rh); u.uInv.value.set(1/rw,1/rh); u.uOutInv.value.set(1/cv.width,1/cv.height); u.uSharp.value=UP.sharp; u.uMode.value=UP.modeForce!=null?UP.modeForce:UP.mode;
    const ac=renderer.autoClear; renderer.autoClear=false;
    try{ renderer.render(ps,pc); } finally { renderer.autoClear=ac; }
    const fk=u.uMode.value===2?UP.fake:u.uMode.value===3?UP.fakeLight:0;
    if(fk>0){ const e=realNow()+fk; while(realNow()<e){} }   /* (tests: ?upfake=9 makes the full pass slower by 9 ms, ?upfakel=9 the light one) */
  }
  /* tests: the cost of the pass alone (the target must have been drawn once): ms per pass with the GPU finished each time */
  UP.bench=function(n,mode){
    n=n||30; const m0=UP.modeForce; if(mode!=null) UP.modeForce=mode; const t=rt; if(!t){ UP.modeForce=m0; return -1; }
    renderer.setRenderTarget(null); pass(t); gl.finish(); const t0=performance.now(); for(let i=0;i<n;i++){ pass(t); gl.finish(); } const ms=(performance.now()-t0)/n; UP.modeForce=m0; return +ms.toFixed(3);
  };
  /* THE SELF-TEST (behind the loading screen, never in a race; under 400 ms): the real first frame drawn the plain way and with the pass, each a few times with a true sync (readPixels of one pixel).
     "full" stays when it costs at most 2.5 ms more and the frame is under 24 ms; else "light"; else "off" (exactly the plain draw). The answer is kept per GPU string and version. */
  UP.selfTest=function(sc,cam){
    const t00=realNow(), r={ran:true,level:"off",plain:0,full:0,light:0,extra:0,why:"",ms:0,remembered:false}; let remember=true;
    const done=(lv,why)=>{ r.level=lv; r.why=why; try{ setLevelNow(lv,why); }catch(e){} r.ms=+(realNow()-t00).toFixed(0); UP.tested=r; UP.upMs=+r.extra.toFixed(2);
      if(remember&&UP.gpu){ try{ GL.localStorage.setItem(STORE,JSON.stringify({gpu:UP.gpu,ver:UP_VERSION,level:lv,extra:+r.extra.toFixed(2),plain:+r.plain.toFixed(2),full:+r.full.toFixed(2),light:+r.light.toFixed(2),why:why,t:Date.now()})); r.remembered=true; }catch(e){} }
      return r; };
    if(!UP.tierOK||UP.failed||!(W>0)){ remember=false; return done("off","no test here (tier, size or an earlier failure)"); }
    const px=new Uint8Array(4), sync=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
    const med=(fn,n)=>{ fn(); sync(); const a=[]; for(let i=0;i<n;i++){ if(realNow()-t00>UP.lim.budget) return -1; const t0=realNow(); fn(); sync(); a.push(realNow()-t0); } a.sort((x,y)=>x-y); return a[a.length>>1]; };
    try{
      setLevelNow("off","self-test"); const A=med(()=>plain(sc,cam),3); r.plain=A;
      if(A<0){ remember=false; return done("off","too slow to test"); }
      for(const lv of ["full","light"]){
        setLevelNow(lv,"self-test");
        if(!act()){ remember=false; return done("off","no upscale needed at this size"); }
        const B=med(()=>UP.render(sc,cam),3);
        if(B<0){ remember=false; return done("off","too slow to test"); }
        r[lv]=B;
        if(B-A<=UP.lim.extra&&B<=UP.lim.frame){ r.extra=B-A; return done(lv,lv+": +"+(B-A).toFixed(1)+" ms, frame "+B.toFixed(1)+" ms"); }
        if(lv==="full") r.extra=B-A;
      }
      return done("off","too dear: full +"+(r.full-A).toFixed(1)+" ms, light +"+(r.light-A).toFixed(1)+" ms over "+A.toFixed(1)+" ms");
    }catch(e){ try{ renderer.autoClear=true; renderer.setRenderTarget(null); }catch(e2){} return done("off","exception: "+(e&&e.message||e)); }
  };
  UP.status=function(){ return {slowSpells:WS.slowSpells,verified:WS.verified,locked:UP.lock,up:UP.active()?(UP.level==="light"?"light":"on"):"off",level:UP.level,upMs:UP.upMs,why:UP.why||UP.failed,tested:UP.tested,failed:UP.failed,forced:UP.forced}; };
  UP.info=function(){ return {ok:true,on:UP.on,tierOK:UP.tierOK,level:UP.level,active:act(),sharp:UP.sharp,mode:UP.mode,samples:UP.samples,inner:[rw,rh],canvas:[cv.width,cv.height],ip:+ip.toFixed(3),op:+outPR().toFixed(3),frames:UP.frames,why:UP.why,failed:UP.failed}; };
  UP.dispose=function(){ try{ killRT(); geo.dispose(); mat.dispose(); }catch(e){} renderer.setPixelRatio=origSPR; renderer.setSize=origSS; };
  return UP;
}
