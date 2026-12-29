/* MOTOCROSS WAR 3D — THE TRACK SURFACE (owner: dirt). Everything the riders ride on: the soil colours, the dirt as REAL TERRAIN and the material it is drawn with, the lane-edge blocks.
   The dirt is a relief field in track space (r3d-dirt-relief.js: ruts along the racing lines, the berms' high lines, windrows of loose dirt, whoop erosion, braking bumps, tyre tracks, clods).
   That one field does four jobs, so nothing can disagree:
     1. the MESH: a ribbon on a fine grid (0.25 m x 0.19 m), cut into 48 m chunks with three levels of detail (THREE.LOD: nearest 0.25 m rows, then 0.5, then 1.0) so the ruts are
        geometry near the lens and cost nothing far away; Reduce effects / the TV: one coarser mesh;
     2. the GROUND THE WHEELS FOLLOW: Course.ground() is wrapped (installGround) so it returns the dirt AS DRAWN (ground + the field's smooth part): a wheel sits IN a rut;
     3. the TRACK-SPACE TEXTURE (slopes of the detail the mesh can't carry, ambient occlusion from the whole relief, a loose-dirt mask) the shader reads per pixel;
     4. moisture, which darkens the colour and makes the dirt shine at a grazing angle.
   The soil itself (number 30 B) is two tiles painted by code (r3d-dirt-tiles.js): packed clay with the knobs of thirty tyres pressed into it, laid along the way they ride, and loose crumbs and clods; every pixel is one or the
   other, by the loose mask, the place on the jump (a face and a landing are packed, a back and a cut side crumble) and the clods' own height. Three texture reads a pixel on the TV, five above.
   r3d-world.js calls trackMaterial() first and addTrack() where the track joins the scene; the stadium floor and the starting pad use dirtMaps() / padMaps() / SOIL from here.
   addTrack() returns {track, frame, relief}: race3d.js calls frame(dt, riders) every frame if it is set. */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
import {trackU as wxU,trackFs as wxFs,skyGain} from "./r3d-weather.js";   /* (weather team: puddles that mirror the sky) */
const THREE=THREE_NS;
import {lin,mixc,clamp,sstep,vnoise,pfbm,canvas,tex,normalTex,rngf,merge,clear,getAniso} from "./r3d-util.js";
import {looseTile,packedTile} from "./r3d-dirt-tiles.js";
import {buildRelief,buildStartFine,shadowRows} from "./r3d-dirt-relief.js";
import {wantSoil,soilKinds,hasHi,sunTile,LOOSE_M,PACKED_M} from "./r3d-dirt-soil.js";
const MARKS_M=[PACKED_M,PACKED_M], CRUMB_M=LOOSE_M;   /* (the tiles are built at the sizes of r3d-dirt-soil.js now: the stand-ins are the real ones) */
import {createBlocks,shoulderOf} from "./r3d-props.js";
import {clodTile,clodTileSteps,CLOD_L,POOLL,POOLK,POOL_GLSL} from "./r3d-floor.js";
import {createRuts} from "./r3d-ruts.js";
import {groundU,groundRef,sunTurn,ROUGH_SOIL,LUMP_DK,soilRich,stadU,stadSoil,STAD_TINT,mudTint,mudOn,crumbly} from "./r3d-dirt-light.js";
/* (number 20, brief 81: ruts that remember where every bike went; the TV tier's single mesh; race3d.js sets the switch before a world is built, the world key carries it) */
const RUTS={want:true,gl:null};
export function setRutsWanted(b){ RUTS.want=!!b; }
export function setRutsGL(r){ RUTS.gl=r; }   /* the renderer: the memory sends only the rows that changed */
export function rutsWanted(){ return RUTS.want; }
import {pebbleField} from "./r3d-dirt-pebbles.js";
import {floorGain} from "./r3d-stadium-kinds.js";
const MXG=(typeof window!=="undefined"?window:globalThis).MXWar;
const CO=()=>MXG.Course;

/* ---------------- the soil and the dirt's detail maps ---------------- */
/* dirt colours (sRGB): the groomed track, a lighter dry / worn tone, the packed / wet dark. SOIL is what r3d-world.js reads for the stadium floor and the starting pad (its [2] is
   the floor's tone: mix(base, dark, 0.6)); TRK is the track's own palette, with the deep dark of wet ruts (the cover's dirt: saturated warm brown, R : G : B about 1 : 0.6 : 0.3) */
export const SOIL={ "stadium-dirt":["#57422f","#7a614d","#403023"], loam:["#4e3320","#6e4a2c","#43301f"], clay:["#7a4b33","#a06c4a","#5f3a28"],
  hardpack:["#84664a","#ab8a68","#6b513b"], sand:["#a88c69","#c0a684","#8a7053"] };
/* the track's own palette (milestone 2): THREE SOIL FAMILIES and the deep dark of a rut's bottom, picked per place by the relief's moisture:
   [dry tan (crests, lips, windrows, the dry edges), mid brown (the groomed body of the track), wet dark brown (the racing line, the watered patches), the deep wet of a rut's bottom].
   The cover's dirt keeps milestone 1's warm saturated hue (its foreground crop: mean sRGB 111,65,32, saturation 0.78) but spans a far wider value range (luma p5 10, p95 179 against
   milestone 1's 36 / 166 on the flat): a golden dry tan, a darker mid brown, a wet near-black brown in the ruts. */
/* (number 30 B: the colour of a real floor on television: moist brown clay, about 1 : 0.76 : 0.58, not orange) */
/* (number 30 E: the dirt on his pictures is dark brown, #48372d on a supercross floor, #62442c on a damp MXGP evening: the ground's albedo is this much of the venue's palette, a little less saturated) */
const GROUND_DK=0.62;
const TRK={ "stadium-dirt":["#6b5540","#574330","#382b20","#241b16"], loam:["#7d6347","#4e3320","#2e1d10","#180f08"], clay:["#815439","#67402a","#44291b","#2b1910"],
  hardpack:["#ad8c6a","#80634a","#574130","#35271d"], sand:["#a78b69","#8d7354","#6e5840","#4e3d2c"] };
/* the colours of the soil of a venue, linear: [dry, body, moist, wet] (r3d-fx.js throws the same dirt, r3d-props.js soils the blocks with it) */
export function soilOf(look){ return trkOf(look||{}).map(h=>lin(h)); }
const mul3=(c,k)=>[c[0]*k,c[1]*k,c[2]*k];
const GRP=(C,N)=>{ const f=CO().startFrame(C,C.gateAt||2,{}); return CO().gateRows(N,f.hw||8).P; };
const trkOf=look=>look.trk||TRK[look.soil]||TRK["stadium-dirt"], edgeOf=look=>look.bare?[look.bare[0]*0.6,look.bare[1]*0.6,look.bare[2]*0.6]:lin("#4f6b33");   /* (brief 112) */
/* the dirt of the starting pad behind the gate (r3d-world.js): a map and a normal map cut out of the loose tile, laid every 6 m */
export function dirtMaps(){
  const T=soilTiles(), A=T.C.image.data, W=256, TW=T.W, N=W*W, c=new Uint8Array(N*4), n=new Uint8Array(N*4);
  for(let y=0;y<W;y++) for(let x=0;x<W;x++){ const p=(y*W+x)*4, q=(((y*4)%TW)*TW+((x*4)%TW))*4, macro=0.62+0.6*pfbm(x/W*4,y/W*4,4,3), v=clamp((A[q]/128)*(A[q+3]/255)*macro*0.86,0.3,1)*255; c[p]=v; c[p+1]=v*0.985; c[p+2]=v*0.965; c[p+3]=255;
    const gx=(A[q+1]-128)/127*0.8, gy=(A[q+2]-128)/127*0.8, l=Math.sqrt(gx*gx+gy*gy+1); n[p]=(0.5-0.5*gx/l)*255; n[p+1]=(0.5-0.5*gy/l)*255; n[p+2]=(0.5+0.5/l)*255; n[p+3]=255; }
  const mt=new THREE.DataTexture(c,W,W,THREE.RGBAFormat), nt=new THREE.DataTexture(n,W,W,THREE.RGBAFormat); mt.colorSpace=THREE.SRGBColorSpace; nt.colorSpace=THREE.NoColorSpace;
  [mt,nt].forEach(t=>{ t.wrapS=t.wrapT=THREE.RepeatWrapping; t.magFilter=THREE.LinearFilter; t.minFilter=THREE.LinearMipmapLinearFilter; t.generateMipmaps=true; t.anisotropy=Math.max(1,Math.min(getAniso(),4)); t.needsUpdate=true; });
  return {map:mt,normal:nt};
}
const PADMAPS={};
export function padMaps(sk){ return PADMAPS.all||(PADMAPS.all=dirtMaps()); }

/* THE LIT TIERS' DIRT (the PS5 look, 2026-12-28). Three numbers sheets, uniforms, the TV has none of them:
     uHd  x how hard the tile's light is (a power: 0.74 made cushions of the clods), y the clods' share in the packed line, z the fists (the tile once more, 3.5 times as big: clods of 10 - 35 cm from the middle distance on), w the ground's gain
     uHe  x the ruts' edges, y the damp patches, z the relief's height (1 = as the studio threw it, 0 = off: the ladder), w how far from the lens it reaches (m)
     uHf  x the texture's sharpness (under 1 = sharper), y where the fists begin (m), z / w free; uHc the soil's colour (r3d-dirt-light.js STAD_TINT; a wet day's mud)
   GL_REL: the lumps near the lens stand up. The look ray is followed down through the studio's height field in seven steps (from 6 cm above the ground to 2 cm under it) and meets the lump that hides what is behind it */
const LUMP_ST=0.80;   /* (a stadium's lumps against the ground they lie on) */
const UHE={value:new THREE.Vector4(1.0,1.0,1.0,7.0)};   /* (one for the lanes, the start and a stadium's floor: the ladder's switch) */
const HID=(stad)=>({uHd:{value:stad?new THREE.Vector4(0.88,0.88,0.50,0.44):new THREE.Vector4(0.92,0.88,0.50,1.0)},uHe:UHE,uHf:{value:new THREE.Vector4(0.75,3.0,-0.415,0)},uHc:{value:stad?new THREE.Vector3(...STAD_TINT):new THREE.Vector3(1,1,1)}});
const GL_REL=`uniform vec4 uHd; uniform vec4 uHe; uniform vec4 uHf; uniform vec3 uHc; uniform sampler2D uHt;
vec2 mxRel(vec2 cu,vec2 sd,float per,vec3 vv,float vd,vec2 dx,vec2 dy){
  float k=uHe.z*(1.0-smoothstep(uHe.w*0.45,uHe.w,vd)); if(k<=0.0) return vec2(0.0);
  vec3 w=(vec4(vv,0.0)*viewMatrix).xyz; vec2 d=vec2(dot(w.xz,sd),dot(w.xz,vec2(-sd.y,sd.x)))/max(w.y,0.24*vd)*(0.12*k*per);
  float ld=max(0.0,log2(max(max(length(dx),length(dy)),1e-6)*1024.0)-1.0), dv=0.10, v=0.86-dv*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715)))), pv=v, ph=0.0, hv=0.0;
  for(int i=0;i<7;i++){ hv=textureLod(uHt,cu+d*(v-0.3333),ld).r; if(hv>=v) break; pv=v; ph=hv; v-=dv; }
  float a=hv>=v?clamp((hv-v)/max((hv-v)+(pv-ph),1e-4),0.0,1.0):0.0; return d*(mix(v,pv,a)-0.3333); }
`;
/* THE LIGHT ON THE DIRT IN A STADIUM (number 30 B): a floor under light banks all round has no black side. The view has one key light at 30 degrees; on the dirt a part of it comes from the other side too (uKey2: that light's direction in the world,
   w = its share; 0 outdoors, where there is one sun) */
const KEY2=()=>new THREE.Vector4(0.785,0.503,-0.362,0.46);
const GL_KEY2=`
#if NUM_DIR_LIGHTS > 0
{ vec3 k2=mat3(viewMatrix)*uKey2.xyz; reflectedLight.directDiffuse=reflectedLight.directDiffuse*(1.0-0.55*uKey2.w)+directionalLights[0].color*diffuseColor.rgb*(RECIPROCAL_PI*uKey2.w*max(dot(normal,k2),0.0)); }
#endif
`;
/* the floor between the lanes: what the machines pushed aside, trodden and driven over: the loose tile at two sizes, big damp and dry patches. What r3d-stadium-bowl.js hands in as its colour is taken as it is;
   the lanes' feet (trackBuild) run out in the same tone (floorTone) */
export function floorTone(look){ const S=SOIL[look&&look.soil]||SOIL["stadium-dirt"], c=mixc(lin(S[0]),lin(S[2]),0.6); return [c[0]*0.86,c[1]*0.86,c[2]*0.86]; }
let PATCHT=null;
/* where the loader and the water truck drove: pairs of wide wheel tracks in big arcs, 41 m of floor, wraps (128 = nothing, darker = pressed, lighter = the crumbs pushed up beside it) */
function loaderArcs(W){ const o=new Uint8Array(W*W).fill(128), rnd=rngf(4711), M=41/W, put=(x,y,v)=>{ const k=((Math.round(y/M)%W+W)%W)*W+((Math.round(x/M)%W+W)%W); o[k]=v<128?Math.min(o[k],v):Math.max(o[k]===128?128:0,o[k]<128?o[k]:v); };
  for(let q=0;q<11;q++){ const R=7+16*rnd(), cx=41*rnd(), cy=41*rnd(), a0=6.283*rnd(), al=(0.9+1.6*rnd())*(q%3?1:0.6), dk=34+40*rnd(), st=0.10/R; for(let a=0;a<al;a+=st){ const e=Math.min(1,a/0.25,(al-a)/0.25), lug=(a*R/0.55)%1<0.55?1:0.55; for(const w of [-0.95,0.95]) for(let j=-0.42;j<=0.42;j+=0.12){ const r=R+w+j, ed=Math.abs(j)>0.34; put(cx+Math.cos(a0+a)*r,cy+Math.sin(a0+a)*r,ed?128+26*e:128-dk*e*lug); } } }
  return o; }
function patchTex(){
  if(PATCHT) return PATCHT; const W=256, d=new Uint8Array(W*W*4), arc=loaderArcs(W);
  for(let y=0;y<W;y++) for(let x=0;x<W;x++){ const p=(y*W+x)*4, a=pfbm(x/W*4,y/W*4,4,3), b=pfbm(x/W*6+3.1,y/W*6+1.7,6,2); d[p]=Math.round(clamp(a,0,1)*255); d[p+1]=Math.round(clamp(b,0,1)*255); d[p+2]=arc[y*W+x]; d[p+3]=255; }
  const t=new THREE.DataTexture(d,W,W,THREE.RGBAFormat); t.colorSpace=THREE.NoColorSpace; t.wrapS=t.wrapT=THREE.RepeatWrapping; t.magFilter=THREE.LinearFilter; t.minFilter=THREE.LinearMipmapLinearFilter; t.generateMipmaps=true; t.needsUpdate=true;
  return PATCHT=t;
}
const HI_KIND="tilled", stadSun=look=>{ const d=look&&look.sunDir||[-78,86,36], l=Math.hypot(d[0],d[2])||1; return new THREE.Vector2(d[0]/l,d[2]/l); };   /* (toward a stadium's key lamp, flat) */
export function floorMaterial(look,lo,rgb){
  if(!lo) return floorHi(look,rgb);
  const T=soilTiles(), m=new THREE.MeshLambertMaterial({color:new THREE.Color().setRGB(rgb[0],rgb[1],rgb[2])}), U={uPatch:{value:patchTex()},uCrumb:{value:T.C},uKey2:{value:KEY2()},uClod:{value:clodTile()},uFill:{value:new THREE.Color(1.0,0.95,0.88).multiplyScalar(lo?0.55:0.40)}};   /* (uFill: the other lamp banks, as on the lanes: dirtMaterial) */
  m.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,U);
    sh.vertexShader=sh.vertexShader.replace("#include <common>",`#include <common>
varying vec2 vFxz;`).replace("#include <begin_vertex>",`#include <begin_vertex>
vFxz=(modelMatrix*vec4(transformed,1.0)).xz;`);
    sh.fragmentShader=sh.fragmentShader.replace("#include <common>",`#include <common>
uniform sampler2D uPatch; uniform sampler2D uCrumb; uniform sampler2D uClod; uniform vec4 uKey2; uniform vec3 uFill; varying vec2 vFxz;`)
      .replace("#include <map_fragment>",`#include <map_fragment>
vec4 pt=texture2D(uPatch,vFxz/41.0+vec2(0.21,0.63)), fC=texture2D(uClod,vFxz*${(1/CLOD_L).toFixed(5)}+vec2(0.13,0.41)), fD=texture2D(uClod,vFxz*${(1/(CLOD_L*1.37)).toFixed(5)}+vec2(0.57,0.29));
fC=mix(fC,fD,clamp((fD.a-fC.a)*2.5+(pt.g-0.5)*5.0+0.5,0.0,1.0));   /* (the clods of 3 - 15 cm with their light baked in, r3d-floor.js clodTile: twice, at 3.2 and 4.4 m, the higher crown wins, so neither repeat shows and no blend averages them flat) */
{ float damp=smoothstep(0.46,0.68,pt.r), dry=smoothstep(0.52,0.75,pt.g)*(1.0-damp), arc=pt.b*2.0-1.0;   /* (difference 1: the clods carry the light and dark; the loose tile's own blobs, squared and blown up to 7 m, were the floor's cells: it is not read here any more) */
  float fm=fC.r*3.0; ${lo?"fm+=0.30*fm*max(fm-1.0,0.0)+0.06*max(1.0-fm,0.0);":"fm=pow(max(fm,0.0),0.74);"}   /* (the crowns brighter again, the mip chain averages the brightest texels away first; the gaps a little less black: #17110d, not #0d0a08. The lit tiers add their own shade in the gaps: a little less of both) */
  diffuseColor.rgb*=vec3(${lo?"1.05,0.985,0.90":"1.05,0.985,0.90"})*fm*(1.0-0.12*damp)*(1.0+0.10*dry)*(1.0+arc*0.95)*${((dimOf(look,!lo)>0?0.80:1.0)*(lo?0.57:0.235)).toFixed(3)}; }`)   /* (the lit tiers: since version 129 the same film as the TV at exposure 1.42: as bright as the TV's floor, not a quarter more. The lead, 133: less orange, the crowns lifted by a fifth; x 0.95 for the lamp banks' fill, uFill) */
      .replace("#include <normal_fragment_maps>",`{ vec2 g=(fC.gb*2.0-1.0)*0.45; normal=normalize(normal-mat3(viewMatrix)*vec3(g.x,0.0,g.y)); }`)
      .replace("#include <aomap_fragment>",GL_KEY2+"\nreflectedLight.indirectDiffuse+=uFill*BRDF_Lambert(material.diffuseColor);");
  };
  m.customProgramCacheKey=()=>"mx-floor36"+(dimOf(look,!lo)>0?"d":"");
  return m;
}

/* the floor of the lit tiers: the lanes' own studio soil, their relief near the lens, their fists and their light (GL_REL, HID); the baked map's patches, loader arcs and lamp pools on top as before */
function floorHi(look,rgb){
  const tile=sunTile(HI_KIND,true), m=new THREE.MeshLambertMaterial({color:new THREE.Color().setRGB(rgb[0],rgb[1],rgb[2])}), U=Object.assign({uPatch:{value:patchTex()},uKey2:{value:KEY2()},uClod:{value:tile},uHt:{value:tile.userData.H},uSd:{value:stadSun(look)},uFill:{value:new THREE.Color(1.0,0.95,0.88).multiplyScalar(0.40)}},HID(true)); m.userData.mx=U; U.uHd.value.w=0.29;
  m.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,U);
    sh.vertexShader=sh.vertexShader.replace("#include <common>",`#include <common>
varying vec2 vFxz;`).replace("#include <begin_vertex>",`#include <begin_vertex>
vFxz=(modelMatrix*vec4(transformed,1.0)).xz;`);
    sh.fragmentShader=sh.fragmentShader.replace("#include <common>",`#include <common>
uniform sampler2D uPatch; uniform sampler2D uClod; uniform vec4 uKey2; uniform vec3 uFill; uniform vec2 uSd; varying vec2 vFxz;
${GL_REL}`)
      .replace("#include <map_fragment>",`#include <map_fragment>
vec4 pt=texture2D(uPatch,vFxz/41.0+vec2(0.21,0.63)); float mxVd=length(vViewPosition); vec2 fu=vec2(dot(vFxz,uSd),dot(vFxz,vec2(-uSd.y,uSd.x)))*${(1/LOOSE_M).toFixed(5)}+vec2(0.13,0.41), fx1=dFdx(fu)*uHf.x, fy1=dFdy(fu)*uHf.x;
float fL=0.25*log2(max(abs(fx1.x*fy1.y-fx1.y*fy1.x)*max(dot(fx1,fx1),dot(fy1,fy1)),1e-20)*1.0995e12);   /* (the level of the second and third size, read once each: half way between the sharp and the safe one; the slant filter of 8 reads only for the first size) */
vec4 fC=texture2D(uClod,fu,uHf.z); { vec2 o=mxRel(fu,uSd,${(1/LOOSE_M).toFixed(5)},vViewPosition,mxVd,fx1,fy1); if(o!=vec2(0.0)) fC=textureGrad(uClod,fu+o,fx1,fy1); }   /* (the read with its own steps, the dear one, only where the relief has moved the point) */
#define MXM(k) vec2(fu.x,-fu.y)*k
vec4 fD=textureLod(uClod,MXM(0.7299)+vec2(0.57,0.29),fL-0.454); fD.b=1.0-fD.b;
fC=mix(fC,fD,clamp((fD.a-fC.a)*2.5+(pt.g-0.5)*5.0+0.5,0.0,1.0)*smoothstep(0.35*uHe.w,0.9*uHe.w,mxVd+(1.0-min(uHe.z,1.0))*20.0)); fC.gb=0.5+(fC.g-0.5)*uSd+(fC.b-0.5)*vec2(-uSd.y,uSd.x);
{ float damp=smoothstep(0.44,0.62,pt.r), dry=smoothstep(0.52,0.75,pt.g)*(1.0-damp), arc=pt.b*2.0-1.0, fm=fC.r*3.0, fk=uHd.z*smoothstep(uHf.y,uHf.y*3.5,mxVd);
  fm*=mix(1.0,clamp(textureLod(uClod,MXM(0.2857)+vec2(0.17,0.63),fL-1.807).r*3.0,0.12,3.2),fk);
  fm=pow(max(fm,0.0),uHd.x); diffuseColor.rgb*=vec3(1.05,0.985,0.90)*fm*(1.0-(0.12+0.30*uHe.y)*damp)*(1.0+0.10*dry)*(1.0+arc*0.95)*uHd.w*uHc; }`)
      .replace("#include <normal_fragment_maps>",`{ vec2 g=(fC.gb*2.0-1.0)*0.45; normal=normalize(normal-mat3(viewMatrix)*vec3(g.x,0.0,g.y)); }`)
      .replace("#include <aomap_fragment>",GL_KEY2+"\nreflectedLight.indirectDiffuse+=uFill*BRDF_Lambert(material.diffuseColor);");
  };
  m.customProgramCacheKey=()=>"mx-floor-hi3"; return m;
}

