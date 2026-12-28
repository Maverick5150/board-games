/* MOTOCROSS WAR 3D - CRYSTAL CLEAR SURFACES (the owner, 2026-12-27: "It needs to be crystal clear. As close to 4K as we can get it. I want 4K."). What is ON the surfaces, as the nearest
   race cameras see them (the chase 2.45 m behind the rider, the wall 4 to 6 m beside the track, the start gate), and the thin things that crawled when the camera moved:
   - crispBegin / crispScale / crispMark: the size a lettering picture is DRAWN at, by tier, and the mark that keeps r3d-quality.js fitTextures from shrinking it again. The wall round the
       floor (the ad boards, the cloths, the railing with the people leaning on it; the hero signs use its boards) was drawn at 1024 and shrunk to 512 x 70 on the Fire TV: 22 texels a metre,
       a quarter of a screen dot a texel at 5 m. Now 2048 x 280 there (88 a metre, 0.9 of a screen dot at 5 m), 4096 x 560 on the phones (HIGH / ULTRA, 176 a metre); anisotropic filtering on it
       (it is seen flat along the track);
   - CRISP_GLSL mxCrisp / crispMap: a picture read that stays sharp where the picture is magnified (an unsharp mask against its next mip level, up to K), nothing where it is minified (nothing
       that could crawl is added);
   - the near print (printNew, printStep, PRINT_GLSL, printHook): the six biggest riders on the screen wear their back and chest print (the name, the number) drawn at twice the fineness of
       the race's atlas (r3d-riders.js atlas: 64 px a cell on the Fire TV, 128 above) and read half a mip level sharper; everyone else keeps the atlas;
   - crispNet: the catch net over the wall drawn as two families of strands with edges one screen dot soft (a box filter worked out from the pixel's footprint), melting into a faint even veil
       where its meshes get smaller than four screen dots (it was a thresholded picture: dashes that broke up and crawled with every move of the camera);
   - crispStripe (GLSL): a stripe pattern that fades to its mean where its period gets near two screen dots (the blocks' vinyl stripes, r3d-props.js).
   - crispMark on the props picture (r3d-stadium-art.js propsTex: the start gate's banner, the finish arch's, the tall roof banners): 1024 x 512 on the Fire TV too (it was shrunk to 512).
   What it costs (pictures with their mip levels): the FIRE TV (1280 x 640, no extra pass) 5.4 MB more: the wall 2.9 MB (0.2 before), the props picture 2.7 MB (0.7 before), the near print 0.5 MB,
   the finish line's squares 0.08 MB; the phones (HIGH) 13 MB more: the wall 11.7 MB (0.7 before), the near print 2 MB. No draw call, no triangle. Nothing is allocated per frame. Original drawing,
   no logo. ES module. */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
import {canvas} from "./r3d-util.js";
const THREE=THREE_NS;

/* ---------------- the tier the next world is built for (race3d.js calls crispBegin before every buildWorld) ---------------- */
const TIER={tier:"high",lo:false,maxTex:4096};
export function crispBegin(q,renderer){
  if(q){ TIER.tier=q.tier||"high"; TIER.lo=!!q.lo; }
  try{ if(renderer&&renderer.capabilities) TIER.maxTex=renderer.capabilities.maxTextureSize||4096; }catch(e){}
  return TIER;
}
export function crispTier(){ return TIER; }
/* how much bigger than its design size a lettering picture is drawn: the LITE tier as before (half: r3d-quality.js shrinks it further), the wall twice on the phones that take 4096-px pictures */
export function crispScale(kind,lo){
  const t=TIER.tier;
  if(t==="lite") return lo?0.5:1;
  if(kind==="wall") return (t==="high"||t==="ultra")&&TIER.maxTex>=4096?2:1;
  return 1;
}
/* the mark: fitTextures leaves the picture as drawn (not on LITE: it keeps the tier's size there); anisotropic filtering for a surface seen flat (Fire TV 4, the phones 8, ULTRA 16; three.js caps it at the GPU's) */
export function crispMark(t,flat){
  if(!t) return t;
  if(TIER.tier==="lite"){ t.userData.crisp=0; return t; }
  t.userData.crisp=1;
  if(flat!==false){ const a=TIER.tier==="firetv"?4:TIER.tier==="ultra"?16:8; if(!(t.anisotropy>=a)) t.anisotropy=a; }
  return t;
}