/* ---------------- the two tiles of dirt as GPU textures (r3d-dirt-tiles.js), painted once a page, in steps ---------------- */
let TILES=null;
function dataTex(data,w,h,rep,aniso){ const t=new THREE.DataTexture(data,w,h,THREE.RGBAFormat); t.colorSpace=THREE.NoColorSpace; t.wrapS=t.wrapT=rep?THREE.RepeatWrapping:THREE.ClampToEdgeWrapping;
  t.magFilter=THREE.LinearFilter; t.minFilter=THREE.LinearMipmapLinearFilter; t.generateMipmaps=true; t.anisotropy=aniso; t.needsUpdate=true; return t; }
export function soilTiles(){ const it=soilTilesSteps(); let r=it.next(); while(!r.done) r=it.next(); return r.value; }
export function* soilTilesSteps(){
  if(TILES) return TILES; const W=512, M=packedTile("line",W);
  yield "soil:marks";   /* [live] */
  if(TILES) return TILES; const K=looseTile("tilled",W), an=Math.max(4,Math.min(getAniso(),8));   /* (seen at a grazing angle from every camera: four samples also on the TV; the reads this shader saves pay for it) */
  yield "soil:crumb";   /* [live] */
  if(TILES) return TILES; TILES={M:dataTex(M,W,W,true,an),C:dataTex(K,W,W,true,an),W:W,Lm:MARKS_M,Lc:CRUMB_M,cbs:[]}; return TILES;
}
/* the packed soils: a record per (packed kind, tier): its texture starts as the plain line and is swapped when its own is built (the same texture object, so every material that holds it follows; each material registers a callback for the
   tile's size). The 1024 one is for the tiers above the TV. The loose soils are the studio's pictures: r3d-dirt-soil.js sunTile. (The page built seven tiles at its start, four of them loose ones that nothing reads any more: gone) */
const KT={};
function swapTex(t,data,W){ t.image={data:data,width:W,height:W}; if(t.dispose) t.dispose(); t.needsUpdate=true; }
export function kindTiles(look,tier){
  const k=soilKinds(look)[1], hi=tier==="hi", key=k+(hi?"|h":""); if(KT[key]) return KT[key];
  const F=soilTiles(); if(!hi&&k==="line"){ KT[key]=F; return F; }
  const an=Math.max(4,Math.min(getAniso(),8)), o={M:dataTex(F.M.image.data,F.W,F.W,true,an),C:F.C,W:F.W,Lm:MARKS_M,Lc:CRUMB_M,cbs:[]};
  KT[key]=o; wantSoil(k,hi&&hasHi(k)?1024:512,(tile,W)=>{ swapTex(o.M,tile,W); o.Lm=[PACKED_M,PACKED_M]; o.cbs.forEach(f=>f()); }); return o;
}
['clayline','sandline'].forEach(k=>{ try{ wantSoil(k,512); }catch(e){} });
/* [live] the soil tiles a world of quality q needs, in steps (race3d.js V.prepareWorld warms them before the world) */
export function* soilWarmSteps(q){ yield* soilTilesSteps(); if(q&&tierOf(q)==="hi") sunTile(HI_KIND,true); else yield* clodTileSteps(); }   /* (the lit tiers: a stadium's soil is the studio's picture, fetched here; the TV's clods are made by arithmetic) */

/* ---------------- the dirt shader (injected into three's standard / Lambert material), number 30 B ----------------
   Three reads on the TV: uTrack (track space: the slopes of the relief the mesh cannot carry, its hollows, where dirt lies loose), uMarks (the packed clay with its tyre tracks, laid along the way they ride and from the racing line, so the tracks
   bend with it), uCrumb (the loose tile, in world space). A pixel is packed OR loose: the loose mask + the place on the jump (aDir.w) + the clods' own height decide, so the border is ragged and single clods lie on the packed clay.
   Moisture darkens and polishes: packed wet clay has a sheen toward the light banks. The tiers above the TV read the wear map (the race's own grooves) and a second size of crumbs, and are lit physically.
   THE NIGHT'S WEAR (2026-10-19, the CEO: "the track should be perfect, but the ruts get deeper and deeper as the night goes on"): every vertex carries the groomed track (its position, its normal, aCol0 = its colour and moisture) and what the
   racing digs (aRut = the height the ruts, bumps and chop add at a wear of 1, aNw = the normal there, color / aWet = the worn colour and moisture); uNight = (m: the ruts' depth, 0.12 at the first heat's gate .. 1.2 at the end of the Main; wN: the
   worn look's share, 0 .. 1.23; the fine detail's strength; the hollows' strength). The normal at a wear m is exact: the height is linear in m, so the normal's slope is too. */
const GL_VS_PARS="#ifdef MX_RUT\n#ifdef MX_VTF\nuniform sampler2D uRuts; uniform vec4 uRt; uniform vec4 uTm;\n#else\nattribute float aMem;\n#endif\n#endif\n#ifdef MX_STAD\nuniform vec4 uPoolL;\nuniform vec2 uPoolK;\nvarying float vPool;\n"+POOL_GLSL+"\n#endif\nvarying vec4 vMy;\nattribute vec4 aKs;\nvarying vec2 vSg;\nattribute float aWet;\nattribute float aTraf;\nattribute float aRut;\nattribute vec3 aNw;\nattribute vec4 aCol0;\nattribute vec4 aDir;\nuniform vec4 uNight;\nvarying float vWet;\nvarying float vTraf;\nvarying vec2 vTm;\nvarying vec2 vWxz;\nvarying vec4 vDir;\nvarying vec3 vMx;\n";
const GL_VS_NORMAL="{ vec3 mxN0=objectNormal/max(objectNormal.y,0.05), mxN1=aNw/max(aNw.y,0.05); objectNormal=normalize(mxN0+(mxN1-mxN0)*uNight.x); }\n";
/* (difference 14: the world-space tiles are laid over x and z; on a steep face, a berm's wall or the side of a lane, they were drawn out up the slope into a lizard's skin: there the place is moved by the height along the face's own horizontal direction,
   so a crumb on a wall is as round as one on the flat. Stadiums only: outdoors the ground stands 5 - 20 m high on its hills, and the height times the bend of the slope blew the tile up to a smear.
   Taken out again: on a tabletop 2 m high the same height times the bend of its shoulders combed the clods into feathers and the rungs of a ladder; the clods of 2 - 10 cm drawn out by 1 / cos of a berm's wall are not seen) */
const GL_VS_BODY="transformed.y+=uNight.x*aRut*0.5;\n#ifdef MX_RUT\n#ifdef MX_VTF\ntransformed.y+=(texture2D(uRuts,vec2((uv.y+uTm.y)*uTm.z,uv.x*uTm.x+uRt.x)).a-0.5)*0.8;\n#else\ntransformed.y+=aMem*0.5;\n#endif\n#endif\nvWet=clamp(mix(aCol0.a,aWet,min(uNight.y,1.0)),0.0,1.0); vTraf=aTraf; vTm=uv; vDir=aDir; { vec4 mxWp=modelMatrix*vec4(transformed,1.0); vec3 mxNo=normalize(objectNormal); vWxz=mxWp.xz; vMy=vec4(mxNo.y,mxWp.y,aKs.x,aKs.y); vSg=aKs.zw;\n\n#ifdef MX_STAD\n vPool=mix(1.0,mxPoolAt(mxWp.xz)*uPoolK.x,uPoolL.w);   /* (the pools of lamp light, the same as the floor's: r3d-floor.js) */\n#endif\n }\nvMx=vec3(sin(vWxz.x*0.071+1.9*sin(vWxz.y*0.043+0.6))*sin(vWxz.y*0.059+1.4*sin(vWxz.x*0.037+2.1)),sin(vWxz.x*0.23+vWxz.y*0.17+2.0*sin(vWxz.y*0.13))*sin(vWxz.x*0.19-vWxz.y*0.21+1.3*sin(vWxz.x*0.11)),sin(vWxz.x*1.7+2.1*sin(vWxz.y*0.71+1.3))*sin(vWxz.y*1.45+1.7*sin(vWxz.x*0.63+0.4))+0.5*sin(vWxz.x*0.93-vWxz.y*1.21+2.0));   /* (the third: damp and dry patches as big as a car, 2 - 6 m, per vertex too) (speed: the 25-90 m damp and dry patches are slower than the vertices, so they are made per vertex, not per pixel) */\n";
const GL_VS_COLOR="#ifdef USE_COLOR\nvColor=mix(aCol0.rgb*aCol0.rgb,vColor,min(uNight.y,1.0));\n#endif\n";
const GL_FS_PARS=`#define MXIBL 0.30
#ifdef MX_STAD
varying float vPool;
#ifdef MX_SUNT
uniform vec2 uSd;
#endif
#else
uniform vec2 uSd; uniform vec2 uGk;   /* (outdoors: where the sun stands, flat; the ground's gain and how hard the light on its lumps is: r3d-dirt-light.js) */
#endif
uniform sampler2D uTrack; uniform sampler2D uMarks; uniform sampler2D uCrumb;
#ifdef MX_START
uniform vec4 uGt; uniform vec4 uGs; uniform vec4 uGb; uniform vec4 uGr;   /* uGr (the audit of the start): the METAL GRATE the bikes stand on (a stadium since 2016, outdoors since 2023): on, its front and its back end (m from the gate's mark) */
/* how much of a stretch w (one pixel) is covered by bars of width h, one every p metres: never a flicker, a plain grey far off */
float mxBI(float x,float p,float h){ float q=x/p; return floor(q)*h+min(fract(q)*p,h); }
float mxBox(float x,float a,float b,float w){ return clamp((min(x+w*0.5,b)-max(x-w*0.5,a))/w,0.0,1.0); }
float mxBars(float x,float p,float h,float w){ return clamp((mxBI(x+w*0.5,p,h)-mxBI(x-w*0.5,p,h))/w,0.0,1.0); }
#endif
uniform vec2 uWetK; uniform vec3 uLh;
#ifdef MX_STAD
uniform vec3 uFill; uniform float uFlG;
#endif
 uniform vec4 uTm; uniform vec3 uSheen; uniform vec4 uTun; uniform vec4 uTile; uniform vec4 uWear; uniform vec4 uNight; uniform vec4 uKey2;
varying vec4 vMy;
float mxHs(vec2 p){ p=fract(p*vec2(443.897,441.423)); p+=dot(p,p.yx+19.19); return fract((p.x+p.y)*p.x); }   /* (a hash without sin: the finest grain) */
/* THE RUTS THEY RIDE IN (difference 14: a motocross track lives from its ruts; there was not one). Grooves along the way they ride, across the racing line, no texture: the lateral distance d from the line is cut into cells
   (straights 60 cm, turns 90 cm); in each cell two grooves on paths of their own that wander along the lap (5 - 9 m a sway), in pieces of 2 - 6 m staggered by half a piece: one fades while the other runs on beside it,
   so they braid and run into each other, never a ruled stripe. Straights: 12 - 19 cm wide; turns: 2 - 3 main ruts 20 - 30 cm with a wall thrown up on the outside of the turn (o = its side). Never thinner than 8 cm.
   Where a pixel grows to more than half a groove, the grooves melt into the darker band they are (fw = metres a pixel across): no ladder of dashes in the distance.
   Out to 3 - 4.5 m from the line the older lines of the other riders, at six tenths (sec): the outside of a turn was a smooth beach, no rut in sight. Not up a jump's face (steeper than 20 degrees):
   they take it in a few lines, and ten grooves side by side up a face were corduroy.
   lx = how much the key light comes across the lane. -> (bottom 0..1, lip 0..1, the slope across in m/m, the wall's light: + toward the lamps, - away) */
#ifdef MX_STAD
#define MXLAMPS 0.50
#ifdef MX_HI
#define MXWLIT 0.75
#else
#define MXWLIT 1.45
#endif
#else
#define MXLAMPS 0.12
#define MXWLIT 0.75
#endif   /* (both walls of a groove catch some light: a stadium's lamp banks stand all round, outdoors the sky) */
float mxN1(float x,float c){ float i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f); return mix(fract(sin(i*12.9898+c*78.233)*43758.5453),fract(sin((i+1.0)*12.9898+c*78.233)*43758.5453),f); }
vec4 mxGrooves(float s,float d,float k,float o,float lx,float fw,float sec){
  float P=mix(0.60,0.90,k), W=mix(0.068,0.125,k), band=max(smoothstep(mix(1.9,1.4,k),mix(1.3,0.9,k),abs(d)),sec*smoothstep(mix(4.6,3.8,k),mix(3.6,2.8,k),abs(d))), aa=1.0-smoothstep(0.30*W,0.85*W,fw);
  if(band<=0.0||aa<=0.0) return vec4(0.20*band,0.12*band,0.0,0.0);   /* (render speed: off the grooved lane, or where a groove is finer than a pixel, the loop below returns exactly this) */
  float wp1=d*1.3+s*0.11+1.7, wp2=d*2.1-s*0.07+4.2, x=d/P+0.20*sin(wp1)+0.14*sin(wp2), xd=1.0+P*(0.26*cos(wp1)+0.294*cos(wp2)), c=floor(x), f=x-c;   /* (the lanes across are warped, so the grooves are 0.7 - 2 times P apart and draw together and apart over 50 - 90 m: no comb, no vinyl record in a turn; xd = how much the warp squeezes, to keep their width in metres) */
  vec4 r=vec4(0.0);
  for(int l=0;l<2;l++){ float fl=float(l), cc=c*1.731+fl*9.17+2.3, h1=fract(sin(cc*12.9898+3.1)*43758.5453), L=2.0+4.0*h1, q=s/L+h1*3.7+fl*0.5, j=floor(q), u=q-j;
    float h3=fract(sin(j*37.719+cc*11.31)*24634.63), w=W*(0.62+0.80*mxN1(s*0.55,cc+5.0)), room=max(0.0,0.5-1.95*w*xd/P), m=0.5+room*(mxN1(s/(5.0+4.0*h1)+h1*7.0,cc)*2.0-1.0);
    float env=step(0.12+0.25*fl,h3)*smoothstep(0.0,0.30,u)*smoothstep(1.0,0.70,u)*band*(1.0-fl*k);
    float t=(f-m)*P/(w*xd), a=abs(t), sg=sign(t), wk=env*k*step(0.0,t*o), wall=smoothstep(0.50,0.80,a)*(1.0-smoothstep(0.95,1.15,a)), lp=0.35+1.1*mxN1(s*2.3+sg*7.0,cc+3.0);
    r.x=max(r.x,env*smoothstep(0.70,0.20,a)); r.y=max(r.y,lp*(env*max(0.0,1.0-abs(a-1.55)*1.5)+wk*max(0.0,1.0-abs(a-1.75)*1.6)));   /* (the dark core narrower, the lit wall and the lip of crumbs wider: from 10 m a groove was a stripe of soot, its edge 0.21 against 0.16 beside it; now 0.25, a quarter of them 0.35) */
    r.w+=env*wall*(clamp(-sg*lx*1.6,-1.0,1.0)+MXLAMPS);
    r.z+=(env*(a<1.0?0.40*sg*smoothstep(0.42,0.92,a):(abs(a-1.40)<0.40?-0.07*lp*sign(a-1.40)*sg:0.0))+wk*lp*(abs(a-1.75)<0.625?-0.13*sign(a-1.75)*sg:0.0))/w; }   /* (the slopes: a flat floor 12 cm down, steep walls, a lip of 3 cm and a turn's wall of 9 cm that break and heap up every 40 cm: a round bottom with a smooth lip was a noodle) */
  return vec4(mix(0.20*band,r.x,aa),mix(0.12*band,r.y,aa),r.z*aa,clamp(r.w,-1.0,1.0)*aa); }
varying float vWet; varying float vTraf; varying vec2 vTm; varying vec2 vWxz; varying vec4 vDir; varying vec3 vMx; varying vec2 vSg;
#ifdef MX_HI
uniform sampler2D uWearT;
${GL_REL}
#endif
#if defined(MX_RUT)||defined(MX_START)
/* THE LINES THEY RODE (part 8, the art director: "at tier high the ruts look like wax noodles"; the grooves above were a formula beside the racing line). r3d-ruts.js keeps the lines the tyres really took, row by row;
   uGrv holds in every 12.5 cm cell the line whose middle lies in it (r = where in the cell, g = how worn it is, 0 = none). A pixel reads its own cell and the two beside it: a groove and its lips are 23 cm across.
   A groove 10 - 14 cm wide and 3 - 9 cm deep as it is worn, its edge pushed in and out by the crumbs (jag), a lip of dug dirt beside it; -> as mxGrooves: (bottom, lip, slope across, the wall's light).
   Its floor 0.6 at most: with the damp and the shade of its walls about half the light of the dirt beside it (at 1.0 the lines were drawn in ink) */
vec4 mxRutP(float d,float g,float w,float lx){
  float hw=0.05+0.02*w, t=d/hw, a=abs(t), sg=t<0.0?-1.0:1.0, dep=0.03+0.06*w;
#ifdef MX_HI
  float bot=min(1.0,0.72*uHe.x)*smoothstep(1.0,0.62,a), lip=uHe.x*max(0.0,1.0-abs(a-1.36)*2.6), wall=uHe.x*smoothstep(0.52,0.80,a)*(1.0-smoothstep(1.0,1.12,a));   /* (the lit tiers: a flat floor, a wall as cut with a spade, a narrow lip: a sharp unbroken edge) */
#else
  float bot=0.60*smoothstep(1.0,0.40,a), lip=max(0.0,1.0-abs(a-1.45)*2.2), wall=smoothstep(0.30,0.70,a)*(1.0-smoothstep(0.95,1.15,a));
#endif
#ifdef MX_HI
  float sl=a<1.0?3.2*dep*a*a*sg/hw:(a<1.9?1.22*dep*cos(3.49*(a-1.0))*sg/hw:0.0);
#else
  float sl=a<1.0?2.0*dep*t/hw:(a<1.9?1.22*dep*cos(3.49*(a-1.0))*sg/hw:0.0);
#endif
    /* (a round bottom; the lip a third of the depth high, from the wall out to 1.9 half widths) */
  return g*vec4(bot,lip,sl,wall*(clamp(-sg*lx*1.6,-1.0,1.0)+MXLAMPS)); }
#endif
#ifdef MX_RUT
uniform sampler2D uRuts; uniform vec4 uRt; uniform sampler2D uGrv; uniform vec4 uRg;
vec4 mxRutLines(vec2 uv,float jag,float lx){
  float x=uv.x*uRg.x, j=floor(x);
  vec4 q0=texture2D(uGrv,vec2((j+0.5)/uRg.x,uv.y)), q1=texture2D(uGrv,vec2((j-0.5)/uRg.x,uv.y)), q2=texture2D(uGrv,vec2((j+1.5)/uRg.x,uv.y));
  float fw=fwidth(x)*uRg.y;
  vec4 r=mxRutP((x-j-q0.r)*uRg.y+jag,q0.g,q0.g,lx)+mxRutP((x-j+1.0-q1.r)*uRg.y+jag,q1.g,q1.g,lx)+mxRutP((x-j-1.0-q2.r)*uRg.y+jag,q2.g,q2.g,lx);
#ifdef MX_HI
  float aa=1.0-smoothstep(0.045,0.14,fw), band=0.32*(q0.g+0.5*(q1.g+q2.g));
#else
  float aa=1.0-smoothstep(0.03,0.09,fw), band=0.25*(q0.g+0.5*(q1.g+q2.g));
#endif
    /* (where a pixel is wider than a third of a groove, the lines melt into the darker band they are: no dashes in the distance) */
  return vec4(mix(0.55*band,min(r.x,1.0),aa),mix(0.30*band,min(r.y,1.0),aa),r.z*aa,clamp(r.w,-1.0,1.0)*aa); }
#endif
`;
/* (the fresh eyes, rounds 3 and 4: 'noodles with hairpin kinks'. The TV's mesh has a row a metre: in a hairpin the lane between two rows is a chord, 10 - 20 cm inside the true arc on the outside of the turn, and all that is
   laid by the metres across the lane, ruts, tyre tracks, water, had a corner on every row. The place across is put back onto the arc here: a parabola over the chord, no triangle more) */
const GL_MAP=`float mxSg=2.0*vSg.x*(1.0-vSg.x)*vSg.y, mxDz=vDir.z+mxSg*0.125; vec2 mxTm=vec2(vTm.x,vTm.y+mxSg);
#define vTm mxTm
vec2 mxUv=vec2(vTm.x*uTm.x,(vTm.y+uTm.y)*uTm.z);
vec4 mxT=texture2D(uTrack,mxUv);
#ifdef MX_RUT
vec4 mxQ=texture2D(uRuts,vec2(mxUv.y,mxUv.x+uRt.x));   /* (part 8: a row's texel is read at its own row: it was read a row late) */
float mxDp=clamp((0.5-mxQ.a)*8.0,0.0,1.0); mxDp=mxDp>0.0?mxDp*(0.40+0.60*smoothstep(-0.35,0.45,sin(vTm.x*0.83+2.1*sin(vTm.x*0.21+vTm.y*1.3))*sin(vTm.y*2.7+vTm.x*0.29+1.1))):0.0; float mxLp=clamp((mxQ.a-0.5)*18.0,0.0,1.0), mxPo=0.0, mxUse=mxQ.b;   /* (a trench deepens and shallows along its 3 - 8 m: one dug the same the whole way down a hill was a stripe, and the rain's water a barcode in it) */   /* the trench (1 = 10 cm), the loose lip, the polish (r3d-ruts.js texRow) */
#endif
vec4 mxM=texture2D(uMarks,vec2(vTm.x*uTile.x,mxDz*uTile.y),-0.4);
#ifndef MX_SUNT
vec4 mxC=texture2D(uCrumb,vWxz*uTile.z);   /* (the clods' light is baked: a sharper mip only shimmers it into chips) */
#else
vec2 mxCu=vec2(dot(vWxz,uSd),dot(vWxz,vec2(-uSd.y,uSd.x)))*uTile.z;   /* (the same clods outdoors, the tile turned until its baked sun stands where the round's sun stands) */
#ifdef MX_HI
float mxVd=length(vViewPosition); vec2 mxDx=dFdx(mxCu)*uHf.x, mxDy=dFdy(mxCu)*uHf.x; float mxLa=0.25*log2(max(abs(mxDx.x*mxDy.y-mxDx.y*mxDy.x)*max(dot(mxDx,mxDx),dot(mxDy,mxDy)),1e-20)*1.0995e12);   /* (the level of the second and third size, read once each: half way between the sharp and the safe one; the slant filter of 8 reads only for the first size) */
vec4 mxC=texture2D(uCrumb,mxCu,uHf.z); if(vMy.x>0.90){ vec2 o=mxRel(mxCu,uSd,uTile.z,vViewPosition,mxVd,mxDx,mxDy); if(o!=vec2(0.0)) mxC=textureGrad(uCrumb,mxCu+o,mxDx,mxDy); }   /* (the read with its own steps, the dear one, only where the relief has moved the point) */
#else
vec4 mxC=texture2D(uCrumb,mxCu);
#endif
#endif
float mxGv=0.0, mxGd=0.0; vec2 mxGw=vec2(0.0);
#ifdef MX_HI
{ vec4 w=texture2D(uWearT,mxUv);
#ifndef MX_SUNT
  vec4 c2=texture2D(uCrumb,vWxz*uTile.z*0.7299+vec2(0.57,0.29)); mxC=mix(mxC,c2,clamp((c2.a-mxC.a)*2.5+vMx.x*2.0+0.5,0.0,1.0));   /* (the floor's two sizes, the higher crown wins) */
#else
  vec4 c2=textureLod(uCrumb,vec2(mxCu.x,-mxCu.y)*0.7299+vec2(0.57,0.29),mxLa-0.454); c2.b=1.0-c2.b; mxC=mix(mxC,c2,clamp((c2.a-mxC.a)*2.5+vMx.x*2.0+0.5,0.0,1.0)*smoothstep(0.35*uHe.w,0.9*uHe.w,mxVd+(1.0-min(uHe.z,1.0))*20.0));   /* (not where the relief stands: it is the first size's) */   /* (the second size, mirrored across the sun's own line: other clods, the same light) */
#endif
  mxGv=w.a<0.995?smoothstep(w.a,w.a+0.07,uWear.x):0.0; mxGd=w.b*mxGv; mxGw=(w.rg*2.0-1.0)*mxGv; }
#endif
#ifdef MX_SUNT
mxC.gb=0.5+(mxC.g-0.5)*uSd+(mxC.b-0.5)*vec2(-uSd.y,uSd.x);   /* (the slopes back into the world's x and z) */
#endif
#ifdef MX_CLOD
float mxSt=1.0-smoothstep(0.55,0.85,vMy.x);
#ifndef MX_SUNT
#define MXWALL vec2(vTm.x*0.419-vMy.y*1.04,vTm.x*0.908+vMy.y*0.48)
#else
#define MXWALL vec2(vMy.y*1.15,vTm.x)
#endif
if(mxSt>0.0){ vec4 cw=texture2D(uCrumb,MXWALL*uTile.z+vec2(0.31,0.77)); mxC=mix(mxC,cw,clamp((cw.a-mxC.a)*2.5+(mxSt-0.5)*6.0+0.5,0.0,1.0)); }   /* (a wall: the tile stood up, along the lap and up the height, turned so that its key light falls from above: the lit tops face up, the shade hangs under every clod) */
/* A STADIUM'S LOOSE DIRT IS THE FLOOR'S (difference 1): the clod tile with its light baked in (r3d-dirt-clods.js), read in world space like the floor, so a lane's loose edge and the floor beside it are one soil.
   Its light is turned into the loose tile's terms for the rest of the shader: r = tone about 0.5, gb = the slopes (a third: the light is in the tile already), a = 0.81 + an eighth of a clod's crown (crowns go loose first) */
float mxFm=mxC.r*3.0;
#ifdef MX_HI
{ float fk=uHd.z*smoothstep(uHf.y,uHf.y*3.5,mxVd); mxFm*=mix(1.0,clamp(textureLod(uCrumb,vec2(mxCu.x,-mxCu.y)*0.2857+vec2(0.17,0.63),mxLa-1.807).r*3.0,0.12,3.2),fk); }   /* (the fists: clods of 10 - 35 cm, lit and shaded as the small ones, where the small ones melt into one tone) */
mxFm=pow(max(mxFm,0.0),uHd.x);
#else
#ifdef MX_STAD
mxFm+=-0.20*max(mxFm-1.0,0.0)+0.10*max(1.0-mxFm,0.0);   /* (the join, the eight pictures: the crowns lifted by a fifth more read as golf-ball gravel from every lens; a fifth less: dark packed clay with its clods in it) */
#else
mxFm+=0.12*mxFm*max(mxFm-1.0,0.0);
#endif
#endif
 #ifndef MX_STAD
#if NUM_DIR_LIGHTS > 0
mxFm=1.0+(mxFm-1.0)*uGk.y*mix(0.45,1.0,smoothstep(-0.05,0.28,dot(normalize(vNormal),directionalLights[0].direction)));   /* (a face turned from the sun: the sky alone lights its clods: no hard shadows there) */
#endif
#endif
 mxFm=mix(mxFm,1.0+(mxFm-1.0)*0.55,mxSt);   /* (softer on a wall: seen face on, a wall's black gaps join into a net) */
mxC=vec4(clamp(0.5+(mxFm-1.0)*0.09,0.0,1.0),0.5+(mxC.g-0.5)*0.35,0.5+(mxC.b-0.5)*0.35,0.814+0.12*mxC.a);
#endif
#ifdef MX_START
vec4 mxRg=vec4(0.0);   /* (the start has its own grooves, below) */
#ifndef MX_CLOD
/* (outdoors the 1 to 4 cm crumbs are gone from 10 m on and the straight was a smooth brown sheet: the same tile once more, turned and 3.4 times as big: the clods of 5 to 25 cm a dug and watered field shows from there) */
vec2 mxC2v=vec2(0.8*vWxz.x-0.6*vWxz.y,0.6*vWxz.x+0.8*vWxz.y)*uTile.z*0.29; vec4 mxC2=texture2D(uCrumb,mxC2v,-0.5); float mxFa=0.45+0.55*smoothstep(3.0,13.0,length(vViewPosition));
#endif
/* THE START STRAIGHT (the dirt look-target): groomed soil of the track's own colour; in front of each gate place a short spun-out rut (2 - 3 m, the rear wheel's). Part 8 (the art director: "start fields with black hair
   cracks ... 8 to 12 lengthwise ruts instead of cracks"; the seven tyre marks were drawn by their edges only): further on TEN LONG RUTS toward the first turn, drawing together as the field does, each on a path of its own
   (13 cm in 5 m at most), stronger and fainter by turns, the groove the riders dig on the lap (mxRutP): a round damp bottom, walls lit and in shade, a crumbled edge and lip. vTraf = how far inside the lap's own lane this point lies (m, minus = outside): the sheet ends there along a ragged line.
   vTm = (m along the start, m across); uGt = (the gate's place along it, the pitch of the gate places, how many, the start's length) */
float mxU=abs(vDir.w), mxS=vTm.x, mxLat=vTm.y, mxWr=0.0;
float mxBl=sin(vWxz.x*0.23+1.4*sin(vWxz.y*0.15))*sin(vWxz.y*0.19+1.2*sin(vWxz.x*0.12+0.7));
float mxX=(mxLat+uGt.y*(uGt.z-1.0)*0.5)/uGt.y, mxKs=floor(mxX+0.5), mxDl=(mxX-mxKs)*uGt.y, mxIn=step(-0.5,mxKs)*step(mxKs,uGt.z-0.5), mxH=fract(sin(mxKs*12.9898+4.1)*43758.5), mxQ=mxS-uGt.x, mxLn=1.3+3.0*mxH, mxWb=0.035*sin(mxQ*2.3+mxH*20.0), mxEd=vTraf;
/* (behind the gate, outdoors, the soil ends in trodden patches and in the tracks of the bikes that rolled up to their places, 4 to 8 m back; it was one scalloped line from side to side) */
if(mxQ<-2.4&&uGb.w>0.5){ float hb=fract(mxH*23.7), tk=0.0; mxEd+=2.6+1.6*sin(vWxz.x*0.83+1.9*sin(vWxz.y*0.61))*sin(vWxz.y*1.07+1.6*sin(vWxz.x*0.47))+0.7*sin(vWxz.x*2.9+1.3*sin(vWxz.y*2.1))*sin(vWxz.y*3.3)-tk*(0.8+3.6*hb); }
if(uGb.w>0.5) mxEd=max(mxEd,(mxU-1.0)*6.0-1.45+1.0*sin(vWxz.x*0.41+1.7*sin(vWxz.y*0.29+0.6))*sin(vWxz.y*0.53+1.5*sin(vWxz.x*0.23))+0.45*sin(vWxz.x*1.7+1.2*sin(vWxz.y*1.3))*sin(vWxz.y*1.9+0.8));   /* (the straight's sides outdoors: the soil thinned out over the land in bites and tongues of a stride; they were two lines along a ruler) */
if(mxEd+(mxC.r-0.5)*0.7+0.16*sin(vWxz.x*2.3+vWxz.y*1.1)>0.22) discard;
/* the sun's shadow of the gate and of the banner tower over it, on the strip (outdoors, the TV's picture, which has no shadow maps): uGs = how far a shadow runs per metre of height (along the start, across it), how dark, how high the frames stand
   now (0: down); uGb = the frames' and the tower's place along the start (from the gate's mark), the uprights' pitch, outdoors */
float mxSh=0.0;
if(uGs.z>0.0){ float gW=uGt.y*uGt.z*0.5, hq=(mxQ-uGb.x)/uGs.x, hw1=max(fwidth(mxQ/uGs.x),1e-3)+0.012;
  if(hq>-0.05&&hq<uGs.w+0.05){ float l0=mxLat-hq*uGs.y, wl=max(fwidth(l0),1e-3)+0.008, sx=(l0+gW)/uGt.y, in1=step(-gW,l0)*step(l0,gW);
    mxSh=in1*max(max(mxBox(hq,uGs.w-0.055,uGs.w,hw1),mxBox(hq,0.0,0.075,hw1)),max(mxBox(hq,0.235,0.271,hw1)*step(0.45,uGs.w),mxBars(l0+gW+0.012,uGb.z,0.032,wl)*step(hq,uGs.w)*step(0.0,hq))); }
  hq=(mxQ-uGb.y)/uGs.x; if(hq>0.0&&hq<7.3){ float l0=mxLat-hq*uGs.y, sp=gW+1.1, wl=max(fwidth(l0),1e-3)+0.05, al=abs(l0), bw=clamp(sp*0.48,2.5,4.75);
    float tz=abs(fract(l0/1.6)-0.5)*2.0, tr=max(max(mxBox(hq,6.60,6.72,hw1),mxBox(hq,7.10,7.22,hw1)),0.8*mxBox(hq,6.66+0.48*tz,6.73+0.48*tz,hw1+0.04))*step(al,sp);
    mxSh=max(mxSh,max(max(tr,0.62*mxBox(hq,6.62-bw*0.21,6.62,hw1+0.05)*mxBox(al,-bw,bw,wl+0.12)),mxBox(al,sp-0.17,sp+0.17,wl))*0.94); }
  mxSh*=uGs.z; }
float mxH2=fract(mxH*7.31), mxH3=fract(mxH*13.7), mxEg=(mxC.r-0.5)*0.16, mxW2=mxWb+(mxH3-0.5)*0.55;   /* (no two places dug alike: length, depth, a torn edge, at some a second older rut beside it) */
float mxRu=mxIn*max((1.0-smoothstep(0.05,0.13,abs(mxDl-mxWb)+mxEg))*(0.40+0.60*mxH2)*(1.0-smoothstep(mxLn*0.35,mxLn,mxQ)),(1.0-smoothstep(0.04,0.12,abs(mxDl-mxW2)+mxEg))*0.45*step(0.4,mxH2)*(1.0-smoothstep(0.2,1.0+2.0*mxH3,mxQ)))*mix(smoothstep(-2.0-0.5*mxH2,-1.2,mxQ),smoothstep(uGr.y+0.05,uGr.y+0.55,mxQ),uGr.x), mxGe=sign(mxDl-mxWb)*mxRu*(1.0-mxRu)*4.0;
/* the grate: one panel a place, a flat frame round it, two straps the tyre stands between, cross bars every 5 cm, rods every 11 cm; 3 cm high, so from low down one sees the bars' dark sides and hardly the dirt between them */
float mxGp=0.0, mxGt=0.0, mxGs=0.0;
if(uGr.x>0.5&&mxQ<uGr.y+0.1&&mxQ>uGr.z-0.1){ vec2 gd=normalize(vDir.xy); vec3 gv=normalize((vec4(vViewPosition,0.0)*viewMatrix).xyz); float gy=max(gv.y,0.06), ga=clamp(dot(gv.xz,gd)/gy,-6.0,6.0)*0.03, gl=clamp(dot(gv.xz,vec2(-gd.y,gd.x))/gy,-6.0,6.0)*0.03, wa=max(fwidth(mxQ),1e-4), wl=max(fwidth(mxLat),1e-4);
  float ge=min(uGt.y*0.5-0.028-abs(mxDl),min(uGr.y-mxQ,mxQ-uGr.z)), gw=max(wa,wl); mxGp=mxIn*clamp(ge/gw+0.5,0.0,1.0);
  float t1=mxBars(mxQ,0.05,0.010,wa), s1=mxBars(mxQ+max(-ga,0.0),0.05,min(0.05,0.010+abs(ga)),wa), t2=mxBars(mxDl+0.5,0.11,0.009,wl), s2=mxBars(mxDl+0.5+max(-gl,0.0),0.11,min(0.11,0.009+abs(gl)),wl), st=clamp((0.016-abs(abs(mxDl)-0.110))/wl+0.5,0.0,1.0), fr=clamp((0.040-ge)/gw+0.5,0.0,1.0);
  mxGt=max(max(t1,t2),max(st,fr)); mxGs=max(max(s1,s2),mxGt); }
#ifdef MX_STAD
float mxJg=0.0;
#else
float mxJg=(mxC.a-0.86)*0.42+(mxFm-1.0)*0.016;
#endif
{ float lx=dot(vec2(-vDir.y,vDir.x)/max(length(vDir.xy),1e-3),uLh.xy)*uLh.z, en=max(uGt.x+30.0,uGt.w), cv=smoothstep(uGt.x+6.0,en,mxS), go=smoothstep(uGt.x-1.0,uGt.x+0.6,mxS)*(1.0-0.55*smoothstep(uGt.x+12.0,en,mxS))*mix(1.0,smoothstep(uGr.y+0.05,uGr.y+0.55,mxQ),uGr.x);
  for(int mi=0;mi<10;mi++){ float fi=float(mi), h=fract(sin(fi*7.13+1.3)*4375.85), l0=(floor((fi+0.5)*uGt.z/10.0)-(uGt.z-1.0)*0.5)*uGt.y,
    l=mix(l0,l0*0.38+(h-0.5)*0.8,cv)+0.06*sin(mxS*0.12+h*6.3)+0.04*sin(mxS*0.05+h*17.0)+0.035*sin(mxS*0.45+h*9.0), d=mxLat-l;
    if(abs(d)<0.25){ float g=(0.45+0.45*h)*go*(0.55+0.45*mxN1(mxS*0.09,h*13.0+fi)); mxRg+=mxRutP(d+mxJg,g,g,lx); } }   /* (after the grate, if there is one: the bikes stand on steel) */
  float aa=1.0-smoothstep(0.03,0.09,fwidth(mxLat)); mxRg=vec4(mix(0.12*go,min(mxRg.x,1.0),aa),min(mxRg.y,1.0)*aa,mxRg.z*aa,clamp(mxRg.w,-1.0,1.0)*aa); }   /* (far off the grooves melt into the field's darker tone: no dashes) */
float mxG=mxRu;
float mxLs=mxT.a*0.40+0.42*smoothstep(0.80,1.0,mxU)+0.4*smoothstep(1.0,1.25,mxU)+0.16*mxBl+0.10-0.55*mxG-0.5*mxRg.x+0.50*mxRg.y+(mxC.r-0.5)*1.5+(mxC.a-0.94)*0.3;
#else
float mxWr=clamp(uWear.x*vTraf,0.0,1.0);
float mxLs=mxT.a*0.62*(0.55+0.45*min(uNight.y,1.0))*(1.0-0.65*mxWr)+vDir.w+0.14+(mxC.r-0.5)*1.4+(mxC.a-0.85)*2.0;
#ifdef MX_STAD
mxLs-=0.35*mxSt*(1.0-0.6*smoothstep(0.35,0.0,vMy.y-vMx.z*0.05));   /* (a stadium's walls, the berms' backs and the lanes' sides, are cut by the dozer: packed patches between the clods) */
#endif
float mxDl=mxDz*8.0; vec2 mxAc=vec2(-vDir.y,vDir.x)/max(length(vDir.xy),1e-3);
#ifdef MX_STAD
#define MXJAG 0.0
#else
#define MXJAG ((mxC.a-0.86)*0.42+(mxFm-1.0)*0.016)   /* (a groove's edge crumbles: the lumps themselves push it in and out by 2 - 3 cm: it was a pipe laid in the ground) */
#endif
#ifdef MX_RUT
vec4 mxRg=mxRutLines(vec2(mxUv.y,mxUv.x+uRt.x),MXJAG,dot(mxAc,uLh.xy)*uLh.z);   /* (part 8: the lines the riders took, as worn as they have ridden them) */
#else
vec4 mxRg=mxGrooves(vTm.x,mxDl+MXJAG,smoothstep(0.15,0.5,abs(vMy.z)),vMy.z>0.0?-1.0:1.0,dot(mxAc,uLh.xy)*uLh.z,fwidth(mxDl),0.60*smoothstep(0.82,0.94,vMy.x))*(0.75+0.25*min(uNight.x,1.0))*(1.0-smoothstep(0.10,0.28,abs(vMy.w)*0.5));   /* (where the racing line swings across faster than 1 m in 4 - 10, the grooves that follow it would fold into chevrons: they fade there) */   /* (the ruts: from practice they are there at the first gate, deeper as the night goes on) */
#endif
mxLs+=0.50*mxRg.y-0.5*mxRg.x;   /* (a groove's bottom is packed, its lips and walls loose) */   /* (the line goes over to loose dirt by the crumbs' own height and tone: a ragged edge, never a clean stripe) */   /* (number 30 E: the loose tile's own height (its cavity) lifts the clods out of the packed line) */
#endif
#ifdef MX_RUT
mxPo=smoothstep(0.1,0.9,mxUse)*uRt.w;   /* (the groomed dirt has hardly a track on it: the tyre tracks grow where the bikes ride) */
#endif
float mxK=smoothstep(0.36,0.62,mxLs), mxSl=mxDz*8.0, mxBr=mxK<1.0?smoothstep(-0.9,0.8,sin(vTm.x*0.33+2.1*sin(mxSl*0.8+vTm.x*0.07))+sin(vTm.x*0.19-mxSl*0.9)):0.0, mxTw=uTile.w*mix(0.62,1.0,mxBr);
#ifdef MX_RUT
mxTw*=mix(0.62,1.0,smoothstep(0.0,0.45,mxUse));
#endif   /* (the tracks are not equally fresh everywhere: no even wood grain) */
float mxPk=(1.0-mxK)*mxTw;   /* (render speed: mxK comes first; on loose dirt (mxK 1) the band noise is not used) */
#ifdef MX_CLOD
float mxCl=mxFm*0.80;   /* (the loose lane as dark as the floor beside it: GL_COLOR gives the loose a fifth more than the packed) */
#else
float mxCl=mxC.r*2.0; mxCl*=mix(1.0,sqrt(mxCl),0.75); mxCl*=mxCl*0.35+0.65;
#endif   /* (a little more tone contrast: from 10 m only the lumps and their shadows are left) */
float mxMp=vMx.z;   /* (damp and dry patches as big as a car, 2 - 6 m) */
float mxMc=vMx.x, mxMd=vMx.y;   /* (large damp and dry patches, 20-90 m: the colours stay alive at a distance) */
#ifdef MX_STAD
#ifdef MX_HI
#define MXLIP 0.40   /* (at 0.90 the edges of the grooves were white cords) */
#else
#define MXLIP 0.90
#endif
#ifdef MX_HI
float mxPc=1.0+(mxFm-1.0)*uHd.y*(1.0-0.80*mxRg.x);
#else
float mxPc=1.0+(mxFm-1.0)*0.38*(1.0-0.80*mxRg.x);
#endif
   /* (a stadium's racing line: packed, darker, but the floor's crumbs and clods pressed into it at a third of their light, not a smooth strip: 'nothing at all' at the lens. A groove's bottom pressed flatter still: the same pebbles showed through, a stripe painted on) */
#else
#define MXLIP 0.22
#ifdef MX_HI
float mxPc=1.0+(mxFm-1.0)*uHd.y*(1.0-0.75*mxRg.x);
#else
float mxPc=1.0+(mxFm-1.0)*0.56*(1.0-0.75*mxRg.x);
#endif
   /* (outdoors too: the crumbs lie pressed into the packed line, half as high as beside it) */
#endif
float mxLu=mix((1.0+(mxM.r*2.0-1.0)*mxTw)*(1.06-0.12*mxBr)*mxPc,mxCl,mxK); mxLu*=mix(sqrt(mxLu),1.0,mxK); mxLu*=(1.0+0.07*mxMd)*(1.0+0.06*mxMp);   /* (difference 1 a: two neighbouring patches differ by 12 % at most: at 17 and 16 % they were a camouflage) */   /* (the look target: the loose tile's tone is used once, not squared: no light flakes) */
#ifdef MX_CLOD
float mxAO=mix(1.0,mxT.b,0.55*uNight.w)*mix(mix(1.0,mxM.a,mxTw),1.0,mxK);   /* (the clods' shade is in their light already) */
#else
float mxAO=mix(1.0,mxT.b,0.55*uNight.w)*mix(mix(1.0,mxM.a,mxTw),mxC.a,mxK);
#endif
mxLu*=(1.0-0.66*mxRg.x)*(1.0+MXLIP*mxRg.y)*(1.0+MXWLIT*max(mxRg.w,0.0)-0.50*max(-mxRg.w,0.0)); mxAO*=1.0-0.25*mxRg.x;   /* (a rut: its bottom dark and damp, its wall toward the lamps lit (the edge of 0.40 his pictures show), the other in shade, the lips dry crumbs; on the TV's plain light the normals alone did not show it at 2 - 6 pixels) */
float mxPud=uWetK.y*smoothstep(0.80,0.50,mxT.b*mix(1.0,mxC.a,0.5)+0.12*mxMc);   /* (rain: puddles lie in the hollows of the relief and of the crumbs, and mirror the sky and the lamps) */
float mxWet=clamp(vWet+0.12*mxMp+(1.0-mxT.b)*0.4*uNight.w+mxWr*0.22+mxGd*0.5-mxK*0.22+0.2*mxMc+uWetK.x+mxPud+0.35*mxRg.x*min(1.0,uWetK.x*2.0)*clamp(0.5+0.8*mxMp,0.0,1.0),0.0,1.0);
#ifdef MX_HI
mxWet=clamp(mxWet+uHe.y*0.42*smoothstep(0.02,0.62,0.62*mxMc+0.30*mxMp+0.25*mxMd),0.0,1.0);   /* (the lit tiers: where the water truck stood, patches of 5 - 30 m, dark and clearly bounded) */
#endif
#ifdef MX_RUT
mxWet=clamp(mxWet+uRt.z*(0.65*mxDp+0.5*mxPo)*(1.0-0.7*mxLp)+0.55*mxRg.x,0.0,1.0);   /* (part 8: the bottom of a line is damp, darker soil even on a dry day, a little shine in it) */ mxAO*=1.0-uRt.z*0.72*smoothstep(0.03,0.6,mxDp); mxLu*=(1.0-uRt.z*(0.36*mxDp+0.30*mxPo))*(1.0+uRt.z*0.30*mxLp);
#endif
#ifdef MX_START
mxLu=mix(mxLu,1.0,0.25*(1.0-mxK))*(1.0+0.14*mxBl)*(1.0-0.46*mxG)*0.80; mxWet=clamp(mxWet+0.30*mxG+0.40*mxRg.x-0.10*mxBl,0.0,1.0);   /* (part 8: the long ruts are shaded with the lap's (mxRg, above); here their damp floor) */
#ifndef MX_CLOD
mxLu*=0.46*(1.0+1.5*(mxC.r-0.5)+1.0*(mxC.a-0.85))*clamp(1.0+0.05*mxFa+mxFa*((2.3+5.0*smoothstep(16.0,40.0,length(vViewPosition)))*(mxC2.r-0.5)+(1.6+1.6*smoothstep(16.0,40.0,length(vViewPosition)))*(mxC2.a-0.85)),0.12,1.7); mxAO*=mix(1.0,mxC2.a,0.8*mxFa);   /* (watered before every start: a good deal darker than the land round it) */
#endif
/* (earth lies on the steel in places; between the bars it is dark) */
float mxGc=mxGp*(1.0-0.80*smoothstep(0.44,0.74,mxC.r+0.16*mxBl+0.12*sin(vWxz.x*3.1+2.0*sin(vWxz.y*2.3))*sin(vWxz.y*2.7))); mxGt*=mxGc; mxGs*=mxGc; mxLu*=1.0-0.45*mxGp*(1.0-mxGs); mxWet=mix(mxWet,0.80,mxGt); mxK*=1.0-mxGs;
#endif
`;
const GL_COLOR=`float mxL0=dot(diffuseColor.rgb,vec3(0.30,0.59,0.11));   /* (the venue's palette, before the crumbs and tracks: what the pull below reads) */
#ifdef MX_STAD
#ifdef MX_HI
diffuseColor.rgb*=uHc*uFlG*vPool*uHd.w*(1.0+0.20*mxSt)*mix(vec3(1.025,0.99,0.95),vec3(1.05,0.985,0.90),mxK)*clamp(mxLu,0.05,2.8)*   /* (the lit tiers: the film of the TV at exposure 1.42 since version 129, and the sky's light on top: as bright as the TV's lane, as the floor beside it) */
#else
diffuseColor.rgb*=uFlG*vPool*1.00*(1.0+0.30*mxSt)*mix(vec3(1.02,0.99,0.95),vec3(1.05,0.985,0.90),mxK)*clamp(mxLu,0.06,3.6)*   /* (the packed line and a groove's floor the same warm soil, a little less red: white (1,1,1) turned them grey) (1 + 0.3 x a wall: the lamp banks stand all round, a face turned away from the key still has the others' light; the TV's plain rig has one) */   /* (the clods' baked light keeps its black gaps and bright crowns: clamped to 0.3 - 1.7 they were flat pale flakes; the floor's warm brown) */
#endif
#else
#ifdef MX_HI
diffuseColor.rgb*=uHc*uHd.w*(1.0-0.30*uHe.y*smoothstep(0.35,0.95,mxWet));
#endif
diffuseColor.rgb*=uGk.x*clamp(mxLu,0.06,3.4)*(1.0+0.10*uWetK.x)*   /* (outdoors wet earth is darker than dry, and only its water shines) */
#endif
#ifdef MX_STAD
#ifdef MX_HI
(1.0-0.30*uHe.y*smoothstep(0.35,0.95,mxWet))*
#endif
(1.0+1.3*uWetK.x)*
#endif
(1.0-0.22*smoothstep(0.35,1.0,mxWet))*mix(vec3(1.0),vec3(1.12,0.97,0.82),smoothstep(0.3,1.0,mxWet))*(1.0-0.42*mxPud)*(1.0+0.16*mxK*(1.0-vWet))*mix(1.0-uWear.z,1.0-0.35*uWear.z,mxK*(1.0-vWet));
{ float mxLm=dot(diffuseColor.rgb,vec3(0.30,0.59,0.11)); diffuseColor.rgb=mix(vec3(mxLm),diffuseColor.rgb,1.06)*vec3(1.03,0.99,0.95)
#ifdef MX_STAD
*clamp(pow(0.15/max(mxL0,0.01),0.40),0.78,1.35)
#endif
; }   /* (a pale venue palette is pulled down, a dark one up: the ground sits where his pictures do, middle 0.24 - 0.32. Difference 1: by the palette's own brightness, not the pixel's: read per pixel it squeezed every crumb's light and dark to the power 0.6) */   /* (the dirt on his pictures is a warm, saturated brown, 1 : 0.76 : 0.63, not grey) */
#ifdef MX_START
{ vec3 gS=vec3(0.098,0.096,0.095)*(0.70+0.60*mxC.r);
#ifdef MX_STAD
  gS*=vPool*0.80;
#endif
  diffuseColor.rgb=mix(diffuseColor.rgb,gS*mix(0.30,1.0,clamp(mxGt/max(mxGs,1e-3),0.0,1.0)),mxGs); }   /* (galvanised steel, dull; its sides in the shade) */
#endif
#ifdef MX_RUT
diffuseColor.rgb*=mix(vec3(1.0),vec3(0.80,0.77,0.74),clamp(mxPo*(1.0-mxLp)*uRt.z,0.0,1.0))*mix(vec3(1.0),vec3(1.30,1.16,0.92),mxLp*0.8*uRt.z)*mix(vec3(1.0),vec3(0.90,0.82,0.74),mxDp*0.6*uRt.z);   /* blue-black polish on the used line, dry pale loose dirt on the lips, a damp warm dark trench floor */
#endif
`;
const GL_NORMAL=`vec3 mxNg=normal;
{ vec2 d=normalize(vDir.xy), gt=(mxT.rg*2.0-1.0)*uTun.x*(1.0-0.35*mxWr)*uNight.z+(mxM.gb*2.0-1.0)*uTun.y*mxPk+mxGw*uTun.x;
#ifdef MX_RUT
  gt+=(mxQ.rg*2.0-1.0)*uTun.x*uRt.y+(mxC.gb*2.0-1.0)*uTun.z*uRt.y*(0.5*mxLp+0.22*smoothstep(0.35,1.0,mxUse));   /* (loose lips and the most ridden ground are chewed up: roost, clods) */
#endif
#ifdef MX_START
  gt.y+=mxGe*0.32+mxRg.z*uTun.x*0.6;   /* (the start's grooves: at 0.55 their walls caught the lamps white, steel cables on the floor) */
#else
  gt.y+=mxRg.z*uTun.x;
#endif
  vec2 g=d*gt.x+vec2(-d.y,d.x)*gt.y+(mxC.gb*2.0-1.0)*uTun.z*mxK;
  float mxNr=1.0-smoothstep(2.5,7.0,length(vViewPosition));
  if(mxNr>0.001){ /* the finest layer (2 - 8 mm grain), made by arithmetic, no texture read: it fades out under 7 m, where the tile's own crumbs take over */
    vec2 q1=vWxz*170.0, i1=floor(q1), f1=fract(q1), u1=f1*f1*(3.0-2.0*f1), q2=vWxz*47.0+7.3, i2=floor(q2), f2=fract(q2), u2=f2*f2*(3.0-2.0*f2);
    vec4 a1=vec4(mxHs(i1),mxHs(i1+vec2(1.0,0.0)),mxHs(i1+vec2(0.0,1.0)),mxHs(i1+vec2(1.0,1.0))), a2=vec4(mxHs(i2),mxHs(i2+vec2(1.0,0.0)),mxHs(i2+vec2(0.0,1.0)),mxHs(i2+vec2(1.0,1.0)));
    vec2 g1=vec2((a1.y-a1.x)*(1.0-u1.y)+(a1.w-a1.z)*u1.y,(a1.z-a1.x)*(1.0-u1.x)+(a1.w-a1.y)*u1.x)*6.0*vec2(f1.x*(1.0-f1.x),f1.y*(1.0-f1.y));
    vec2 g2=vec2((a2.y-a2.x)*(1.0-u2.y)+(a2.w-a2.z)*u2.y,(a2.z-a2.x)*(1.0-u2.x)+(a2.w-a2.y)*u2.x)*6.0*vec2(f2.x*(1.0-f2.x),f2.y*(1.0-f2.y));
    g+=(g1*0.020+g2*0.045)*mxNr*(0.5+0.5*mxK); }
#ifdef MX_START
#ifndef MX_CLOD
  { vec2 n2=mxC2.gb*2.0-1.0; g+=uTun.z*2.2*mxFa*vec2(0.8*n2.x+0.6*n2.y,0.8*n2.y-0.6*n2.x); }
#endif
  g*=1.0-0.85*mxGs;
#endif
  normal=normalize(normal-mat3(viewMatrix)*vec3(g.x,0.0,g.y)); normal=normalize(mix(normal,mxNg,mxPud)); }
`;
/* the light: hollows are darker; packed wet clay shines toward the lamps and at a low angle */
const GL_AO_LO=GL_KEY2+ROUGH_SOIL+`reflectedLight.indirectDiffuse*=mxAO*mxAO; reflectedLight.directDiffuse*=mix(1.0,mxAO,0.85);
#ifdef MX_START
reflectedLight.directDiffuse*=1.0-mxSh; reflectedLight.indirectDiffuse*=1.0-0.18*mxSh;
#endif
{ float ws=smoothstep(0.52,1.05,mxWet)*(1.0-0.8*mxK); if(ws>0.0||mxPud>0.0){ vec3 V=normalize(vViewPosition); float fr=1.0-max(dot(normal,V),0.0); fr*=fr; fr*=fr; float sp=0.0;   /* (speed: dry dirt has no sheen: its pixels skip the whole block, the picture is the same) */
#if NUM_DIR_LIGHTS > 0
  sp=max(dot(normal,normalize(directionalLights[0].direction+V)),0.0)+uKey2.w*1.4*max(dot(normal,normalize(mat3(viewMatrix)*uKey2.xyz+V)),0.0); sp*=sp; sp*=sp; sp*=sp; sp*=0.5;
#endif
  reflectedLight.directDiffuse+=(uSheen*0.55+diffuseColor.rgb*3.0)*(ws*(sp*uTun.w+fr*0.04)*mxAO*mxAO*mxLu)+uSheen*mxPud*(fr*0.30+sp*uTun.w*8.0+0.20); } }
`;
const GL_AO_HI=GL_KEY2+ROUGH_SOIL+`reflectedLight.indirectDiffuse*=mxAO*mxAO; reflectedLight.directDiffuse*=mix(1.0,mxAO,0.9);
float mxWs=smoothstep(0.4,0.92,mxWet);
#ifndef MX_STAD
mxWs*=min(1.0,0.35+1.6*uWetK.x);   /* (a dry day: damp earth, no water on it: hardly a sheen) */
#endif
#ifdef MX_STAD
#define MXDSW 0.45
#else
#define MXDSW 0.17   /* (measured beside a rider on Washougal's start straight in the rain: the grey day's key light on the wet ground was half of all its light, a pale beige plate; mud holds that shine only in its crumbs and its pools) */
#endif
reflectedLight.directSpecular*=mix(mix(0.10,MXDSW,mxWs)*mxAO,1.0,mxPud)*vec3(1.0,0.9,0.76);
#ifdef MX_STAD
#define MXENV 0.12
#define MXENW 0.55
#define MXFRK 0.10
#else
#define MXENW 0.20
#define MXENV mix(0.03,0.12,min(1.0,2.0*uWetK.x))   /* (dry soil under a blue sky mirrors nothing: the line had a lilac film) */
#endif
reflectedLight.indirectSpecular*=mix(mix(MXENV,MXENW,mxWs)*mxAO,1.0,mxPud)*vec3(1.0,0.9,0.78);
float mxFr=pow(1.0-clamp(dot(mxNg,normalize(vViewPosition)),0.0,1.0),5.0);
#ifndef MXFRK
#define MXFRK 0.055
#endif
reflectedLight.indirectSpecular+=uSheen*(mxFr*mxWs*MXFRK*mxAO);
#ifndef MX_STAD
{ vec3 mxLw=vec3(0.30,0.59,0.11); float mxLd=dot(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse,mxLw), mxLq=dot(reflectedLight.directSpecular+reflectedLight.indirectSpecular,mxLw), mxQ=mix(min(1.0,0.30*mxLd/max(mxLq,1e-5)),1.0,mxPud); reflectedLight.directSpecular*=mxQ; reflectedLight.indirectSpecular*=mxQ; }   /* (2026-12-29: seen flat along the ground the packed damp places 30 m ahead mirrored the sky and lay on the track like pale scratched sheets with cut edges: their shine is at most three tenths of the dirt's own light; pools of water keep theirs) */
#endif
`;
const GL_ROUGH=`float roughnessFactor=mix(clamp(mix(0.97,0.60,mxWet*mxWet)-0.08*mxWr+0.2*mxK,0.5,1.0),0.06,mxPud);\n`;