/* ---------------- sharp where magnified ---------------- */
/* c + k (c - the next level): the level the larger axis of the pixel's footprint asks for decides k (0 from level 0 up: a minified read is left as the GPU filtered it) */
export const CRISP_GLSL=`
vec4 mxCrisp(sampler2D s,vec2 uv,float b,float K){
  vec4 c=texture(s,uv,b);
  vec2 ts=vec2(textureSize(s,0)), dx=dFdx(uv)*ts, dy=dFdy(uv)*ts;
  float l=0.5*log2(max(max(dot(dx,dx),dot(dy,dy)),1e-12))+b, k=K*clamp(-2.0*l,0.0,1.0);
  if(k>0.004) c=clamp(c+k*(c-textureLod(s,uv,1.0)),0.0,1.0);
  return c;
}
float mxStripe(float x,float duty){   /* a stripe of period 1 (duty = the share that is 1), its edges as wide as a pixel, its mean where the period nears two pixels */
  float w=max(fwidth(x),1e-5), f=fract(x), e=0.5*w, a=clamp((min(f+e,duty)-max(f-e,0.0))/w,0.0,1.0)+clamp((min(f+e,1.0+duty)-max(f-e,1.0))/w,0.0,1.0);
  return mix(a,duty,smoothstep(0.25,0.5,w));
}
`;
/* a map material (MeshBasic / Lambert / Standard) whose map reads through mxCrisp; it keeps what was patched before (r3d-util.js softMap: the lens' bias stays the bias) */
export function crispMap(m,K){
  const prev=m.onBeforeCompile, pk=m.customProgramCacheKey, k=(K==null?0.6:K).toFixed(3);
  m.onBeforeCompile=function(sh,r){
    if(prev) prev.call(this,sh,r);
    let f=sh.fragmentShader;
    const soft="texture2D(map,vMapUv,max(uLensB-0.6,0.0))";
    if(f.indexOf(soft)>=0) f=f.replace(soft,"mxCrisp(map,vMapUv,max(uLensB-0.6,0.0),"+k+")");
    else f=f.replace("#include <map_fragment>","#ifdef USE_MAP\n diffuseColor*=mxCrisp(map,vMapUv,0.0,"+k+");\n#endif");
    sh.fragmentShader=f.replace("void main()",CRISP_GLSL+"\nvoid main()");
  };
  m.customProgramCacheKey=function(){ return (pk?pk.call(this):"")+"|crisp"+k; };
  return m;
}

/* ---------------- the catch net ---------------- */
/* the net's picture was 64 px a repeat (1.6 m), a strand 1.6 px wide every 16 px along both diagonals; the same strands are worked out here per pixel */
const NET_FS=`#ifdef USE_MAP
{ vec2 p=vMapUv*64.0; float P=11.3137085, h=0.8, cov=1.0;
  for(int j=0;j<2;j++){ float a=(j==0?p.x+p.y:p.x-p.y)*0.70710678, w=max(fwidth(a),1e-4), d=abs(fract(a/P+0.5)-0.5)*P;
    float c=max(min(d+0.5*w,h)-max(d-0.5*w,-h),0.0)/w; c=mix(0.4*(2.0*h/P),c,smoothstep(2.0,4.0,P/w)); cov*=1.0-c; }
  diffuseColor*=vec4(0.0612,0.0648,0.0802,1.0-cov); }
#endif`;
export function crispNet(m){
  m.alphaTest=0; m.transparent=true; m.depthWrite=false;
  const prev=m.onBeforeCompile;
  m.onBeforeCompile=function(sh,r){ if(prev) prev.call(this,sh,r); sh.fragmentShader=sh.fragmentShader.replace("#include <map_fragment>",NET_FS); };
  m.customProgramCacheKey=()=>"mx-crisp-net";
  return m;
}

/* ---------------- the near print: the three biggest riders' back and chest print at twice the atlas' fineness ---------------- */
/* (the art is r3d-riders.js atlas' jersey-back cell, drawn here at any cell size: the name across the shoulders, the number with its dark stitched edge) */
function decal(x,dx,dy,cell,r,ink){
  const s=cell/128, F=" Manrope, system-ui, sans-serif", t=String(r.num==null?"":r.num), nm=String(r.name||"").trim().split(/\s+/).pop().toUpperCase().slice(0,11);
  x.textAlign="center"; x.textBaseline="middle"; x.lineJoin="round";
  if(nm){ let fs=35; x.font="900 "+(fs*s)+"px"+F; while(x.measureText(nm).width>cell-6*s&&fs>12){ fs-=1; x.font="900 "+(fs*s)+"px"+F; } x.fillStyle=ink.fill; x.fillText(nm,dx+cell/2,dy+15*s); }
  let fs=118; x.font="900 "+(fs*s)+"px"+F; while(x.measureText(t).width>cell-14*s&&fs>30){ fs-=3; x.font="900 "+(fs*s)+"px"+F; }
  x.lineWidth=9*s; x.strokeStyle=ink.edge; x.strokeText(t,dx+cell/2,dy+80*s); x.fillStyle=ink.fill; x.fillText(t,dx+cell/2,dy+80*s);
}
let PNONE=null, PLIVE=null;
const NS=6;   /* places in the print: the riders beside the lens in a pack and the one the chase follows all get theirs */
function printNone(){ if(!PNONE){ PNONE=new THREE.DataTexture(new Uint8Array(4),1,1,THREE.RGBAFormat,THREE.UnsignedByteType); PNONE.needsUpdate=true; } return PNONE; }
/* the apparel's uniforms (r3d-rider-apparel.js applyApparel): uNumH = the print, uNumHA = the riders in its places 0-3, uNumHB = places 4-5 and the cell's size in px */
export function printHook(u,G){
  if(!G.numH){ G.numH={value:printNone()}; G.numHA={value:new THREE.Vector4(-1,-1,-1,-1)}; G.numHB={value:new THREE.Vector4(-1,-1,256,0)}; }
  u.uNumH=G.numH; u.uNumHA=G.numHA; u.uNumHB=G.numHB;
}
/* one per race (r3d-riders.js createRiders): the last race's print goes */
export function printNew(R,opts){
  if(PLIVE){ try{ PLIVE.tex.dispose(); }catch(e){} PLIVE=null; }
  const G=R&&R.G; if(!G||(opts&&opts.tier==="lite")) return null;
  const cell=((opts&&opts.texMax)||2048)<=512?128:256, c=canvas(cell*NS,cell), t=new THREE.CanvasTexture(c);
  t.colorSpace=THREE.SRGBColorSpace; t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping; t.generateMipmaps=true; t.minFilter=THREE.LinearMipmapLinearFilter; t.magFilter=THREE.LinearFilter; t.anisotropy=4;
  if(!G.numH){ G.numH={value:t}; G.numHA={value:new THREE.Vector4(-1,-1,-1,-1)}; G.numHB={value:new THREE.Vector4(-1,-1,cell,0)}; } else { G.numH.value=t; G.numHA.value.set(-1,-1,-1,-1); G.numHB.value.set(-1,-1,cell,0); }
  PLIVE={t:1,cell:cell,x:c.getContext("2d"),tex:t,slot:[-1,-1,-1,-1,-1,-1],b:new Int32Array(NS)};
  return PLIVE;
}
/* the shows replay an earlier race with ITS riders (race3d.js, the cast): a second set stands beside the race's own one, whose print must live on: taken out of the "last race" place before the second set is made, put back after */
export function printKeep(){ const p=PLIVE; PLIVE=null; return p; }
export function printBack(p){ PLIVE=p||null; }
/* every 0.2 s: the six biggest riders on the screen (R.sz, px tall with the bike) over a sixth of the picture's height; one missing rider a step, into a free place or the place of a
   rider no longer among the six (a rider who keeps his place is never redrawn) */