/* (number 30 B: watered stadium clay is nearly chocolate where it is packed, pale only as dry crumbs: how much of the light the TV's plain material takes off the packed dirt) */
const dimOf=(look,hi)=>!hi&&look&&(look.night||String(look.around||"").indexOf("stadium")===0)?0.27:0;
/* a neutral wear map (no grooves) for the start strip */
let NOWEAR=null;
function noWear(){ if(NOWEAR) return NOWEAR; const t=new THREE.DataTexture(new Uint8Array([128,128,0,255]),1,1,THREE.RGBAFormat); t.colorSpace=THREE.NoColorSpace; t.needsUpdate=true; return NOWEAR=t; }

/* the material of one strip of dirt. tier "hi": physically based; "lo" (Reduce effects, the TV): Lambert, fewer samples. */
function dirtMaterial(tier,tiles,look,start){
  const hi=tier==="hi", night=!!(look&&(look.night||String(look.around||"").indexOf("stadium")===0));
  const m=hi?new THREE.MeshStandardMaterial({color:0xffffff,roughness:0.95,metalness:0,vertexColors:true,side:THREE.DoubleSide})
            :new THREE.MeshLambertMaterial({color:0xffffff,vertexColors:true,side:THREE.DoubleSide});
  const k2=KEY2(); if(!night) k2.w=0;
  const U={uTrack:{value:null},uMarks:{value:tiles.M},uCrumb:{value:tiles.C},uWearT:{value:noWear()},uWetK:{value:new THREE.Vector2(Math.max(0,Math.min(0.5,+(look&&(look.wet||look.rain))||0)),0.85*Math.max(0,Math.min(1,+(look&&(look.puddles||look.rain))||0)))},uTm:{value:new THREE.Vector4(1/500,4,0.125,1)},uSheen:{value:new THREE.Color(sheenOf(look,hi)).multiplyScalar(0.42*(1+1.4*((look&&look.wet)||0)))},uKey2:{value:k2},
    uTun:{value:new THREE.Vector4(1.0,0.95,hi?1.25:1.6,night?0.060:0.035)},uTile:{value:new THREE.Vector4(1/MARKS_M[0],8/MARKS_M[1],1/CRUMB_M,1)},uWear:{value:new THREE.Vector4(0,0,dimOf(look,hi),0)},uNight:{value:new THREE.Vector4(1,1,1,1)}};
  { const sd=look&&look.sunDir||[-78,86,36], hl=Math.hypot(sd[0],sd[2])||1, el=Math.atan2(sd[1],hl); U.uLh={value:new THREE.Vector3(sd[0]/hl,sd[2]/hl,(look&&(look.rain||look.wet>0.3)?0.35:1.0)*Math.min(1.6,Math.cos(el)/Math.max(0.2,Math.sin(el))))}; }   /* (z: how hard the key's side light is: under rain clouds a groove's lit wall is a soft one) */   /* (toward the key light, flat; how much a slope turns its light) */
  const clods=String(look&&look.around||"").indexOf("stadium")===0;   /* (difference 1: a stadium's loose dirt is the floor's clod tile, lit by the stadium's key) */
  if(clods&&hi){ U.uFlG={value:floorGain(look)}; U.uCrumb.value=sunTile(HI_KIND,true); U.uTile.value.z=1/LOOSE_M; U.uPoolL=POOLL; U.uPoolK=POOLK; U.uSd={value:stadSun(look)}; }   /* (the lit tiers in a stadium: the studio's soil, 3 mm a texel, turned to the key lamp) */
  else if(clods){ U.uFlG={value:floorGain(look)}; U.uCrumb.value=clodTile(); U.uTile.value.z=1/CLOD_L; U.uPoolL=POOLL; U.uPoolK=POOLK; } else { U.uCrumb.value=sunTile(soilKinds(look)[0],hi); U.uTile.value.z=1/LOOSE_M; U.uSd={value:sunTurn(look)}; U.uGk=groundU(look); }
  const syncT=()=>{ U.uTile.value.x=1/tiles.Lm[0]; U.uTile.value.y=8/tiles.Lm[1]; }; if(tiles.cbs){ tiles.cbs.push(syncT); syncT(); }
  if(start){ U.uGt={value:new THREE.Vector4(2,1,20,100)}; U.uGr={value:new THREE.Vector4(0,-0.62,-3.32,0)}; U.uGs={value:new THREE.Vector4(1,0,0,0)}; U.uGb={value:new THREE.Vector4(-0.45,-0.9,0.18,0)}; m.userData.gate=(C,N,year,gate)=>{ try{ const y=year|0;
    { const M=look&&look.mood||{}, d=look&&look.sunDir, th=gate?gate.th:0, G=gate&&gate.made||{}; U.uGb.value.w=C.kind==="stadium"?0:1; U.uGs.value.z=0; if(!hi&&C.kind!=="stadium"&&d&&d[1]>0&&gate){ const a=-(d[0]*Math.cos(th)+d[2]*Math.sin(th))/d[1], b=-(-d[0]*Math.sin(th)+d[2]*Math.cos(th))/d[1];
        U.uGs.value.set(Math.abs(a)<0.15?(a<0?-0.15:0.15):a,b,M.rain?0.12:M.name==="over"?0.25:0.90,G.ht||0); U.uGb.value.set((G.shift||0)+0.05,(G.shift||0)-0.35,G.ht<0.45?(GRP(C,N)-0.1)/2:(GRP(C,N)-0.1)/5,1); gate.sh=k=>{ U.uGs.value.w=(G.ht||0)*(1-Math.min(1,k/0.62)); }; } } U.uGr.value.x=(y===0||y>=(C.kind==="stadium"?2016:2023))?1:0; U.uGr.value.y=((gate&&gate.made&&gate.made.shift)||-0.52)-0.10;   /* (the gate team: the grate ends a hand behind the gate, wherever it stands) */ const Co=CO(), f=Co.startFrame(C,C.gateAt||2,{}), GR=Co.gateRows(N,f.hw||8); U.uGt.value.set(C.gateAt||2,GR.P,GR.per,C.S&&C.S.n?C.S.n*C.S.ds:100); }catch(e){} }; }   /* (race3d.js tells the start strip the gate's own pitch: ruts only where a bike stands) */
  if(clods) U.uFill={value:new THREE.Color(1.0,0.95,0.88).multiplyScalar(hi?0.40:0.55)};   /* (the other lamp banks of a stadium: their light reaches the key's shadows and the faces turned from it; since the film of version 133 made a shaded face 0.11 where it was 0.17, a quarter more of it) */
  if(hi){ look.soilRGB=look.trk?soilOf(look):soilOf(look).map(stadSoil); Object.assign(U,HID(clods)); if(!clods) U.uHc.value.set(...mudTint(look)); U.uHt={value:U.uCrumb.value.userData.H}; if(clods) stadU(look).value.x=0.62*1.35*U.uHd.value.w*floorGain(look)*LUMP_ST; }
  wxU(U,look,hi); m.userData.mx=U; if(hi) m.defines=Object.assign({},m.defines,{MX_HI:1}); if(start) m.defines=Object.assign({},m.defines,{MX_START:1}); m.defines=Object.assign({},m.defines,{MX_CLOD:1},clods?{MX_STAD:1}:{},!clods||hi?{MX_SUNT:1}:{});
  m.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,U);
    sh.vertexShader=sh.vertexShader.replace("#include <common>","#include <common>\n"+GL_VS_PARS).replace("#include <beginnormal_vertex>","#include <beginnormal_vertex>\n"+GL_VS_NORMAL)
      .replace("#include <begin_vertex>","#include <begin_vertex>\n"+GL_VS_BODY).replace("#include <color_vertex>","#include <color_vertex>\n"+GL_VS_COLOR);
    let f=sh.fragmentShader.replace("#include <common>","#include <common>\n"+GL_FS_PARS).replace("#include <map_fragment>",GL_MAP)
      .replace("#include <color_fragment>","#include <color_fragment>\n"+GL_COLOR).replace("#include <normal_fragment_maps>",GL_NORMAL)
      .replace("#include <lights_fragment_end>","#include <lights_fragment_end>\n#ifdef MX_STAD\nreflectedLight.indirectDiffuse+=uFill*BRDF_Lambert(material.diffuseColor);\n#endif")
      .replace("#include <aomap_fragment>",hi?GL_AO_HI:GL_AO_LO);
    if(hi) f=f.replace("#include <lights_fragment_maps>","#include <lights_fragment_maps>\n#ifndef MX_STAD\niblIrradiance*=MXIBL;\n#endif");   /* (part 8: outdoors the sky's light is the hemisphere's; the sky map gave it a second time, blue: the ground at "high" came out pale and grey) */
    if(hi) f=f.replace("#include <roughnessmap_fragment>",GL_ROUGH);
    sh.fragmentShader=wxFs(f,look,hi).replace("sin(mxPA*0.07*mxPS)","sin(mxPA*0.07+mxPS)");   /* (the water's pools: metres along TIMES metres across gave stripes 5 - 9 cm apart on every wet wall, finer the further round the lap: the ladders and zippers of review 4; r3d-weather.js is the water team's) */
  };
  m.customProgramCacheKey=()=>"mx-dirt40-"+(look&&look.puddles>0?"w":"")+tier+(start?"-start":"")+(m.defines&&m.defines.MX_RUT?"-ru":"")+(clods?"-cl":"");
  return m;
}
/* the track-space texture (slopes of the fine detail, cavity, loose mask) from the relief */
function trackTexture(fine,rep){ const t=new THREE.DataTexture(fine.data,fine.nt,fine.nv,THREE.RGBAFormat); t.colorSpace=THREE.NoColorSpace; t.wrapS=rep?THREE.RepeatWrapping:THREE.ClampToEdgeWrapping; t.wrapT=THREE.ClampToEdgeWrapping;
  t.magFilter=THREE.LinearFilter; t.minFilter=THREE.LinearMipmapLinearFilter; t.generateMipmaps=true; t.anisotropy=Math.max(1,Math.min(getAniso(),8)); t.needsUpdate=true; return t; }

/* ---------------- the ground the wheels follow ---------------- */
/* Course.ground() is wrapped once: for a course whose relief was registered (addTrack), it returns the dirt as it is DRAWN (ground + the relief's smooth part) */
const PATCH={orig:null,map:new WeakMap()};
function installGround(C,Rl){
  const Co=CO(); if(!PATCH.orig||Co.ground!==PATCH.wrapped){ PATCH.orig=Co.ground===PATCH.wrapped?PATCH.orig:Co.ground;
    PATCH.wrapped=function(Cc,s,lat){ const R=PATCH.map.get(Cc); if(R&&R.meshY){ const ym=R.meshY(s,lat); if(ym===ym) return ym; } const y=PATCH.orig(Cc,s,lat); return R?y+R.delta(s,lat)+(R.memAt?R.memAt(s,lat):0):y; }; Co.ground=PATCH.wrapped; }
  PATCH.map.set(C,Rl);
}
/* fix11 (the CEO: the riders ride through the dirt; the Fire TV's single mesh is 21 columns and rows every 0.5 / 1 / 2 m, the wheels' ground was the smooth ground plus a second coarse map on
   another lattice: ruts and jump faces were 10-40 cm apart): where the dirt is ONE mesh (the TV tier), the wheels' ground IS that mesh: its own triangles (the diagonal gridMesh draws), at the
   night's wear as the shader draws it. Outside the mesh (past the shoulders) the old ground stays. */
function installMeshGround(R,G,list){
  const {PY,PW,UVl,nc,PM}=G, ns=R.ns, L=R.L, ds=R.ds, nr=list.length, rowOf=new Int32Array(ns+1), pm=PM?1:0;
  for(let i=0,k=0;i<=ns;i++){ while(k<nr-1&&list[k+1]<=i) k++; rowOf[i]=Math.min(k,nr-2); }
  R.meshY=function(s,lat){
    s%=L; if(s<0) s+=L; const x=s/ds; let i=Math.floor(x); if(i>=ns) i=ns-1; const ki=rowOf[i], ra=list[ki], rb=list[ki+1], u=(x-ra)/(rb-ra), ka=ra*nc, kb=rb*nc, m=R.m, nu=1-u;
    let lo=0, hi=nc-1; if(!(lat>=UVl[ka]*nu+UVl[kb]*u)||!(lat<UVl[ka+hi]*nu+UVl[kb+hi]*u)) return NaN;
    while(hi-lo>1){ const md=(lo+hi)>>1; if(lat>=UVl[ka+md]*nu+UVl[kb+md]*u) lo=md; else hi=md; }
    const l0=UVl[ka+lo]*nu+UVl[kb+lo]*u, l1=UVl[ka+hi]*nu+UVl[kb+hi]*u, v=(lat-l0)/Math.max(1e-6,l1-l0),
      a0=PY[ka+lo]+m*PW[ka+lo]+(pm?PM[ka+lo]:0), a1=PY[ka+hi]+m*PW[ka+hi]+(pm?PM[ka+hi]:0), b0=PY[kb+lo]+m*PW[kb+lo]+(pm?PM[kb+lo]:0), b1=PY[kb+hi]+m*PW[kb+hi]+(pm?PM[kb+hi]:0);
    return u+v<=1?a0+(a1-a0)*v+(b0-a0)*u:b1+(b0-b1)*(1-v)+(a1-b1)*nu;   /* (the quad's triangles: a b c2 and b d c2) */
  };
}

/* ---------------- the track ribbon: a global grid, then chunks ---------------- */
function trackBuild(C,look,q,tier,tiles){
  const Co=CO(), hi=tier==="hi", S=trkOf(look), DKR=look.trk?(a,dry)=>soilRich(a,dry,GROUND_DK):a=>{ const l=0.3*a[0]+0.59*a[1]+0.11*a[2], k=GROUND_DK; return [(a[0]*0.84+l*0.16)*k,(a[1]*0.84+l*0.16)*k,(a[2]*0.84+l*0.16)*k]; }, lite=DKR(lin(S[0]),1), base=DKR(lin(S[1])), dark=DKR(lin(S[2])), deep=DKR(lin(S[3])), sandc=look.trk?(sb=>{ const lu=a=>0.3*a[0]+0.59*a[1]+0.11*a[2], k=1.12*lu(lite)/lu(sb); return mixc([sb[0]*k,sb[1]*k,sb[2]*k],lite,0.6); })(lin(SOIL.sand[1])):C.kind==="stadium"?(sb=>{ const lu=a=>0.3*a[0]+0.59*a[1]+0.11*a[2], k=Math.min(1,1.04*lu(base)/lu(sb)); return [sb[0]*k,sb[1]*k,sb[2]*k]; })(lin("#5e4a36")):lin(SOIL.sand[1]), grassEdge=edgeOf(look), shade=look.light||null;   /* (difference 1 b: a stadium's sand is the hue of #5e4a36 at the lane's own brightness, 4 % over it: with its looser crumbs it comes out at most 12 % brighter than the lane beside it, not twice. Brief 112: a national has its venue's own dirt, r3d-outdoor.js dress(); shade = the light its trees let through) */
  if(look.trk) groundRef(look,base);   /* (the light of the place is worked out against this: r3d-dirt-light.js) */
  const outdoor=C.kind!=="stadium", long=C.L>(outdoor||hi?800:1000);   /* (number 30 B: a stadium keeps a row every half metre: its lips and the feet of its jumps lie on them) */
  /* milestone 2: 61 columns on the near level (0.125 m across a 7.5 m track: a 20-28 cm rut is five to six vertices wide, not a crease); the TV's single mesh keeps 21 columns, so its ruts are
     drawn at 65% of the depth (a V that deep would read as a fold; the fine map's shading carries the rest) */
  const mem=RUTS.want, R=buildRelief(C,{ds:hi?(long?0.5:0.25):(long?1.0:0.5),nl:hi?(long?41:61):21,rut:mem?0.0001:(hi?1:0.65)});   /* (number 20: with the memory on the TV's corner ruts are not drawn in advance: the bikes dig them. Part 8: at HIGH too: the same soil, the same lines) */
  installGround(C,R);
  R.m=0;   /* (the night's wear: the mesh is built GROOMED (positions, normals, colours) with what the racing digs beside it (PW, CR / WT: the worn colours); trackMesh sets it back) */
  const ns=R.ns, nl=R.nl, SH=[1.35,1.85], U=[-SH[1],-SH[0]], nc=nl+4;
  for(let j=0;j<nl;j++) U.push(-1+2*j/(nl-1)); U.push(SH[0],SH[1]);
  const PX=new Float32Array((ns+1)*nc), PY=new Float32Array((ns+1)*nc), PZ=new Float32Array((ns+1)*nc), CR=new Float32Array((ns+1)*nc*3), WT=new Float32Array((ns+1)*nc), TF=new Float32Array((ns+1)*nc), UVs=new Float32Array((ns+1)*nc), UVl=new Float32Array((ns+1)*nc);
  const LO=new Float32Array((ns+1)*nc), DX=new Float32Array(ns+1), DZ=new Float32Array(ns+1), LN=new Float32Array(ns+1), KS=new Float32Array(ns+1), YM=nc>>1;   /* (number 30 B: how loose the dirt is by its place on the jump; the way they ride there; the racing line) */
  const PW=new Float32Array((ns+1)*nc), CR0=new Float32Array((ns+1)*nc*3), WT0=new Float32Array((ns+1)*nc), PM=mem&&!hi?new Float32Array((ns+1)*nc):null;   /* (PM: the memory's height at every grid vertex of the TV's mesh, r3d-ruts.js; the lit tiers' meshes read it from the texture) */
  const o={}, o2={}, prevX=new Float64Array(nc), prevZ=new Float64Array(nc);
  /* (brief 112, outdoors: where the loop runs over the start straight its pale dry edges and its verge lay across the start's dirt as tan polygons: there it takes the start's own tone) */
  const FK=dimOf(look,hi)>0?0.78:1, FLR=floorTone(look).map(x=>x*FK);
  const SP=[]; if(outdoor&&C.S&&C.S.n) for(let k=0;k<C.S.n;k+=Math.max(1,Math.round(2/C.ds))) SP.push(C.S.x[k],C.S.z[k],C.S.hw[k]);
  let onB=-99; const onStart=(x,z,s)=>{ onB=-99; if(!SP.length) return 0; let ds=Math.abs(s-C.join); ds=Math.min(ds,C.L-ds); if(ds>170) return 0; let b=-99; for(let k=0;k<SP.length;k+=3){ const dx=SP[k]-x, dz=SP[k+1]-z, d=SP[k+2]-Math.sqrt(dx*dx+dz*dz); if(d>b) b=d; } onB=b; return sstep(-0.4,2.6,b); };
  /* (number 30 B: how steep the lap is at every row, over 1.6 m: where a face ends and the flat begins the dirt changes over a stride with a ragged border, not along a ruler) */
  const HS=new Float32Array(ns), FS=new Float32Array(ns), NW=Math.max(1,Math.round(0.8/R.ds)); { const a=new Float32Array(ns), b=new Float32Array(ns); for(let i=0;i<ns;i++){ const s=i*R.ds, y=Co.ground(C,s,0), q=Math.round(s/C.ds)%C.N; a[i]=2*Math.min(Math.abs(Co.ground(C,s+0.5,0)-y),Math.abs(Co.ground(C,s-0.5,0)-y)); b[i]=Math.abs((C.F[(q+1)%C.N]||0)-(C.F[(q-1+C.N)%C.N]||0))/(2*C.ds); }
    for(let i=0;i<ns;i++){ let x=0, y=0; for(let k=-NW;k<=NW;k++){ const j=(i+k+ns)%ns; x+=a[j]; y+=b[j]; } HS[i]=x/(2*NW+1); FS[i]=y/(2*NW+1); } }
  /* (the floor team: CAVITY SHADING, baked into the colours. How the lap bends along its length over 1.2 m: a crest, a lip, the top of a whoop is convex (dry, pale, catches the light), the foot of a face and a landing's hollow is concave (packed, damp, in shade). Stadiums only; the model's heights are not touched) */
  const CV=new Float32Array(ns); if(!outdoor){ const h=0.6; for(let i=0;i<ns;i++){ const s=i*R.ds, y=Co.ground(C,s,0); CV[i]=(Co.ground(C,s+h,0)-2*y+Co.ground(C,s-h,0))/(h*h); } }
  for(let i=0;i<=ns;i++){
    const s=i*R.ds, ss=i===ns?0:s, f=Co.frame(C,ss,o), hw=f.hw, nx=-Math.sin(f.th), nz=Math.cos(f.th), ii=Math.round(ss/C.ds)%C.N, sand=C.sand[ii]||0;
    const kk=Math.max(Math.abs(f.k),Math.abs(Co.frame(C,ss-1.5,o2).k),Math.abs(Co.frame(C,ss+1.5,o2).k)), Rk=1/Math.max(1e-4,kk), inSide=f.k>0?1:-1, lim=0.8*Rk, knee=0.55*lim;
    const Fh=C.F[ii]||0;
    const sideW=[2.6,2.6], shp=[null,null], cutK=[0,0]; DX[i]=Math.cos(f.th); DZ[i]=Math.sin(f.th); LN[i]=R.lineAt(ss); KS[i]=f.k; if(!outdoor) [-1,1].forEach((sd,m)=>{ const eh=Co.ground(C,ss,sd*hw)-(f.y-0.3); shp[m]=shoulderOf(eh); cutK[m]=sstep(0.45,0.95,eh); });
    if(outdoor) [-1,1].forEach((sd,m)=>{ const eh=Co.ground(C,ss,sd*hw)-f.y; cutK[m]=sstep(0.45,1.1,eh); if(eh<0.45) return; let w=2.6*(1+Math.min(eh,4)*0.55);
      const room=roomBeside(C,f.x+nx*sd*hw,f.z+nz*sd*hw,ss,30); w=Math.max(2.6,Math.min(w,room-1.5)); sideW[m]=w; });
    for(let c=0;c<nc;c++){
      const u=U[c], a=Math.abs(u), jr=((i+Math.round((vnoise(ss*0.9+7,c*0.83)-0.5)*2.6/R.ds))%ns+ns)%ns, hG=HS[jr], Fs=FS[jr], ck=a>=0.999?cutK[u<0?0:1]:0, r1=ck>0?vnoise(ss*1.7+c*5.3,3.7+c):0.5, r2=ck>0?vnoise(ss*0.8+c*2.1,9.1+c):0.5; let lat=a<=1?u*hw:Math.sign(u)*(hw+(outdoor?(a-1)*sideW[u<0?0:1]:shp[u<0?0:1][a<1.5?0:1]));
      if(Math.sign(lat)===inSide&&Math.abs(lat)>knee){ const xx=Math.abs(lat); lat=inSide*(knee+(lim-knee)*Math.tanh((xx-knee)/Math.max(0.01,lim-knee))); }   /* the inside of a tight turn is squeezed, never folded */
      let y;
      if(a<=1) y=Co.ground(C,ss,lat);                                                                 /* (the wrapped ground: the dirt as drawn) */
      else { const edge=Co.ground(C,ss,Math.sign(u)*hw); y=edge+(f.y+(C.tilt?Math.min(0,C.tilt[ii]*Math.sign(u)*hw):0)-(outdoor?0.55:0.3)-edge)*(outdoor?sstep(0,1,(a-1)/0.85):a<1.5?shp[u<0?0:1][2]:1); }   /* the shoulder dips under the ground at its outer edge */
      if(ck>0){ if(a<1.01) y-=ck*0.13*Math.max(0,r1*0.7+r2*0.5-0.42); else { lat+=Math.sign(u)*ck*(a<1.5?0.16*(r2+r1-1):0.30*(r2-0.5)); if(a<1.5) y+=ck*0.15*(r1-0.5); } }   /* (number 30 B: a shovel's edge: bites out of the top, a crumbled wall, a ragged foot; no triangle more) */
      let vx=f.x+nx*lat, vz=f.z+nz*lat;
      if(i>0&&i<ns){ const al=(vx-prevX[c])*Math.cos(f.th)+(vz-prevZ[c])*Math.sin(f.th); if(al<0.02){ vx+=Math.cos(f.th)*(0.02-al); vz+=Math.sin(f.th)*(0.02-al); } }
      prevX[c]=vx; prevZ[c]=vz;
      const k=i*nc+c; PX[k]=vx; PY[k]=y; PZ[k]=vz; UVs[k]=ss; UVl[k]=lat;
      /* colour: moisture sets the tone (dry pale crests and edges, dark packed ruts and racing line), the slow drift breaks up the lanes; berm faces packed, sand pale, the shoulders grass outdoors.
         Twice: the worn track's (CR, WT: the moisture of the racing's ruts and lips) and the groomed track's (CR0, WT0); the shader blends them by the night's wear */
      const jr0=Math.min(i,ns-1), inner=a<=1, latc=clamp(lat,-R.LATR+0.001,R.LATR-0.001), tone=R.at(R.tone,ss,latc)/255;
      const bermFace=a>0.55&&a<=1?C.bank[ii]/2:0;
      const hs=Fh>0.05?clamp(0.95+0.10*clamp(Fh/1.4,0,1)-0.10*clamp(Fs,0,1),0.8,1.06):1;   /* the tops of whoops, mounds and jumps catch the light, the steep faces are darker */
      const lg=shade?Math.pow(0.36+0.64*shade(vx,vz),0.72):1, os0=onStart(vx,vz,ss), os=onB>-14&&SP.length?Math.max(os0,sstep(-13,0.5,onB+5*(vnoise(vx/4.1,vz/4.1)-0.5)+2.4*(vnoise(vx/1.3+7,vz/1.3)-0.5))*0.96):0;

      for(let v2=0;v2<2;v2++){ const MA=v2?R.moist0:R.moist, CA=v2?CR0:CR, WA=v2?WT0:WT;
        let w=inner?R.at(MA,ss,latc)/255:R.at(MA,ss,Math.sign(lat)*(R.LATR-0.01))/255*0.6;
        /* the soil family by moisture (milestone 2): dry tan -> mid brown -> wet dark brown -> the deep wet of a rut's bottom */
        let col=mixc(mixc(mixc(lite,base,sstep(0.06,0.32,w)),dark,sstep(0.42,0.78,w)),deep,sstep(0.84,1.0,w));
        col=mixc(col,dark,bermFace*0.18);
        const cvx=outdoor||!inner?0:sstep(0.5,3.2,-CV[jr0])-sstep(0.5,3.0,CV[jr0])*0.95;
        const tn=(0.84+0.32*tone)*hs*lg*(1+(cvx>0?0.42*cvx:0.50*cvx))*(outdoor?1:hi?0.94:0.70);   /* (a stadium's lanes: dark, like the floor beside them (the owner's pictures: ground middle 0.20 - 0.30)) */ col=[col[0]*tn,col[1]*tn,col[2]*tn];
        if(sand>0) col=mixc(col,sandc,sand*0.85);
        if(!inner){ const hAbove=y-(f.y-0.55);
          col=outdoor?mixc(mixc(base,lite,0.3),grassEdge,sstep(1.05,1.8,a)*(1-sstep(0.35,1.1,hAbove))):mixc(mixc(base,dark,0.2),FLR,sstep(0.9,1.4,a)); if(!outdoor){ const cs=0.86+0.14*sstep(1.0,1.5,a); col=[col[0]*cs,col[1]*cs,col[2]*cs]; } w=0.25; if(ck>0&&a<1.5){ col=mixc(col,[dark[0]*0.85,dark[1]*0.85,dark[2]*0.85],ck*0.7); w=0.25+0.3*ck; } }   /* (the foot of a cut: moist, in the shade) */
        if(os>0){ const tt=(0.9+0.2*tone)*lg, sc=(k=>[k[0]*1.05,k[1],k[2]*0.90])(mul3(mixc(base,dark,0.74),0.27)); col=mixc(col,[sc[0]*tt,sc[1]*tt,sc[2]*tt],os*(inner?0.80+0.18*sstep(0.6,0.95,a):1)); }   /* (the audit of the start: the start's soil runs on into the first turn, where forty rear wheels carry it, and thins out over the next ten metres; it ended at the lane in one hard line, dark against pale) */
        CA[k*3]=col[0]; CA[k*3+1]=col[1]; CA[k*3+2]=col[2]; WA[k]=sand>0.3?w*0.4:w; }
      LO[k]=inner?0.85*sstep(0.52,0.78,hG)*(R.rows.whoop[i%ns]>0?0.35:1)-0.22*sstep(0.06,0.2,hG)*sstep(0.6,0.5,hG)*sstep(1.0,0.7,a)+0.42*sstep(0.72,1.0,a)+0.3*sand:0.9;
      TF[k]=inner?R.at(R.traf,ss,latc)/255:0; PW[k]=inner?R.wearAt(ss,lat):0;
    }
  }
  { const hr=Math.max(1,Math.round(5/R.ds)), T=new Float32Array(ns); for(let p=0;p<2;p++){ let a=0; for(let j=-hr;j<=hr;j++) a+=LN[((j%ns)+ns)%ns]; for(let i=0;i<ns;i++){ T[i]=a/(2*hr+1); a+=LN[(i+hr+1)%ns]-LN[((i-hr)%ns+ns)%ns]; } LN.set(T); } LN[ns]=LN[0]; }   /* (the ruts, the tyre marks and the packing follow the racing line smoothed over 10 m, twice: where the line turned about a point at an apex its grooves had sharp corners, a raked garden) */
  /* (number 30 E) the long shadows of the jumps, whoops and berms, baked into the ground's colour where there are no shadow maps (the TV): a cool, darker dirt behind every obstacle, away from the sun */
  if(!hi){ const sd=look.sunDir||[-78,50,36], hl=Math.hypot(sd[0],sd[2])||1, SO=shadowRows(PY,UVl,DX,DZ,ns,nc,nl,R.ds,R.rows.hw,[sd[0]/hl,sd[2]/hl,sd[1]/hl]);
    for(let k=0;k<SO.length;k++){ const o=SO[k]; if(o<=0.01) continue; const m=1-0.5*o; for(const A of [CR,CR0]){ A[k*3]*=m*0.95; A[k*3+1]*=m*0.98; A[k*3+2]*=m*1.06; } } }
  return {R,PX,PY,PZ,CR,WT,TF,UVs,UVl,nc,ns,U,Co,PW,CR0,WT0,LO,DX,DZ,LN,KS,PM,crease:creases(PY,ns,nc,2+(nl>>1),R)};
}