export function printStep(R,dt,hp){
  const P=R.print; if(!P) return;
  P.t+=dt; if(P.t<0.2) return; P.t=0;
  const sz=R.sz, thr=(hp>0?hp:720)*0.16, b=P.b; b.fill(-1);
  for(let i=0;i<R.n;i++){ const z=sz[i]; if(!R.vis[i]||!(z>=thr)) continue;
    let q=NS-1; if(b[q]>=0&&!(z>sz[b[q]])) continue;
    while(q>0&&(b[q-1]<0||z>sz[b[q-1]])){ b[q]=b[q-1]; q--; } b[q]=i; }   /* (b: the biggest first) */
  for(let q=0;q<NS;q++){ const i=b[q]; if(i<0) break; if(P.slot.indexOf(i)>=0) continue;
    let s=P.slot.indexOf(-1); if(s<0) for(let k=0;k<NS;k++){ const o=P.slot[k]; let kept=false; for(let m=0;m<NS;m++) if(b[m]===o){ kept=true; break; } if(!kept){ s=k; break; } }
    if(s>=0) printDraw(R,s,i); break; }
}
function printDraw(R,s,i){
  const P=R.print, x=P.x, c=P.cell, r=R.list[i]||{}, w=R.wear&&R.wear[i], ink=w&&w.num?w.num:{fill:"#f7f8fa",edge:"#0a0b0f"};
  x.save(); x.clearRect(s*c,0,c,c); x.beginPath(); x.rect(s*c,0,c,c); x.clip(); decal(x,s*c,0,c,r,ink); x.restore();
  P.tex.needsUpdate=true; P.slot[s]=i; if(s<4) R.G.numHA.value.setComponent(s,i); else R.G.numHB.value.setComponent(s-4,i);
}
/* the read (inside the apparel's fragment shader, after its uNum / uNumG): n = the place in the cell (0-1), sc = 1 / the cell's width in metres, mpp = metres a pixel, rid = the rider,
   cell = his atlas cell. The near print is read half a level sharper than the pixel's footprint asks (it holds twice the detail: the edge of a letter is one screen dot, not two) */
export const PRINT_GLSL=`
uniform sampler2D uNumH; uniform vec4 uNumHA; uniform vec4 uNumHB;
vec4 mxPrint(vec2 n,float sc,float mpp,float rid,vec2 cell){
  vec4 a=abs(uNumHA-vec4(rid)); vec2 b=abs(uNumHB.xy-vec2(rid));
  float s=a.x<0.5?0.0:(a.y<0.5?1.0:(a.z<0.5?2.0:(a.w<0.5?3.0:(b.x<0.5?4.0:(b.y<0.5?5.0:-1.0)))));
  if(s>=0.0) return textureLod(uNumH,vec2((s+n.x)*${(1/6).toFixed(8)},n.y),max(log2(max(mpp*uNumHB.z*sc,1e-6))-0.5,0.0));
  return textureLod(uNum,vec2((cell.x+n.x)*uNumG.x,1.0-(cell.y+1.0-n.y)*uNumG.y),log2(max(mpp*uNumG.z*sc,1.0)));
}
`;