/* one mesh from a list of grid rows (ascending; any spacing), columns every sc (the shoulders always), positions relative to (cx, cy, cz); skirts hide the cracks between levels of detail */
/* (number 30 B) WHERE THE DIRT HAS AN EDGE: the rows where the slope along the lap breaks by more than 13 degrees from one to the next (a lip, the knuckle of a landing, the foot of a steep back). A row like that is written twice, its first
   normals from the side before, its second from the side after: the edge is drawn as an edge, not as a cushion. No triangle more.
   Only OUTWARD edges (bit 1). At the foot of a landing or a face (bit 2: the slope turns up or runs out) tyres have pressed a hollow: there the normals reach over the rows on both sides, no line across the track */
function creases(PY,ns,nc,c,R){ const W=Math.max(1,Math.round(0.8/R.ds)), o=new Uint8Array(ns+1), y=i=>PY[((i%ns+ns)%ns)*nc+c]; for(let i=1;i<ns;i++){ const a=Math.atan((y(i)-y(i-1))/R.ds), b=Math.atan((y(i+1)-y(i))/R.ds); if(R.rows.whoop[i]>0) continue; if(a-b>0.23) o[i]=1; else if(b-a>0.10) for(let k=-W;k<=W;k++){ const j=((i+k)%ns+ns)%ns; if(!(o[j]&1)) o[j]|=2; } } return o; }
const twice=(l,cr)=>{ const o=[l[0]]; for(let i=1;i<l.length-1;i++){ o.push(l[i]); if(cr[l[i]]&1) o.push(l[i]); } o.push(l[l.length-1]); return o; };
/* (number 30 B) CLODS ON THE TV: some hundred lumps of dirt that lie where a machine and forty tyres leave them: along the foot of the faces and the backs, on the cut sides, at the lane's edge. Part of the track's own mesh (no draw call more), eight triangles
   each. -> [row, s, lat, radius, turn, tone] sorted along the lap */
function clodList(G,C,want){ const {R,PX,PY,PZ,nc,ns,LO}=G, rnd=rngf(7331), W=[], out=[]; let sum=0; for(let i=2;i<ns-2;i++){ const c=2+(R.nl>>1), y=PY[i*nc+c], b=Math.min(PY[Math.max(0,i-3)*nc+c],PY[Math.min(ns,i+3)*nc+c]), up=Math.max(PY[Math.max(0,i-3)*nc+c],PY[Math.min(ns,i+3)*nc+c]), foot=clamp((up-y)*1.6,0,1)*clamp(1-(y-b)*4,0,1); sum+=0.10+foot*2.2+clamp(LO[i*nc+c],0,1)*0.8+(R.rows.A[i]||0)*0.35; W.push(sum); }
  for(let q=0;q<want;q++){ const t=rnd()*sum; let lo=0, hi=W.length-1; while(lo<hi){ const m=(lo+hi)>>1; if(W[m]<t) lo=m+1; else hi=m; } const i=lo+2, s=(i+rnd()-0.5)*R.ds, hw=R.rows.hw[i], w0=(W[lo]-(lo?W[lo-1]:0))>0.8, e=rnd(), lat=(rnd()<0.5?-1:1)*(w0&&e<0.45?hw*rnd():hw*(0.80+0.24*rnd())), r=0.035+0.05*Math.pow(rnd(),2)+(rnd()<0.12?0.05*rnd():0); if(Math.abs(lat-R.lineAt(s))<0.9&&!w0) continue; const it=[i,s,lat,r,rnd()*6.283,0.8+0.35*rnd()];
    { const l=lat<0, e1=i*nc+(l?2:nc-3), k1=i*nc+(l?1:nc-2), k2=i*nc+(l?0:nc-1); if(Math.abs(lat)>hw*0.78&&PY[e1]-PY[k2]>0.75){ const t=0.10+0.55*rnd()*rnd(), al=(rnd()-0.5)*R.ds; it[2]=(l?-1:1)*(hw+0.5); it[3]=r*1.15; it.push(PX[k1]+(PX[k2]-PX[k1])*t+G.DX[i]*al,PY[k1]+(PY[k2]-PY[k1])*t,PZ[k1]+(PZ[k2]-PZ[k1])*t+G.DZ[i]*al); } }   /* (what falls off a cut side lies in a heap along its foot) */
    out.push(it); }
  return out.sort((a,b)=>a[0]-b[0]); }
function gridMesh(G,rowList,sc,cx,cy,cz,skirts,mat,colList,clods){
  const {R,PX,PY,PZ,CR,WT,TF,UVs,UVl,nc,ns,PW,CR0,WT0,LO,DX,DZ,LN,KS,PM}=G, nl=R.nl, r0=rowList[0], r1=rowList[rowList.length-1];
  let cols; if(colList){ cols=[0,1].concat(colList); cols.push(nc-2,nc-1); } else { cols=[0,1]; for(let j=0;j<nl;j+=sc) cols.push(2+j); if((nl-1)%sc) cols.push(2+nl-1); cols.push(nc-2,nc-1); }
  if(G.cut) cols=[0,1,2].concat(cols.slice(2,-2),[nc-3,nc-2,nc-1]);   /* (number 30 B: the edge of the lane twice: a cut side, not a round shoulder) */
  const nr=rowList.length, ncc=cols.length, nk=clods?clods.length:0, nv=nr*ncc+(skirts?2*ncc:0)+nk*6;
  /* (milestone 2: normals as normalized bytes, moisture and traffic as bytes: 37 bytes a vertex instead of 52; the near level has half as many vertices again as milestone 1's) */
  const pos=new Float32Array(nv*3), nor=new Int8Array(nv*3), col=new Float32Array(nv*3), wet=new Uint8Array(nv), trf=new Uint8Array(nv), uv=new Float32Array(nv*2);
  /* (the night's wear: + 9 bytes a vertex: the wear's height (16 bits over +-0.5 m), its normal (bytes), the groomed colour (bytes of its square root: fine in the darks) and moisture) */
  const dir=new Int16Array(nv*4), rut=new Int16Array(nv), nw=new Int8Array(nv*3), c0=new Uint8Array(nv*4), ksa=new Int8Array(nv*4);   /* (ksa: how the lap bends there, x 10, for the ruts of a turn; how fast the racing line swings across; then 0 / 1 from row to row and the height of the arc over the chord between two rows, m x 2: GL_MAP lays the ruts on the arc) */
  const at=(r,c)=>{ if(r>=ns) return (r===ns?ns:r-ns)*nc+c; if(r<0) return (r+ns)*nc+c; return r*nc+c; };
  let v=0;
  for(let ri=0;ri<nr;ri++){ const r=rowList[ri], rp=ri>0?rowList[ri-1]:r-(rowList[Math.min(1,nr-1)]-r||1), rn=ri<nr-1?rowList[ri+1]:r+(r-(ri>0?rowList[ri-1]:r-1)), soft=G.crease&&(G.crease[((r%ns)+ns)%ns]&2)&&ri>0&&ri<nr-1; let ru=rp, rd=rn; if(soft){ let j=ri; while(j>0&&(r-rowList[j])*R.ds<0.95) j--; ru=rowList[j]; j=ri; while(j<nr-1&&(rowList[j]-r)*R.ds<0.95) j++; rd=rowList[j]; }
    let a0=ri, b0=ri; while(a0>0&&rowList[a0]===r) a0--; while(b0<nr-1&&rowList[b0]===r) b0++; const rA=rowList[a0], rB=rowList[b0], wr=q=>((q%ns)+ns)%ns, turn=(()=>{ const h=Math.atan2(DZ[wr(rB)],DX[wr(rB)])-Math.atan2(DZ[wr(rA)],DX[wr(rA)]); return Math.atan2(Math.sin(h),Math.cos(h))*0.5; })();   /* (how far the lap turns between two rows) */
    for(let ci=0;ci<ncc;ci++){ const c=cols[ci], k=at(r,c);
      const cm=cols[Math.max(0,ci-1)], cp=cols[Math.min(ncc-1,ci+1)], kl=at(r,cm), kr=at(r,cp), ku=at(ru,c), kd=at(rd,c);
      for(let q=0;q<2;q++){   /* the groomed surface's normal, then the worn one's (the heights plus the wear at 1) */
        const ax=PX[kr]-PX[kl], ay=PY[kr]-PY[kl]+(q?PW[kr]-PW[kl]:0), az=PZ[kr]-PZ[kl], bx=PX[kd]-PX[ku], by=PY[kd]-PY[ku]+(q?PW[kd]-PW[ku]:0), bz=PZ[kd]-PZ[ku];
        /* lateral x along-the-track: up (the lap runs along +s, lat to the right) */
        let nx=ay*bz-az*by, ny=az*bx-ax*bz, nz=ax*by-ay*bx; const ln=Math.hypot(nx,ny,nz)||1; nx/=ln; ny/=ln; nz/=ln; if(ny<0){ nx=-nx; ny=-ny; nz=-nz; }
        const N=q?nw:nor; N[v*3]=Math.round(nx*127); N[v*3+1]=Math.round(ny*127); N[v*3+2]=Math.round(nz*127); }
      pos[v*3]=PX[k]-cx; pos[v*3+1]=PY[k]-cy; pos[v*3+2]=PZ[k]-cz; rut[v]=Math.round(clamp(PW[k]/0.5,-1,1)*32767); { const r2=r>=ns?0:r<0?r+ns:r; dir[v*4]=DX[r2]*32767; dir[v*4+1]=DZ[r2]*32767; dir[v*4+2]=clamp((UVl[k]-LN[r2])/8,-1,1)*32767; dir[v*4+3]=clamp(LO[k],-1,1)*32767; ksa[v*4]=Math.round(clamp((KS[r2]||0)*10,-1,1)*127); const cl=Math.hypot(PX[at(rB,c)]-PX[at(rA,c)],PZ[at(rB,c)]-PZ[at(rA,c)]), sq=clamp((0.62-cl/Math.max(0.01,(rB-rA)*R.ds))/0.30,0,1);   /* (sq: the inside of a hairpin, where the lane is squeezed toward one point: nobody rides there, and a rut would fold into a corner) */
        ksa[v*4+1]=Math.round(clamp(Math.abs(LN[r2+1]-LN[r2>0?r2-1:ns-1])/(2*R.ds)*2+0.6*sq,0,1)*127);
        ksa[v*4+2]=(ri&1)*127; ksa[v*4+3]=Math.round(clamp(cl*0.5*turn/8*2,-1,1)*127); }
      col[v*3]=CR[k*3]; col[v*3+1]=CR[k*3+1]; col[v*3+2]=CR[k*3+2]; wet[v]=Math.round(clamp(WT[k],0,1)*255); trf[v]=Math.round(clamp(TF[k],0,1)*255); uv[v*2]=UVs[k]; uv[v*2+1]=UVl[k];
      c0[v*4]=Math.round(Math.sqrt(clamp(CR0[k*3],0,1))*255); c0[v*4+1]=Math.round(Math.sqrt(clamp(CR0[k*3+1],0,1))*255); c0[v*4+2]=Math.round(Math.sqrt(clamp(CR0[k*3+2],0,1))*255); c0[v*4+3]=Math.round(clamp(WT0[k],0,1)*255); v++; } }
  /* the loop's last row is the first row again: its s runs on to L so the texture coordinate is continuous */
  if(r1>=ns){ for(let ri=0;ri<nr;ri++){ const r=rowList[ri]; if(r>=ns){ for(let ci=0;ci<ncc;ci++) uv[(ri*ncc+ci)*2]=R.L+(r-ns)*R.ds; } } }
  const I=[], IR=new Int32Array(nr); for(let ri=0;ri<nr-1;ri++){ IR[ri]=I.length; if(rowList[ri]!==rowList[ri+1]) for(let ci=0;ci<ncc-1;ci++) if(cols[ci]!==cols[ci+1]){ const a=ri*ncc+ci, b=a+1, c2=a+ncc, d=c2+1; I.push(a,b,c2,b,d,c2); } } IR[nr-1]=I.length;
  if(skirts){ /* a skirt under the first and the last row: a strip dropped 0.16 m */
    [0,nr-1].forEach((ri,m)=>{ const base0=nr*ncc+m*ncc; for(let ci=0;ci<ncc;ci++){ const s0=(ri*ncc+ci), d=base0+ci; pos[d*3]=pos[s0*3]; pos[d*3+1]=pos[s0*3+1]-0.16; pos[d*3+2]=pos[s0*3+2]; nor[d*3]=nor[s0*3]; nor[d*3+1]=nor[s0*3+1]; nor[d*3+2]=nor[s0*3+2];
      col[d*3]=col[s0*3]; col[d*3+1]=col[s0*3+1]; col[d*3+2]=col[s0*3+2]; wet[d]=wet[s0]; trf[d]=trf[s0]; uv[d*2]=uv[s0*2]; uv[d*2+1]=uv[s0*2+1];
      rut[d]=rut[s0]; for(let q=0;q<4;q++) dir[d*4+q]=dir[s0*4+q]; nw[d*3]=nw[s0*3]; nw[d*3+1]=nw[s0*3+1]; nw[d*3+2]=nw[s0*3+2]; for(let q=0;q<4;q++) c0[d*4+q]=c0[s0*4+q]; }
      for(let ci=0;ci<ncc-1;ci++){ const t0=ri*ncc+ci, t1=t0+1, b0=base0+ci, b1=b0+1; I.push(t0,b0,t1,t1,b0,b1); } });
  }
  const KI=nk?[]:null; if(nk){ const o={}, S=G.S, OC=[[1,0,0],[0,0,1],[-1,0,0],[0,0,-1],[0,1,0],[0,-0.6,0]], OT=[0,4,1,1,4,2,2,4,3,3,4,0,0,1,5,1,2,5,2,3,5,3,0,5]; clods.forEach((q,n)=>{ const v0=nv-nk*6+n*6, f=G.Co.frame(R.C,q[1],o), ft=q.length>6, x=ft?q[6]:f.x-Math.sin(f.th)*q[2], z=ft?q[8]:f.z+Math.cos(f.th)*q[2], y=ft?q[7]:G.Co.ground(R.C,q[1],q[2]), inl=Math.abs(q[2])<=f.hw, y1=inl||ft?y:y-0.10, w=inl?R.wearAt(q[1],q[2]):0, cs=Math.cos(q[4]), sn=Math.sin(q[4]);
      for(let j=0;j<6;j++){ const p=OC[j], jr=q[3]*(0.72+0.56*(((n*7+j*13)*0.6180339)%1)), px=p[0]*jr*1.15, pz=p[2]*jr*0.95, v2=v0+j; pos[v2*3]=x+px*cs-pz*sn-cx; pos[v2*3+1]=y1+p[1]*jr*0.85+q[3]*0.25-cy; pos[v2*3+2]=z+px*sn+pz*cs-cz; const nx=p[0]*cs-p[2]*sn, nz=p[0]*sn+p[2]*cs, ny=p[1]+0.25, l=Math.hypot(nx,ny,nz); nor[v2*3]=nw[v2*3]=nx/l*127; nor[v2*3+1]=nw[v2*3+1]=ny/l*127; nor[v2*3+2]=nw[v2*3+2]=nz/l*127;
        const c=S[j===5?1:0], t=q[5]*(j===4?1:0.8); for(let e=0;e<3;e++){ const cv=(S[0][e]*0.45+S[1][e]*0.55)*t; col[v2*3+e]=cv; c0[v2*4+e]=Math.round(Math.sqrt(clamp(cv,0,1))*255); } c0[v2*4+3]=wet[v2]=60; uv[v2*2]=q[1]; uv[v2*2+1]=q[2]; rut[v2]=Math.round(clamp(w/0.5,-1,1)*32767); dir[v2*4]=Math.cos(f.th)*32767; dir[v2*4+1]=Math.sin(f.th)*32767; dir[v2*4+3]=32767; }
      const t=[]; for(const j of OT) t.push(v0+j); KI.push(t); for(const j of t) I.push(j); }); }
  const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.BufferAttribute(pos,3)); g.setAttribute("normal",new THREE.BufferAttribute(nor,3,true)); g.setAttribute("color",new THREE.BufferAttribute(col,3)); g.setAttribute("aDir",new THREE.BufferAttribute(dir,4,true)); g.setAttribute("aKs",new THREE.BufferAttribute(ksa,4,true)); g.userData.rows=IR; g.userData.ncc=ncc; g.userData.cols=cols; g.userData.clods=KI;
  g.setAttribute("aWet",new THREE.BufferAttribute(wet,1,true)); g.setAttribute("aTraf",new THREE.BufferAttribute(trf,1,true)); g.setAttribute("uv",new THREE.BufferAttribute(uv,2)); g.setIndex(nv>65000?new THREE.BufferAttribute(new Uint32Array(I),1):new THREE.BufferAttribute(new Uint16Array(I),1));
  g.setAttribute("aRut",new THREE.BufferAttribute(rut,1,true)); g.setAttribute("aNw",new THREE.BufferAttribute(nw,3,true)); g.setAttribute("aCol0",new THREE.BufferAttribute(c0,4,true));
  if(PM){ const mm=new THREE.BufferAttribute(new Int16Array(nv),1,true); mm.setUsage(THREE.DynamicDrawUsage); g.setAttribute("aMem",mm); }   /* (number 20: the memory's height per vertex, filled by r3d-ruts.js; 16 bits over +-0.5 m) */
  g.computeBoundingSphere(); if(g.boundingSphere) g.boundingSphere.radius+=0.5;   /* (the ruts move the surface up to about 0.35 m at the night's deepest: the culling sphere allows for it) */
  const m=new THREE.Mesh(g,mat); m.receiveShadow=true; m.position.set(cx,cy,cz); return m;
}

/* fix11: a coarse level of detail that stays within tol (m) of the fine grid. Columns first (the ruts and the berm): every column the stride drops that the chunk's rows need back
   (its height off the line between its kept neighbours by more than tol on any row) is kept; then the rows (a jump face, a whoop, a roller): a gap between two kept rows is split at its worst row
   while any row in it is off the line between the two by more than tol on any kept column. Both use the grid's heights (PY: the ground the wheels follow, groomed). */
function lodMesh(G,r0,r1,base,sc,tol,cx,cy,cz,mat){
  const {PY,PW,nc,R}=G, nl=R.nl, at=(r,c)=>r*nc+c;
  /* the drawn height is the groomed PY plus the night's wear m * PW (m = 0.12 .. 1.2, set per frame: r3d-track.js setNight): it is linear in m, so the worst error is at one of the two ends */
  const e2=(k0,k1,k2,u)=>{ const a=Math.abs(PY[k1]-(PY[k0]+(PY[k2]-PY[k0])*u)), p=PW[k1]-(PW[k0]+(PW[k2]-PW[k0])*u), b=Math.abs(PY[k1]-(PY[k0]+(PY[k2]-PY[k0])*u)+0.12*p), c=Math.abs(PY[k1]-(PY[k0]+(PY[k2]-PY[k0])*u)+1.2*p); return Math.max(a,b,c); };
  const stride=[]; for(let j=0;j<nl;j+=sc) stride.push(j); if(stride[stride.length-1]!==nl-1) stride.push(nl-1);
  const keepC=new Set(stride), rowsAll=[]; for(let r=r0;r<=r1;r++) rowsAll.push(r);
  for(let k=0;k<stride.length-1;k++){ const a=stride[k], b=stride[k+1]; if(b-a<2) continue;
    const split=(a2,b2)=>{ if(b2-a2<2) return; let worst=0, wj=-1;
      for(let j=a2+1;j<b2;j++){ const u=(j-a2)/(b2-a2); let d=0; for(const r of rowsAll){ const e=e2(at(r,2+a2),at(r,2+j),at(r,2+b2),u); if(e>d) d=e; } if(d>worst){ worst=d; wj=j; } }
      if(worst>tol){ keepC.add(wj); split(a2,wj); split(wj,b2); } };
    split(a,b); }
  const cl=Array.from(keepC).sort((p,q)=>p-q), cols=cl.map(j=>2+j), out=[base[0]];
  const splitR=(a,b)=>{ if(b-a<2) return; let worst=0, wi=-1;
    for(let i=a+1;i<b;i++){ const u=(i-a)/(b-a); let d=0; for(let q=0;q<cols.length;q++){ const c=cols[q], e=e2(at(a,c),at(i,c),at(b,c),u); if(e>d) d=e; } if(d>worst){ worst=d; wi=i; } }
    if(worst>tol){ splitR(a,wi); out.push(wi); splitR(wi,b); } };
  for(let k=0;k<base.length-1;k++){ splitR(base[k],base[k+1]); out.push(base[k+1]); }
  return gridMesh(G,twice(out,G.crease),sc,cx,cy,cz,true,mat,cols);
}
/* brief 93: one mesh of nr rows as n pieces that share its vertices: each its own run of triangles and its own culling sphere (the TV drew the whole lap in every frame, half of it behind the lens) */
function pieces(root,m,nr,n,mat,list,clods){
  const g=m.geometry, ix=g.index.array, IR=g.userData.rows, KI=g.userData.clods, P=g.attributes.position, ncc=g.userData.ncc;
  for(let k=0;k<n;k++){ const a=Math.round(k*(nr-1)/n), b=Math.round((k+1)*(nr-1)/n); if(b<=a) continue; const h=new THREE.BufferGeometry(); for(const q in g.attributes) h.setAttribute(q,g.attributes[q]); { let ids=ix.slice(IR[a],IR[b]); if(KI){ const mine=[]; KI.forEach((t,q)=>{ const r=clods[q][0]; if(r>=list[a]&&(r<list[b]||k===n-1)) mine.push(...t); }); if(mine.length){ const w=new ix.constructor(ids.length+mine.length); w.set(ids); w.set(mine,ids.length); ids=w; } } h.setIndex(new THREE.BufferAttribute(ids,1)); }
    let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9,z0=1e9,z1=-1e9; for(let v=a*ncc;v<(b+1)*ncc;v++){ const x=P.getX(v), y=P.getY(v), z=P.getZ(v); if(x<x0) x0=x; if(x>x1) x1=x; if(y<y0) y0=y; if(y>y1) y1=y; if(z<z0) z0=z; if(z>z1) z1=z; }
    h.boundingSphere=new THREE.Sphere(new THREE.Vector3((x0+x1)/2,(y0+y1)/2,(z0+z1)/2),Math.hypot(x1-x0,y1-y0,z1-z0)/2+0.6); const c=new THREE.Mesh(h,mat); c.receiveShadow=true; root.add(c); }
  return n; }
const RT=()=>+new Date();   /* the real clock: the capture harness virtualizes performance.now and Date.now */

/* ---------------- CLODS resting on the dirt (milestone 2: the cover's chunky loose dirt, as real lit geometry near the lens) ----------------
   One instanced mesh per near chunk (a child of the chunk's finest level of detail, so it is drawn only within 40 m of the lens; HIGH and ULTRA only): clods of 2.5-11 cm
   (log-normal, a few big ones on the lips), many where the relief's loose grid says the dirt was pushed up (rut lips, the berm's lip, the windrows, the dry edges), few on the packed line.
   Each sits on the dirt as drawn (Course.ground, wrapped: the relief), sunk by a third of its height, turned and tilted at random, in the dry / mid soil colours (lit tops).
   Seeded per chunk: the same clods on every device and in every capture. A clod is a jittered icosahedron (20 triangles); they receive the key's shadow, they cast none. */
let CLODGEO=null;
function clodGeo(){
  if(CLODGEO) return CLODGEO;
  const g=new THREE.IcosahedronGeometry(1,0), P=g.attributes.position, r=rngf(9137), seen=new Map();
  for(let i=0;i<P.count;i++){ const key=P.getX(i).toFixed(3)+","+P.getY(i).toFixed(3)+","+P.getZ(i).toFixed(3); let k=seen.get(key); if(k==null){ k=0.72+0.5*r(); seen.set(key,k); }
    P.setXYZ(i,P.getX(i)*k,P.getY(i)*k*0.78,P.getZ(i)*k); }
  g.computeVertexNormals();
  const N=g.attributes.normal; for(let i=0;i<P.count;i++){ const x=P.getX(i), y=P.getY(i)/0.61, z=P.getZ(i), l=Math.hypot(x,y,z)||1, a=0.62;   /* (part 8: a lump of soil, round-shouldered: its faces' own normals made black glass shards; two thirds the round lump's, a third the broken face's) */
    const nx=a*x/l+(1-a)*N.getX(i), ny=a*y/l+(1-a)*N.getY(i), nz=a*z/l+(1-a)*N.getZ(i), m=Math.hypot(nx,ny,nz)||1; N.setXYZ(i,nx/m,ny/m,nz/m); }
  return CLODGEO=g;
}
function clodsFor(G,C,r0,r1,cx,cy,cz,mat,look,NT){   /* (NT: how many tries a row of half a metre: ULTRA 26, HIGH 16 (it was 14): the lens stands in dirt, not on a cushion) */
  const {R}=G, Co=G.Co, rnd=rngf(7001+r0*13), S=trkOf(look), RC=(c,d)=>look.trk?mudOn(soilRich(c,d,1),look):stadSoil(c), lite=RC(lin(S[0]),1), base=RC(lin(S[1]),0), list=[], o={}, o2={};   /* (part 8: the ground's own rich soil) */
  for(let r=r0;r<r1;r+=2){
    const s=(r+0.5)*R.ds, f=Co.frame(C,s,o), hw=f.hw, nx=-Math.sin(f.th), nz=Math.cos(f.th), rr=R.rows, ri=Math.min(rr.n-1,Math.floor(s/rr.ds)), roost=clamp(rr.accel[ri]*1.2+rr.A[ri]*0.5,0,1);   /* the roost lands round the line out of a corner */
    const kk=Math.max(Math.abs(f.k),Math.abs(Co.frame(C,s-1.5,o2).k),Math.abs(Co.frame(C,s+1.5,o2).k)), Rk=1/Math.max(1e-4,kk), inSide=f.k>0?1:-1, knee=0.55*0.8*Rk;
    for(let t=0;t<(NT||14);t++){
      const lat=(rnd()*2-1)*(hw-0.12), latc=clamp(lat,-R.LATR+0.001,R.LATR-0.001);
      if(Math.sign(lat)===inSide&&Math.abs(lat)>knee*0.95) continue;   /* the inside of a tight turn is squeezed in the mesh: no clods there */
      const lo=R.at(R.loose,s,latc)/255, tr=R.at(R.traf,s,latc)/255, p=Math.min(1,Math.min(1,0.07+1.2*lo*Math.sqrt(lo))*(1-0.85*tr)+0.45*roost*(1-0.45*tr));
      if(rnd()>p) continue;
      const big=rnd()<0.06+0.12*lo, sz=big?0.06+0.05*rnd():0.022+0.03*Math.pow(rnd(),1.6), ds2=(rnd()-0.5)*R.ds*2;
      const x=f.x+nx*lat+Math.cos(f.th)*ds2, z=f.z+nz*lat+Math.sin(f.th)*ds2, y=Co.ground(C,s+ds2,lat)+sz*0.78*0.42;
      const tone=(0.78+0.4*rnd())*(look.trk?0.82:1), c=mixc(lite,base,0.35+0.5*rnd());   /* (damp inside, a little darker than the ground: at LUMP_DK with their shade they were black) */ list.push([x-cx,y-cy,z-cz,sz,rnd()*6.283,(rnd()-0.5)*0.6,(rnd()-0.5)*0.6,c[0]*tone,c[1]*tone,c[2]*tone,R.wearAt(s+ds2,lat)]);   /* (the last: the wear under it: the clod rides the night's dirt) */
    }
  }
  if(!list.length) return null;
  /* (the night's wear: a geometry per chunk sharing the clod's buffers, with two numbers per clod: the height the wear moves the dirt under it (aRutI) and the wear it appears at
     (aThr): a groomed track has a few clods (the crew's blade leaves some), the racing throws the rest up, race by race) */
  const cg=clodGeo(), geo=new THREE.BufferGeometry(); for(const k in cg.attributes) geo.setAttribute(k,cg.attributes[k]); if(cg.index) geo.setIndex(cg.index);
  const rutI=new Float32Array(list.length), thr=new Float32Array(list.length); list.forEach((a,i)=>{ rutI[i]=a[10]; thr[i]=((i*0.6180339+0.13)%1)*1.15-0.2; });
  geo.setAttribute("aRutI",new THREE.InstancedBufferAttribute(rutI,1)); geo.setAttribute("aThr",new THREE.InstancedBufferAttribute(thr,1));
  const m=new THREE.InstancedMesh(geo,mat,list.length), M=new THREE.Matrix4(), Q=new THREE.Quaternion(), E=new THREE.Euler(), V=new THREE.Vector3(), Sc=new THREE.Vector3(), cl=new THREE.Color();
  list.forEach((a,i)=>{ E.set(a[5],a[4],a[6]); Q.setFromEuler(E); V.set(a[0],a[1],a[2]); Sc.set(a[3]*(0.8+0.4*((i*0.618)%1)),a[3],a[3]*(0.8+0.4*((i*0.382)%1))); M.compose(V,Q,Sc); m.setMatrixAt(i,M); cl.setRGB(a[7],a[8],a[9]); m.setColorAt(i,cl); });
  m.instanceMatrix.needsUpdate=true; if(m.instanceColor) m.instanceColor.needsUpdate=true; m.receiveShadow=true; m.castShadow=false; m.computeBoundingSphere(); if(m.boundingSphere) m.boundingSphere.radius+=0.5; m.userData.mxClods=list.length;
  return m;
}
/* the clods' material follows the night's wear: each clod rides the dirt under it (aRutI x the wear's depth, added after its own turn and size) and appears once the wear passes
   its own threshold (aThr), growing from nothing over 0.15 of the wear */
const CLOD_PROJ="vec4 mvPosition=vec4(transformed,1.0);\n#ifdef USE_INSTANCING\nmvPosition=instanceMatrix*mvPosition;\n#endif\nmvPosition.y+=uNight.x*aRutI;\nmvPosition=modelViewMatrix*mvPosition;\ngl_Position=projectionMatrix*mvPosition;\n";
const CLOD_WPOS="#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0\nvec4 worldPosition=vec4(transformed,1.0);\n#ifdef USE_INSTANCING\nworldPosition=instanceMatrix*worldPosition;\n#endif\nworldPosition.y+=uNight.x*aRutI;\nworldPosition=modelMatrix*worldPosition;\n#endif\n";
function clodNight(m,fade,look,hi){   /* (look: outdoors the lumps take the ground's own gain; hi: in a stadium of the lit tiers too, stadU) */
  const SK=hi&&!(look&&look.trk)?stadU(look):null, GK=look&&look.trk?groundU(look):null, U={uNight:{value:new THREE.Vector4(1,1,1,1)},uFade:{value:new THREE.Vector2(fade?fade*0.72:1e9,fade||2e9)}}; m.userData.mx=U; if(GK) U.uGk=GK; if(SK) U.uGk=SK;
  m.onBeforeCompile=sh=>{ Object.assign(sh.uniforms,U); if(SK) sh.fragmentShader=sh.fragmentShader.replace("#include <common>","#include <common>\nuniform vec2 uGk;").replace("#include <color_fragment>","#include <color_fragment>\ndiffuseColor.rgb*=uGk.x;"); if(GK) sh.fragmentShader=sh.fragmentShader.replace("#include <common>","#include <common>\nuniform vec2 uGk;").replace("#include <color_fragment>","#include <color_fragment>\ndiffuseColor.rgb*=uGk.x;").replace("#include <aomap_fragment>",ROUGH_SOIL+"#include <aomap_fragment>");
    sh.vertexShader=sh.vertexShader.replace("#include <common>","#include <common>\nattribute float aRutI;\nattribute float aThr;\nuniform vec4 uNight;\nuniform vec2 uFade;\n")
      .replace("#include <begin_vertex>","#include <begin_vertex>\ntransformed*=smoothstep(aThr,aThr+0.15,uNight.y);\n#ifdef USE_INSTANCING\ntransformed*=1.0-smoothstep(uFade.x,uFade.y,distance((modelMatrix*instanceMatrix*vec4(0.0,0.0,0.0,1.0)).xyz,cameraPosition));\n#endif\n").replace("#include <project_vertex>",CLOD_PROJ).replace("#include <worldpos_vertex>",CLOD_WPOS); };
  if(hi){ const plain=m.onBeforeCompile; m.onBeforeCompile=sh=>{ plain(sh); crumbly(sh,look); }; }   /* (the PS5 look: crumbs on every lump, r3d-dirt-light.js) */
  m.customProgramCacheKey=()=>"mx-clod-night"+(fade?"-f":"")+(GK?"-g":"")+(SK?"-s":"")+(hi?"-c":"");
}
/* (number 20, brief 81) THE MEMORY ON THE MESH: r3d-ruts.js keeps what the tyres dug; this puts it on the TV's single mesh. Three things carry it: the vertices' height (aMem, and PM for the wheels: they follow this mesh), a track-space texture (uRuts: the slopes of the
   trench and its lips, how packed and wet, the cavity) that shades it, and nothing else: no draw call, no triangle more. The rows that changed are sent in batches, at most twice a second of the race's time, so a frame never pays for more than a few thousand numbers. */
function rutsWire(R,G,L2,m,mat,info,look){
  const ruts=createRuts(R,{look:look}), ns=R.ns, nt=ruts.nt, nv=ruts.nv, D0=ruts.data, G0=ruts.gdata, PM=G&&G.PM, UVl=G&&G.UVl, nc=G&&G.nc;
  for(let p=0;p<D0.length;p+=4){ D0[p]=128; D0[p+1]=128; D0[p+2]=0; D0[p+3]=128; G0[p]=128; G0[p+1]=0; G0[p+2]=0; G0[p+3]=255; }   /* neutral until the night is set */
  const mk=d=>{ const t=new THREE.DataTexture(d,nv,nt,THREE.RGBAFormat); t.colorSpace=THREE.NoColorSpace; t.wrapS=THREE.ClampToEdgeWrapping; t.wrapT=THREE.RepeatWrapping; t.magFilter=THREE.LinearFilter; t.minFilter=THREE.LinearFilter; t.generateMipmaps=false; t.needsUpdate=true; return t; };
  const tex=mk(D0), gtex=mk(G0);   /* (part 8: gtex, the lines the tyres took: read at the cells' middles across, between the rows along) */
  const free=()=>{ tex.dispose(); gtex.dispose(); }; mat.addEventListener("dispose",free); if(m) m.geometry.addEventListener("dispose",free);   /* (audit: the ruts' texture was left on the GPU after every race: one more a race, 48 x the track's rows) */
  const U=mat.userData.mx; U.uRuts={value:tex}; U.uGrv={value:gtex}; U.uRg={value:new THREE.Vector4(nv,ruts.dl,0,0)}; U.uRt={value:new THREE.Vector4(0.5/nt,2.6*ruts.soil.gain,ruts.soil.ink,ruts.soil.pol)}; mat.defines=Object.assign({},mat.defines,{MX_RUT:1});   /* uRt: half a row (the rows sit on whole steps), the slopes' gain, the strength of the look */
  if(!m){ if(RUTS.gl&&RUTS.gl.capabilities&&RUTS.gl.capabilities.vertexTextures) mat.defines.MX_VTF=1; R.memAt=(s,lat)=>ruts.yAt(s,lat); }   /* (the lit tiers: their meshes take the memory's height from the texture, where the card can read one in a vertex; the wheels the same heights) */
  const am=m?m.geometry.attributes.aMem:null, mem=am?am.array:null, mr1=new Int32Array(ns+1).fill(-1), mr2=new Int32Array(ns+1).fill(-1);
  if(L2) L2.forEach((r,ri)=>{ if(mr1[r]<0) mr1[r]=ri; else mr2[r]=ri; });
  let acc=0, sent=0, sendMs=0, maxBytes=0, procMs=0, procMax=0, sendMax=0;
  const cols=m?m.geometry.userData.cols:null, ncc=m?m.geometry.userData.ncc:0;   /* (a stadium's mesh has its edge columns twice: a vertex's grid column is cols[ci]) */
  function rowToMesh(r){
    if(!m) return; const i=r%ns, a=r*nc, w=mr1[r]; if(w<0) return;
    for(let c=0;c<nc;c++){ let h=0; if(c>=2&&c<nc-2){ const lo=a+Math.max(c-1,0), hi=a+Math.min(c+1,nc-1), sp=(UVl[hi]-UVl[lo])/(Math.min(c+1,nc-1)-Math.max(c-1,0)); h=ruts.heightAt(i,UVl[a+c],0.5*Math.abs(sp)); } PM[a+c]=h; }
    for(let ci=0;ci<ncc;ci++){ const q=Math.round(clamp(PM[a+cols[ci]]/0.5,-1,1)*32767); mem[w*ncc+ci]=q; if(mr2[r]>=0) mem[mr2[r]*ncc+ci]=q; } }
  /* a send: the rows that changed since the last one (a few hundred at most: process() is paid by the millisecond), only their runs of the two textures go to the card (renderer.copyTextureToTexture), the mesh's heights as one small buffer */
  let GLR=null, stage=null, stageT=null, rowsMax=0;
  function bandUp(a,b){
    if(!GLR||!tex.isTexture||!GLR.properties.get(tex).__webglTexture||!GLR.properties.get(gtex).__webglTexture) return false;
    for(let r0=a;r0<=b;r0+=rowsMax){ const n=Math.min(rowsMax,b-r0+1); stageT.image.height=n;
      for(let q=0,o=r0*nv*4,e=n*nv*4;q<e;q++) stage[q]=D0[o+q]; GLR.copyTextureToTexture(v2.set(0,r0),stageT,tex);
      for(let q=0,o=r0*nv*4,e=n*nv*4;q<e;q++) stage[q]=G0[o+q]; GLR.copyTextureToTexture(v2.set(0,r0),stageT,gtex); }
    return true; }
  const v2=new THREE.Vector2(); let inited=false;
  function send(){
    const t0=RT(); let n=0; const ok=inited&&GLR;
    if(ok&&!stage){ rowsMax=24; stage=new Uint8Array(rowsMax*nv*4); stageT=new THREE.DataTexture(stage,nv,rowsMax,THREE.RGBAFormat); stageT.colorSpace=THREE.NoColorSpace; stageT.magFilter=stageT.minFilter=THREE.NearestFilter; stageT.generateMipmaps=false; }
    ruts.publish(i=>{ rowToMesh(i); if(i===0) rowToMesh(ns); n++; }, ok?bandUp:null);
    if(!ok){ tex.needsUpdate=true; gtex.needsUpdate=true; if(GLR&&GLR.properties.get(tex).__webglTexture&&GLR.properties.get(gtex).__webglTexture) inited=true; }
    if(am) am.needsUpdate=true; sent++; const d=RT()-t0; sendMs+=d; if(d>sendMax) sendMax=d; maxBytes=Math.max(maxBytes,n*nv*8); }
  const api={ruts:ruts,
    setGL(r){ GLR=r; },
    frame(dt,RST){ const t0=RT(); ruts.frame(RST,dt); const nw=ruts.process(1e9,ruts.jobOn()?3:1.0); const d=RT()-t0; procMs+=d; if(d>procMax) procMax=d; acc+=dt; if(ruts.pending()>0&&acc>=(nw>0&&ruts.busy()?0.08:0.25)){ acc=0; send(); } },
    setNight(N){ ruts.setNight(N); acc=0; },
    restart(){ ruts.restart(); acc=0; },
    stats(){ return Object.assign(ruts.stats(),{sends:sent,sendMsAvg:sent?+(sendMs/sent).toFixed(2):0,sendMsMax:+sendMax.toFixed(2),procMsMax:+procMax.toFixed(2),bytesPerSend:maxBytes}); } };
  info.ruts=true; if(RUTS.gl) api.setGL(RUTS.gl); mat.userData.rutsApi=api; return api;   /* (mat.userData.rutsApi: what a test reads) */
}
/* [live] trackMesh in STEPS (a generator: each yield is a point where the live game may hand the page back to the browser: race3d.js V.prepareWorld builds a race's
   world over several tasks; mxlive 2026-10-19). trackMesh() runs every step at once, exactly as before. */
function trackMesh(C,look,q,mat,tier,tiles){ const it=trackMeshSteps(C,look,q,mat,tier,tiles); let r=it.next(); while(!r.done) r=it.next(); return r.value; }
function* trackMeshSteps(C,look,q,mat,tier,tiles){
  const t0=RT(), G=trackBuild(C,look,q,tier,tiles), {R}=G, hi=tier==="hi", root=new THREE.Group(), t1=RT();
  let clodMat=null, rutsApi=null;   /* (the clods' material: the night frame drives it too; rutsApi: number 20, the memory's side of the mesh) */
  yield "track:fine";   /* [live] */
  const fine=R.fine(hi?(C.L>800?8192:4096):4096,hi?128:64), track=trackTexture(fine,true), t2=RT();
  const U=mat.userData.mx; U.uTrack.value=track; U.uTm.value.set(1/R.L,R.LATR,1/(2*R.LATR),1);
  /* milestone 2: the wear map (the race's own grooves, revealed lap by lap) at the fine map's length and twice its width (a tyre groove is 11-15 cm wide); HIGH and up only */
  let wearT=null; if(hi&&!RUTS.want){ const wm=R.wear(fine.nt,C.L>800?128:256); wearT=trackTexture(wm,true); U.uWearT.value=wearT; }   /* (part 8: with the memory the lines are the riders' own) */
  const info={tris:0,chunks:0,gridMs:t1-t0,fineMs:t2-t1,wearMs:RT()-t2,fineTexels:fine.nt*fine.nv,gridVerts:R.ns*G.nc};
  yield "track:mesh";   /* [live] */
  if(hi){
    const td=clamp(q&&q.terrainDetail!=null?q.terrainDetail:1,0.5,1.2), nCh=Math.max(1,Math.round(R.L/48)), nsq=R.ns/4;
    /* the clods: HIGH and ULTRA (rank 2+; a build without a rank, e.g. a test, gets them too); BALANCED keeps its call budget */
    /* (the clods barely mirror the floodlit environment: at a grazing angle toward the lights a lip of clods read as a white ribbon in the captures, envMapIntensity 1 -> 0.1) */
    clodMat=(q&&q.rank!=null&&q.rank<2)?null:new THREE.MeshStandardMaterial({color:0xffffff,roughness:1,metalness:0,envMapIntensity:0.3}); if(clodMat){ clodMat.userData.keepEnv=true; clodNight(clodMat,0,look,true); } info.clods=0;
    for(let c=0;c<nCh;c++){ const r0=4*Math.round(c*nsq/nCh), r1=c===nCh-1?R.ns:4*Math.round((c+1)*nsq/nCh); if(r1<=r0) continue;
      const mid=Math.round((r0+r1)/2), k=Math.min(mid,R.ns-1)*G.nc+Math.floor(G.nc/2), cx=G.PX[k], cy=G.PY[k], cz=G.PZ[k];
      const lod=new THREE.LOD(); lod.position.set(cx,cy,cz);
      const seq=st=>{ const a=[]; for(let r=r0;r<=r1;r+=st) a.push(r); if(a[a.length-1]!==r1) a.push(r1); return a; };
      /* fix11 (the CEO: "the riders are riding through the dirt, through the jumps"): the coarse levels were every 2nd / 4th row and column of the fine grid, up to 14 / 34 cm off the ground the wheels
         follow at a jump's face, 12 / 19 cm in the whoops: a bike 40-100 m from the lens sank into them. Each level now keeps every row and column the dirt needs to stay within TOL of the fine
         grid (2 cm at 36-100 m, 4 cm beyond; a flat lane keeps its 1 in 2 / 1 in 4, a jump face or a rut its full detail), so the far dirt is where the wheels are. */
      G.cut=C.kind==="stadium"; const m0=gridMesh(G,twice(seq(1),G.crease),1,cx,cy,cz,true,mat), m1=lodMesh(G,r0,r1,seq(2),2,0.02,cx,cy,cz,mat), m2=lodMesh(G,r0,r1,seq(4),4,0.04,cx,cy,cz,mat);
      [m0,m1,m2].forEach(m=>{ m.position.set(0,0,0); });
      /* the clods only where they can be seen (a chunk within 24 m: the a6 captures paid up to 5 clod meshes, +83k triangles, at the whoops camera); 24-36 m the same fine mesh without them */
      let near=m0, m0b=null;
      if(clodMat){ const cm=clodsFor(G,C,r0,r1,cx,cy,cz,clodMat,look,q&&q.rank>=3?26:16); if(cm){ near=new THREE.Group(); near.add(m0); near.add(cm); info.clods+=cm.count; m0b=new THREE.Mesh(m0.geometry,mat); m0b.receiveShadow=true; } }
      lod.addLevel(near,0); if(m0b) lod.addLevel(m0b,24*td); lod.addLevel(m1,36*td); lod.addLevel(m2,100*td);   /* (polish, D6: the tier's terrain detail scales the levels' distances: BALANCED 0.8 = 35 m / 80 m) */
      root.add(lod); info.chunks++; info.tris+=m0.geometry.index.count/3;
    }
    if(RUTS.want) rutsApi=rutsWire(R,G,null,null,mat,info,look);   /* (part 8: the memory at HIGH: the texture shades the lines and lifts the vertices; the wheels read the same heights) */
  } else {
    /* Reduce effects / the TV: ONE mesh, rows every 0.5 m where the dirt is shaped along the lap (a jump, whoops, sand) and every 1 m elsewhere (ruts and berms vary slowly along it) */
    const rw=R.rows, RL=!!(C.layout&&C.layout.prof), shaped=i=>{ i=((i%R.ns)+R.ns)%R.ns; if(RL){ const a=(i-1+R.ns)%R.ns, b=(i+1)%R.ns; return Math.abs(rw.F[a]-2*rw.F[i]+rw.F[b])>0.055||rw.whoop[i]>0; } return rw.F[i]>0.004||rw.sand[i]>0.01||rw.whoop[i]>0; };   /* (brief 112: a measured course stands over its hill nearly everywhere: a row a metre only where the dirt really bends, under 3 cm off elsewhere; the wheels follow the same mesh) */
    const list=[0]; for(let i=1;i<R.ns;i++){ if(i%2===0||shaped(i)||shaped(i-1)||shaped(i+1)||shaped(i+2)) list.push(i); } list.push(R.ns);
    G.cut=!(C.kind!=="stadium"); G.S=trkOf(look).map(lin); installMeshGround(R,G,list);   /* fix11: the riders' wheels follow this mesh's own triangles (see installMeshGround) */
    const L2=twice(list,G.crease), clods=clodList(G,C,C.kind==="stadium"?230:220), m=gridMesh(G,L2,1,0,0,0,false,mat,null,clods); info.tris=m.geometry.index.count/3; info.chunks=pieces(root,m,L2.length,Math.max(3,Math.min(8,Math.round(R.L/(C.L>1000?290:170)))),mat,L2,clods);   /* (brief 93: the same mesh in pieces along the lap: a piece out of the picture is not drawn) */
    if(G.PM) rutsApi=rutsWire(R,G,L2,m,mat,info,look);
  }
  /* (number 30 E) THE LUMPS: a pool of small clods and stones that follows the lens along the course (r3d-dirt-pebbles.js): one draw call, 8 triangles a lump */
  let pebMat=null; { const S2=trkOf(look), reach=hi?40:30, pk=(c,d)=>look.trk?(hi?mudOn(soilRich(c,d,0.92),look):soilRich(c,d,LUMP_DK)):hi?stadSoil(c):c;   /* (outdoors as dark as the ground they lie on: they were white chips. Part 8: at HIGH their shade is a real one, the sky's light on it a third: at LUMP_DK and 0.1 they were black glass) */ pebMat=hi&&!(q&&q.rank!=null&&q.rank<2)?new THREE.MeshStandardMaterial({color:0xffffff,roughness:1,metalness:0,envMapIntensity:0.3}):new THREE.MeshLambertMaterial({color:0xffffff}); pebMat.userData.keepEnv=true; clodNight(pebMat,reach,look,hi);
    const pf=pebbleField({C,Co:G.Co,R,pool:0,reach:reach,per:hi?20:12,mat:pebMat,lite:pk(lin(S2[0]),1),base:pk(lin(S2[1]))}); root.add(pf); info.pebbles=pf.count; info.tris+=pf.count*12; }
  root.traverse(o=>{ if(o.isMesh) o.geometry.addEventListener("dispose",()=>{ track.dispose(); if(wearT) wearT.dispose(); }); });
  info.meshMs=RT()-t2;
  R.m=1;   /* (built groomed; until the race sets the night (setNight), the ground is the worn track of milestone 2) */
  return {root,relief:R,info,track,clodMat,pebMat,rutsApi};
}

/* ---------------- the start path (a flatter strip: the same material, neutral track texture) ---------------- */
function startMesh(C,look,q,mat){
  const Co=CO(), S=trkOf(look), RC=c=>look.trk?soilRich(c,0,1):c, base=RC(lin(S[1])), dark=RC(lin(S[2])), outdoor=C.kind!=="stadium", grassEdge=edgeOf(look), shade=look.light||null;   /* (part 8: the start field is the track's own rich brown) */
  if(!(C.S&&C.S.n)) return null;
  const P2=[], C2=[], U2=[], W2=[], I2=[], S2=C.S, fr2=[-1.5,-1,-0.75,-0.5,-0.25,0,0.25,0.5,0.75,1,1.5], nl2=fr2.length, st2=Math.max(1,Math.round((q.lo?2:1)*C.ds/S2.ds));
  let rows=0;
  const real=!!(C.layout&&(C.layout.site==="steelcity"||C.layout.site==="lorettalynn"||C.layout.site==="thundervalley")), lapUnder=(x,z)=>{ let bi=-1, bd=0.6; for(let i=0;i<C.N;i+=2){ const dx=C.x[i]-x, dz=C.z[i]-z, d=Math.sqrt(dx*dx+dz*dz)-C.hw[i]; if(d<bd){ bd=d; bi=i; } } if(bi<0) return 1e9; let j=Math.abs(bi*C.ds-C.join); j=Math.min(j,C.L-j); if(j<12) return 1e9; const la=-(x-C.x[bi])*Math.sin(C.th[bi])+(z-C.z[bi])*Math.cos(C.th[bi]); return Co.ground(C,bi*C.ds,Math.max(-C.hw[bi],Math.min(C.hw[bi],la)))-0.2; };   /* (fix62: at Steel City and Loretta Lynn's the start field's edge is at most 3 m wide and where it meets the lap's lane it lies 0.2 m under the lap's own dirt, so no panel covers the rollers or the riders' wheels) */
  const lst=Math.max(1,Math.round(1/C.ds)), inLoop=(x,z)=>{ let b=-6; for(let i=0;i<C.N;i+=lst){ const dx=C.x[i]-x, dz=C.z[i]-z, r=C.hw[i]-b; if(dx*dx+dz*dz<r*r) b=C.hw[i]-Math.sqrt(dx*dx+dz*dz); } return b; }, IN2=[];   /* (how far inside the lap's lane, m; minus outside: the shader cuts the sheet along that line) */
  /* (the audit of the start: the ground the riders stand on, behind the gate, is the strip's own soil too: a few rows straight back from its first one, with a ragged end; it was a blurred slab with a white rim, ruler-straight) */
  const nb=Math.max(2,Math.ceil((outdoor?8.6:3.0)/(st2*S2.ds))), bk=nb*st2*S2.ds;
  for(let q=-nb*st2;q<S2.n;q+=st2){ rows++; const i=Math.max(0,q), bx=Math.min(0,q)*S2.ds, th=S2.th[i], nx=-Math.sin(th), nz=Math.cos(th), hw=S2.hw[i], y0=S2.y[i]||0;
    for(let j=0;j<nl2;j++){ const u=fr2[j], a=Math.abs(u), lat=u*hw+(a>1?(real?Math.min(1.5,3-(a-1)*hw):outdoor?3-(a-1)*hw:(a-1)*3)*Math.sign(u):0); let y=a<=1?y0+0.02+(vnoise(q*0.4,lat)-0.5)*0.012:(S2.y0?S2.y0[i]:y0)+(outdoor?(real?-0.32:-0.02):0.010);   /* (number 30 D: outdoors the start field's rim is 3 m wide and runs under the land, which is painted with the same dirt, ragged: it was half a field wide, with edges like a ruler's) */   /* (fix11: the bumps were +-2 cm; the riders' ground here is the flat y0 + 0.02, a tyre sank up to 4 cm: +-6 mm) */
      const px=S2.x[i]+nx*lat+Math.cos(th)*bx, pz=S2.z[i]+nz*lat+Math.sin(th)*bx; const il=inLoop(px,pz); IN2.push(Math.max(il,bx<0?0.9-bk-bx:-9,!outdoor&&a>=1?(a>1?0.62:-0.95):-9));   /* (in a stadium the sheet ends beside its edge along the same ragged line as at a lane: its rim dived under the floor, a ruler's edge) */ if(il>2.2) y=Math.min(y,y0-0.14); if(real){ const g=lapUnder(px,pz); if(g<y) y=g; }
      P2.push(px,y,pz); const lg=shade?Math.pow(0.36+0.64*shade(px,pz),0.72):1, c=a>1?(outdoor?grassEdge:mixc(base,dark,0.25)):mixc(base,dark,0.74+Math.exp(-u*u*3)*0.12); C2.push(c[0]*lg,c[1]*lg,c[2]*lg); U2.push(q*S2.ds,lat); W2.push(a>1?0.25:0.26); } }
  for(let k=0;k<rows-1;k++) for(let j=0;j<nl2-1;j++){ const a=k*nl2+j, b=a+1, c2=a+nl2, d=c2+1; if(Math.min(IN2[a],IN2[b],IN2[c2],IN2[d])>0.85) continue; I2.push(a,b,c2,b,d,c2); }
  const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(P2,3)); g.setAttribute("color",new THREE.Float32BufferAttribute(C2,3)); g.setAttribute("uv",new THREE.Float32BufferAttribute(U2,2));
  g.setAttribute("aWet",new THREE.Float32BufferAttribute(W2,1)); g.setAttribute("aTraf",new THREE.Float32BufferAttribute(new Float32Array(IN2),1)); g.setIndex(I2);
  { const d=new Float32Array(W2.length*4); for(let v=0;v<W2.length;v++){ const i=Math.max(0,Math.min(S2.n-1,(Math.floor(v/nl2)-nb)*st2)); d[v*4]=Math.cos(S2.th[i]); d[v*4+1]=Math.sin(S2.th[i]); d[v*4+2]=U2[v*2+1]/8; d[v*4+3]=fr2[v%nl2]; } g.setAttribute("aDir",new THREE.Float32BufferAttribute(d,4)); } g.computeVertexNormals();
  /* (the night's wear: the start path is groomed for every race: no ruts, the same colour and moisture both ways) */
  { const n=W2.length, c0=new Float32Array(n*4); for(let k=0;k<n;k++){ c0[k*4]=Math.sqrt(Math.max(0,C2[k*3])); c0[k*4+1]=Math.sqrt(Math.max(0,C2[k*3+1])); c0[k*4+2]=Math.sqrt(Math.max(0,C2[k*3+2])); c0[k*4+3]=W2[k]; }   /* (the start strip: aRut 0 (Float32: as is), aCol0 = the square root of its colour, as the track's) */
    g.setAttribute("aRut",new THREE.Float32BufferAttribute(new Float32Array(n),1)); g.setAttribute("aNw",g.attributes.normal.clone()); g.setAttribute("aCol0",new THREE.Float32BufferAttribute(c0,4)); }
  const m=new THREE.Mesh(g,mat); m.receiveShadow=true; return m;
}


/* (the lane-edge blocks and bales, and everything about how they are pushed and where they end: r3d-props.js, brief 93) */

/* how far (x, z) is from the nearest OTHER part of the track: samples within skip m of loop distance s don't count (its own section) */
function roomBeside(C,x,z,s,skip){
  const st=Math.max(1,Math.round(1/C.ds)); let best=1e9;
  for(let i=0;i<C.N;i+=st){ let dd=Math.abs(i*C.ds-s); dd=Math.min(dd,C.L-dd); if(dd<skip) continue; const dx=C.x[i]-x, dz=C.z[i]-z, d=Math.sqrt(dx*dx+dz*dz)-C.hw[i]; if(d<best) best=d; }
  if(C.S&&C.S.n) for(let i=0;i<C.S.n;i+=st){ const dx=C.S.x[i]-x, dz=C.S.z[i]-z, d=Math.sqrt(dx*dx+dz*dz)-C.S.hw[i]; if(d<best) best=d; }
  return best;
}

/* ---------------- the track's material and its scene objects ---------------- */
function tierOf(q){ return q&&q.dirtTier?q.dirtTier:(q&&q.lo?"lo":"hi"); }
function sheenOf(look,hi){ return look&&(look.night||String(look.around||"").indexOf("stadium")===0)?0xffe9d2:hi&&look&&(look.rain||look.mood&&look.mood.rain)?0xe6e2da:0xdfeaff; }   /* (the phone's tiers in the rain: a grey sky's shine, not a blue one: the wet ground was violet) */
/* the material the track is drawn with -> {mat, dirt (a colour texture for the old callers)} */
export function trackMaterial(look,q){
  const tier=tierOf(q), t0=RT(), tiles=kindTiles(look,tier), mat=dirtMaterial(tier,tiles,look);
  mat.userData.tier=tier; mat.userData.tiles=tiles;
  return {mat:mat,dirt:tiles.C};
}
/* the track and the lane-edge blocks, added to the world's root -> {track, frame, relief}; frame(dt, riders) is optional (set it for per-frame work:
   tyre tracks, ruts that deepen...), called by race3d.js with the riders' per-frame state (CONTRACT.md) */
/* [live] addTrack in STEPS (see trackMeshSteps): addTrack() runs every step at once, exactly as before */
export function addTrack(C,look,q,root,mat){ const it=addTrackSteps(C,look,q,root,mat); let r=it.next(); while(!r.done) r=it.next(); return r.value; }
export function* addTrackSteps(C,look,q,root,mat){
  const tb=RT(), tier=mat.userData.tier||tierOf(q), tiles=mat.userData.tiles||kindTiles(look,tier);
  const T=yield* trackMeshSteps(C,look,q,mat,tier,tiles); root.add(T.root);
  yield "track:start";   /* [live] */
  const sm=dirtMaterial(tier,tiles,look,true), st=startMesh(C,look,q,sm);
  if(st){ const sf=buildStartFine(C,tier==="hi"?1024:512,tier==="hi"?128:64), stex=trackTexture(sf,false); sm.userData.mx.uTrack.value=stex; sm.userData.mx.uTm.value.set(1/sf.L,sf.LAT,1/(2*sf.LAT),1);
    st.geometry.addEventListener("dispose",()=>stex.dispose()); root.add(st); }
  let props=null; if(C.kind!=="outdoor"&&look.around!=="hills-trees"){ yield "track:blocks"; props=createBlocks(C,look,q); if(props.n) root.add(props.mesh); }   /* (brief 93: the coloured blocks along the edges, solid things: r3d-props.js) */
  T.info.totalMs=RT()-tb; T.info.tilesMs=T.info.tilesMs||0;
  const nf0=nightFrame([mat,sm,T.clodMat,T.pebMat],C.L,T.relief,q), ra=T.rutsApi; let nf=nf0, setNightF=nf0.setNight;
  if(ra){ nf=function(dt,RST){ nf0(dt,RST); ra.frame(dt,RST); }; setNightF=function(o){ const N=nf0.setNight(o); ra.setNight(N); return N; }; }   /* (number 20: the memory follows the night) */
  return {startMat:st?sm:null,track:T.root,frame:nf,setNight:setNightF,night:nf0.state,relief:T.relief,info:T.info,tier:tier,props:props,ruts:ra,restart:ra?ra.restart:null};
}
/* THE NIGHT'S WEAR (2026-10-19, the CEO: "the ruts get deeper as the night goes on. So for the heat races ... the track should be perfect, but the ruts get deeper and deeper as
   the night goes on, just like actual motocross physics"). race3d.js calls frame(dt, riders) every frame (the dirt zone) and setNight({base, total, len}) for every race: the laps the
   night has run before this race (base), the night's laps in all (total: every race of the round's program, the heats first, the Main last), this race's laps (len). The night's
   progress p = (base + the leader's laps in this race) / total: a pure function of the round, the race and the race's own progress (the leader's race distance, st.D / L), never of
   the frame rate or the screen: the TV in Party Mode and every phone see the same dirt. From p (nightLevels):
     m   the depth of what the racing digs (ruts, their lips, the berm's lip, braking bumps, roost ripples, the whoops' scour, chop and lane): 0.12 at the first heat's gate (a
         groomed track: the practice's faint lines), 0.24 after a heat of a 4-race night, 0.57 at the Main's gate, 1.2 at its flag (1 = milestone 2's ruts, 20-28 cm in a corner)
     wN  the worn look's share (the colours and moisture of the ruts and lips, the clods thrown up, the cavities and the fine detail's strength)
     ws  the line's packing and the race's grooves (the wear map: milestone 2's uWear, now over the night: p^0.8)
   The ground the wheels follow is the relief at m (Rl.m), so the riders ride the worn track: their wheels drop into the ruts that are there. Only uniforms change; nothing is uploaded. */
export function nightLevels(p){
  p=clamp(p,0,1); const m=0.12+1.08*Math.pow(p,1.25), wN=clamp((m-0.12)/0.88,0,1.23);
  return {p:p,m:m,wN:wN,ws:Math.pow(p,0.8),kF:Math.min(1.08,0.5+0.5*wN),kA:Math.min(1.1,0.4+0.6*wN)};
}
function nightFrame(mats,L,Rl,q){
  let relW=-1;   /* (the ladder's piece "relief": the lumps that stand up near the lens; read each frame, one uniform) */
  const N={base:1,total:2,len:1,p:-1};   /* (until setNight: the second half of a night of two races) */
  let last=-1;
  const apply=(p,laps)=>{ const lv=nightLevels(p); if(Rl) Rl.m=lv.m; N.p=p; N.m=lv.m; N.wN=lv.wN;
    for(const m of mats){ const U=m&&m.userData.mx; if(!U) continue; if(U.uNight) U.uNight.value.set(lv.m,lv.wN,lv.kF,lv.kA); if(U.uTile) U.uTile.value.w=0.62+0.38*Math.min(1,lv.wN); if(U.uWear){ U.uWear.value.x=lv.ws; U.uWear.value.y=laps; } } };
  const f=function(dt,RST){
    if(q&&!q.lo) skyGain();
    const pc=q&&q.live&&q.live.pieces, rw=pc&&pc.relief===false?0:1; if(rw!==relW){ relW=rw; for(const m of mats){ const U=m&&m.userData.mx; if(U&&U.uHe) U.uHe.value.z=rw; } }
    let Dm=0; if(RST) for(let i=0;i<RST.length;i++){ const st=RST[i]; if(st&&st.visible!==false&&typeof st.D==="number"&&st.D>Dm) Dm=st.D; }
    const laps=Dm/L, p=clamp((N.base+Math.min(N.len,laps))/Math.max(1e-6,N.total),0,1);
    if(Math.abs(p-last)<1e-4) return; last=p; apply(p,laps);
  };
  f.setNight=function(o){ o=o||{}; const len=Math.max(1,+o.len||1), total=Math.max(len,+o.total||2*len), base=clamp(o.base!=null?+o.base:total-len,0,total-len);
    N.base=base; N.total=total; N.len=len; last=-1; apply(clamp(base/total,0,1),0); return N; };
  f.state=N;
  return f;
}
