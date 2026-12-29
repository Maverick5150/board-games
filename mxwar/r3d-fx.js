/* MOTOCROSS WAR 3D — EFFECTS (owner: fx): the flying dirt and the race atmosphere, all driven by the riders' real motion.
   Number 9 of the art director's list ("flying dirt is torn cardboard"): the dirt is lumps of the venue's own soil, thrown by the physics of the tyre. What it draws (every piece pooled and instanced, counts set by the quality tier):
   - THE THROW (tyreV): the knobs of the rear tyre throw the soil off at the speed the tyre slips over the ground (8 to 20 m/s when he opens the gas, a few at a steady
     speed), most of it low, in a fan of 20 to 40 degrees straight back, turned to the outside in a turn. A landing throws a low ring of crumbs; hard braking pushes a
     small wave ahead of the front wheel; the front tyre in a berm flicks to the outside; take-offs and crashes throw their own.
   - CRUMBS (r3d-spray.js): thousands of pieces on the GPU, written once when thrown: fine crumbs of 3 to 9 mm and lumps of 1 to 5 cm (nine in ten under 3 cm), each a small
     knobbly ball of soil lit on its own surface by the scene's lights (a light and a dark side), flying p0 + v0 (1 - e^-kt) / k - g t^2 / 2 (the air takes the throw: fine
     crumbs stop within 2 to 4 m; gravity is the true 9.81), bouncing once on the real ground, lying, then sinking away. No streaks, no blur, no lens mud: the picture stays sharp.
   - CLODS: low-poly lumps (an InstancedMesh, 20 triangles, 12 on the weak tiers): damp soil a third darker than the top of the ground, 1.2 to 5 cm (a 6 to 8 cm clod off a
     hard launch now and then, never more than three in the air), the same flight (they come down 5 to 8 m back at full slip), one dull bounce, then they lie: some stay
     on the ground for the rest of the race (the tail of the same mesh).
   - SPRITES (one instanced billboard draw call): DUST puffs (lumpy, baked normals, the soil's own dry colour, lit by the scene's lights and never brighter than the level
     ground under them; a faint glow against the ring of floodlight banks in a stadium; thinner higher up) and HAZE (big faint puffs trailing the pack). THE VEIL RULE: a puff fades
     from 2.2 m to 0.7 m from the lens, never covers more than about a fifth of the frame's height, and the whole dust layer's coverage of the frame is capped (`uVeil`,
     worked out while the frame is drawn from the drawing camera: nothing in the simulation reads the camera). TYRE MARKS: dark scuffs where a wheel dug, slid or landed.
   - MOTES (high tier): dust specks floating round the camera.
   Emission rules (FX.inputs / FX.rider / take-off / landing / crash) read the per-rider state of CONTRACT.md section 5. Determinism: a private seeded
   generator (never Math.random); the simulation never reads the camera on the high tiers; the crumbs move with the simulation clock (a uniform).
   API (race3d.js hook zones): createFx({lo, C, look, tier?, fx?}) -> FX: FX.group, FX.inputs(st, dt), FX.rider(st, dt), FX.step(dt), FX.focus(a, b),
   FX.crashStart(f, gy, r), FX.crashStep(...), FX.stats(), FX.setBudget(0..1), FX.debug(x, z, r), FX.hash(), FX.dispose(), FX.part (the clods).
   The old module functions emit(P, ...) and stepParticles(P, dt) stay (r3d-riders.js re-exports them). */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
import {makeRain,marksMat} from "./r3d-weather.js";
import {crumbMaterial,lumpDiam,fineDiam,dragFor,fallPoint} from "./r3d-spray.js";   /* (number 9: the crumbs are lumps of soil lit on their own surface, with real gravity, drag and one bounce: r3d-spray.js) */
import {createRoost} from "./r3d-roost.js";   /* (the owner's "flying dirt you can see from the sofa": the fan behind a tyre on the gas, the start's wall, the landing ring, the water: r3d-roost.js) */
const THREE=THREE_NS;
import {canvas,clamp,sstep} from "./r3d-util.js";
import {soilOf} from "./r3d-track.js";
import {stadSoil,mudOn,lumpTones,groundU,stadU,ROUGH_SOIL,crumbly} from "./r3d-dirt-light.js";
import {motionMode,isTV} from "./r3d-quality.js";
const GL=typeof window!=="undefined"?window:globalThis;
const TUNE=GL.__fxk=GL.__fxk||{lump:1,lumpS:1,dust:1,card:1,crumb:1,clod:1,wall:1};   /* (tests: the amounts, changed live while looking at the pictures) */

/* ---------------- the tiers: how much of everything (perf: pass {tier: "high" | "medium" | "low" | "stick"} or {fx: {...overrides}} in Q.options) ----------------
   specks = the GPU crumb pool (spk = its emission scale); clods = mesh rocks; puffs / haze = dust sprites; veil = the dust layer's coverage cap; depth = the specks' cores write depth (the depth of field);
   bank = how strongly the dust glows when it is seen against the ring of floodlight banks (forward scattering); size = crumbs and clods larger on the
   lower resolutions and smaller pools (FIRE TV draws 960x540: a 1 cm crumb there is under a pixel at 5 m); grit = the sprites of fine grit in the roost (number 9) */
/* (number 9: no mud on the lens any more (lens 0: the picture stays crystal clear, a brown blot hung in the sky); the crumbs' size on the screen: minPx / maxPx = their least and greatest
   radius in pixels of the drawn picture; their true size is the same on every tier (r3d-spray.js) and the weak tiers no longer blow the lumps up (size / csz / ssz 1)) */
const TIERS={
  high:  {n:"high",   marks:900, lay:600, specks:20000, spk:1.30, clods:1100, puffs:520, haze:36, motes:170, lens:0, rock:20, rate:1.00, atlas:128, pbr:true,  depth:true,  veil:0.34, dustA:1.5, dustCap:0.26, air:0.85, minPx:0.6, maxPx:10, bank:0.20, size:1.0, grit:300},
  medium:{n:"medium", marks:700, lay:300, specks:5000, spk:0.90, clods:560,  puffs:240, haze:14, motes:80,  lens:0, rock:20, rate:0.85, atlas:128, pbr:true,  depth:true,  veil:0.30, dustA:1.3, dustCap:0.22, air:0.7, minPx:0.6, maxPx:9, bank:0.18, size:1.0, grit:160},
  low:   {n:"low",    minS:0.006, marks:200, lay:200, specks:1200, spk:0.55, clods:300,  puffs:64,  haze:0,  motes:0,   lens:0, rock:20,  rate:0.7,  atlas:96,  pbr:false, depth:false, veil:0.24, minPx:0.65, maxPx:8,  bank:0.10, size:1.0, grit:60},
  ultra: {n:"ultra",  marks:1200, lay:600, specks:26000, spk:1.45, clods:1200, puffs:680, haze:44, motes:210, lens:0, rock:20, rate:1.00, atlas:128, pbr:true,  depth:true,  veil:0.36, dustA:1.6, dustCap:0.28, air:0.9, minPx:0.6, maxPx:11, bank:0.20, size:1.0, grit:360},
  stick: {n:"stick",  minS:0.007, marks:300, mkA:0.9, lay:280, dustA:1.2, specks:1400, spk:0.70, clods:360,  puffs:110, puffsRace:84, dsz:1.5, haze:0,  motes:0,   lens:0, rock:20,  rate:0.6,  atlas:96,  pbr:false, depth:false, veil:0.20, minPx:0.65, maxPx:7,  bank:0.02, size:1.0, gain:0.9, grit:60}   /* (gain, number 30 C: the TV's lamps are white and strong now: the dust keeps the ground's own tone) */
};
const ALIAS={firetv:"stick",stick:"stick",low:"low",balanced:"medium",medium:"medium",high:"high",ultra:"ultra"};
function tierOf(o){
  let t=ALIAS[String(o.tier||o.fxTier||o.quality||"").toLowerCase()];
  if(o.lo){ if(t!=="stick"&&t!=="low") t=isTV()?"stick":"low"; } else if(!t) t="high";   /* Reduce effects is the weak tiers whatever the name */
  const r=Object.assign({},TIERS[t]); if(o.fx&&typeof o.fx==="object"&&o.fx.clods!=null) Object.assign(r,o.fx);   /* (perf's q.fx is {particles, scale}: not a pool override) */
  return r;
}

/* ---------------- the old particle ring buffer (kept: r3d-riders.js still re-exports these two) ---------------- */
export function emit(P,x,y,z,vx,vy,vz,size,life,dirt){
  const k=P.next; P.next=(P.next+1)%P.n;
  P.pos[k*3]=x; P.pos[k*3+1]=y; P.pos[k*3+2]=z; P.vel[k*3]=vx; P.vel[k*3+1]=vy; P.vel[k*3+2]=vz; P.life[k]=life; P.max[k]=life; P.size[k]=size;
  const c=dirt||[0.36,0.27,0.19]; P.col[k*3]=c[0]; P.col[k*3+1]=c[1]; P.col[k*3+2]=c[2]; P.vari[k]=(k*7)%4;
}
export function stepParticles(P,dt){
  for(let k=0;k<P.n;k++){ if(P.life[k]<=0){ if(P.alpha) P.alpha[k]=0; continue; } P.life[k]-=dt; const t=P.life[k]/P.max[k];
    P.vel[k*3+1]-=9.81*dt*(P.size[k]>0.3?0.15:1); const dr=P.size[k]>0.3?1-1.6*dt:1-0.4*dt; P.vel[k*3]*=dr; P.vel[k*3+2]*=dr;
    P.pos[k*3]+=P.vel[k*3]*dt; P.pos[k*3+1]+=P.vel[k*3+1]*dt; P.pos[k*3+2]+=P.vel[k*3+2]*dt;
    if(P.size[k]>0.3) P.size[k]+=dt*0.9;
    if(P.alpha) P.alpha[k]=Math.max(0,Math.min(1,t*1.6))*(P.size[k]>0.3?0.32:0.9); }
}

/* ---------------- the dust puff atlas: 2 x 2 lumpy puffs; R, G = the puff's surface normal in screen space, B = density, A = coverage ---------------- */
let ATLAS_CACHE={};
function atlasData(cell){
  if(ATLAS_CACHE[cell]) return ATLAS_CACHE[cell];
  const W=cell*2, c=canvas(W,W), x=c.getContext("2d",{willReadFrequently:true});
  x.clearRect(0,0,W,W);
  let sd=987654321; const R=()=>{ sd=(sd*16807)%2147483647; return sd/2147483647; };
  for(let v=0;v<4;v++){
    const ox=(v%2)*cell, oy=(v>>1)*cell, nb=22+v*3;
    for(let k=0;k<nb;k++){
      const a=R()*6.2832, d=Math.pow(R(),0.8)*0.26*cell, px=ox+cell*0.5+Math.cos(a)*d, py=oy+cell*0.5+Math.sin(a)*d*0.88, r=(0.07+0.115*R())*cell, g=x.createRadialGradient(px,py,0,px,py,r);
      g.addColorStop(0,"rgba(255,255,255,0.5)"); g.addColorStop(0.5,"rgba(255,255,255,0.24)"); g.addColorStop(1,"rgba(255,255,255,0)");
      x.fillStyle=g; x.beginPath(); x.arc(px,py,r,0,6.2832); x.fill();
    }
  }
  const src=x.getImageData(0,0,W,W).data, h=new Float32Array(W*W), out=new Uint8Array(W*W*4);
  for(let i=0;i<W*W;i++) h[i]=src[i*4+3]/255;
  const at=(i,j)=>h[Math.max(0,Math.min(W-1,j))*W+Math.max(0,Math.min(W-1,i))];
  for(let j=0;j<W;j++) for(let i=0;i<W;i++){
    const cx=((i%cell)+0.5)/cell*2-1, cy=((j%cell)+0.5)/cell*2-1, rr=Math.sqrt(cx*cx+cy*cy), win=1-sstep(0.7,0.97,rr);
    const hx=at(i+2,j)-at(i-2,j), hy=at(i,j+2)-at(i,j-2);
    let nx=-hx*2.6, ny=hy*2.6; const L=Math.sqrt(nx*nx+ny*ny+1); nx/=L; ny/=L;
    const hh=h[j*W+i]*win, a=sstep(0.03,0.5,hh)*win, o=((W-1-j)*W+i)*4;   /* the canvas is top down, a GL texture bottom up */
    out[o]=Math.round((nx*0.5+0.5)*255); out[o+1]=Math.round((ny*0.5+0.5)*255); out[o+2]=Math.round(Math.min(1,hh*1.6)*255); out[o+3]=Math.round(a*255);
  }
  return (ATLAS_CACHE[cell]={data:out,size:W});
}
function atlasTexture(cell){
  const A=atlasData(cell), t=new THREE.DataTexture(A.data,A.size,A.size,THREE.RGBAFormat);
  t.colorSpace=THREE.NoColorSpace; t.minFilter=THREE.LinearMipmapLinearFilter; t.magFilter=THREE.LinearFilter; t.generateMipmaps=true; t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping; t.needsUpdate=true; return t;
}

/* ---------------- one lump of dirt (number 31): a rounded, irregular clod. 8 corners (12 triangles) on the weak tiers, 12 corners (20 triangles) on the strong ones; every corner is pulled to its own radius and the whole lump is squashed,
   so no two look alike; the normals are half the facet, half the radius: round enough to be soil, with a crisp lit side and a shadow side. Never a pyramid, never a flat tile. The underside is darker (a baked contact shadow) ---------------- */
function rockGeometry(tris,soft){   /* (soft: the phone's tiers: no tone of its own for every face, the shoulders rounder: a clod, no cut stone; r3d-dirt-light.js crumbly draws its crumbs) */
  const g0=tris>=20?new THREE.IcosahedronGeometry(1,0):new THREE.BoxGeometry(1,1,1), g=g0.index?g0.toNonIndexed():g0, p=g.attributes.position, seen=new Map();
  for(let i=0;i<p.count;i++){
    const x=p.getX(i), y=p.getY(i), z=p.getZ(i), key=x.toFixed(3)+","+y.toFixed(3)+","+z.toFixed(3), l=Math.hypot(x,y,z)||1;
    let d=seen.get(key); if(d===undefined){ const s=Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453; d=0.74+0.5*(s-Math.floor(s)); seen.set(key,d); }
    p.setXYZ(i,x/l*d,y/l*d*0.9,z/l*d);
  }
  g.computeVertexNormals();
  const nr=g.attributes.normal, col=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++){ const x=p.getX(i), y=p.getY(i), z=p.getZ(i), l=Math.hypot(x,y,z)||1, nx=nr.getX(i)*0.5+x/l*0.5, ny=nr.getY(i)*0.5+y/l*0.5, nz=nr.getZ(i)*0.5+z/l*0.5, nl=Math.hypot(nx,ny,nz)||1; nr.setXYZ(i,nx/nl,ny/nl,nz/nl); }
  for(let i=0;i<p.count;i++){ const f=Math.floor(i/3), h=Math.sin(f*91.7+1.3)*43758.5453, tone=(soft?1:0.8+0.4*(h-Math.floor(h)))*(0.55+0.6*clamp(p.getY(i)/0.7*0.5+0.5,0,1)); col[i*3]=tone; col[i*3+1]=tone*0.97; col[i*3+2]=tone*0.93; }
  g.setAttribute("color",new THREE.BufferAttribute(col,3)); return g;
}

/* ---------------- the sprite shaders (dust and haze): instanced billboards, lit with the scene's own lights ---------------- */
const LIGHT_FN=[
"vec3 sceneLight(vec3 n,vec3 vd,float back){",   /* the scene's lights on a soft normal: ambient + hemisphere + wrapped directional, plus the forward scatter toward a light behind the particle (tinted warm, like the cover's backlit dust) */
"  vec3 L=ambientLightColor;",
"  #if NUM_HEMI_LIGHTS > 0",
"  for(int i=0;i<NUM_HEMI_LIGHTS;i++) L+=getHemisphereLightIrradiance(hemisphereLights[i],n);",
"  #endif",
"  #if NUM_DIR_LIGHTS > 0",
"  for(int i=0;i<NUM_DIR_LIGHTS;i++){ vec3 ld=directionalLights[i].direction; float w=dot(n,ld)*0.5+0.5; float f=max(0.0,dot(vd,ld)); L+=directionalLights[i].color*(w*w+back*f*f*f*vec3(1.0,0.78,0.5)); }",
"  #endif",
"  return L*RECIPROCAL_PI;",
"}"].join("\n");
/* (number 30 B) THE LIGHT ON THE LEVEL GROUND: flying dirt is the ground's own soil under the same lamps, so every lump takes this light and is only a little brighter or darker by its side: never glowing, never black, whatever the venue */
const GROUND_FN=[
"vec3 groundLight(){ vec3 up=normalize((viewMatrix*vec4(0.0,1.0,0.0,0.0)).xyz), L=ambientLightColor;",
"  #if NUM_HEMI_LIGHTS > 0",
"  for(int i=0;i<NUM_HEMI_LIGHTS;i++) L+=getHemisphereLightIrradiance(hemisphereLights[i],up);",
"  #endif",
"  #if NUM_DIR_LIGHTS > 0",
"  for(int i=0;i<NUM_DIR_LIGHTS;i++) L+=directionalLights[i].color*max(0.0,dot(up,directionalLights[i].direction));",
"  #endif",
"  return L*RECIPROCAL_PI; }"].join("\n");
const SPR_VS=[
"attribute vec4 aA; attribute vec4 aB; attribute vec4 aC; attribute vec4 aD;",   /* aA = x y z radius; aB = vx vy vz alpha; aC = r g b kind (1..4 puff variants); aD = rotation, the ground under it, -, - */
"uniform float uH; uniform float uVeil; uniform float uCapR; uniform float uBank; uniform float uMinS; uniform vec4 uSun;",
"varying vec2 vUv; varying vec4 vC; varying float vA; varying vec2 vRot; varying vec3 vVP; varying float vGlow; varying float vHt; varying float vHz;",
"#include <fog_pars_vertex>",
"void main(){",
"  vec4 mvPosition=modelViewMatrix*vec4(aA.xyz,1.0);",
"  float depth=max(0.05,-mvPosition.z), size0=aA.w, size=max(size0,depth*uMinS), alpha=aB.w*mix(1.0,size0/size,0.55);",   /* (number 30 D: a puff never shrinks under a share of its distance: dust and roost still read in the wide shots, a little fainter) */
"  vec2 c=position.xy;",
"  float cs=cos(aD.x), sn=sin(aD.x); vec2 off=vec2(cs*c.x-sn*c.y,sn*c.x+cs*c.y)*size; vRot=vec2(cs,sn);",
"  float ry=size*projectionMatrix[1][1]/depth;",                    /* the puff's radius as a share of the half height */
"  alpha*=smoothstep(0.7,2.2,depth);",                               /* m2: a puff fades from 2.2 m to 0.7 m from the lens (it never fills the lens) */
"  alpha*=ry>uCapR?mix(pow(uCapR/ry,1.5),1.0,smoothstep(3.0,6.0,depth)):1.0;",   /* m2: near the lens no single puff covers more than about a quarter of the frame's height; from 6 m a big cloud is a cloud (the layer cap still holds) */
"  alpha*=mix(1.0,0.4,smoothstep(0.7,3.0,aA.y-aD.y))*(1.0-smoothstep(0.9,1.8,aA.y-aD.y));",   /* (wave 2: dust starts at the ground; at head height it is gone: no ghost beside a fallen rider) */              /* m2: denser near the floor, thinner higher up */
"  alpha*=uVeil;",                                                   /* m2: the whole dust layer's coverage cap (set while the frame is drawn) */
"  vec3 wd=normalize(aA.xyz-cameraPosition); float ce=0.868*sqrt(max(0.0,1.0-wd.y*wd.y))+0.497*wd.y;",   /* m2: the ring of floodlight banks 30 degrees up all round the bowl: the angle between the view ray and the nearest bank */
"  vGlow=uBank*0.64/pow(1.36-1.2*clamp(ce,-1.0,1.0),1.5);",
"  vHz=aD.z; vGlow+=aD.z*uSun.w*0.64/pow(1.36-1.2*clamp(dot(wd,uSun.xyz),-1.0,1.0),1.5);",   /* (the haze outdoors: the same forward scatter toward the sun; aD.z = 1 in the haze's slots) */          /* forward scattering (Henyey-Greenstein, g 0.6): dust seen against the lights glows, dust seen from above does not */
"  vHt=(aA.y-aD.y)+(sn*c.x+cs*c.y)*size*viewMatrix[1][1];",   /* (number 30 D: the height above the ground of this corner of the card: the fragment shader fades the part under the soil, so no card meets the ground in a hard line) */
"  mvPosition.xy+=off; vVP=mvPosition.xyz; vUv=c*0.5+0.5; vC=aC; vA=alpha;",
"  gl_Position=projectionMatrix*mvPosition;",
"  #include <fog_vertex>",
"}"].join("\n");
const SPR_FS=[
"uniform sampler2D uAtlas; uniform float uGain;",
"varying vec2 vUv; varying vec4 vC; varying float vA; varying vec2 vRot; varying vec3 vVP; varying float vGlow; varying float vHt; varying float vHz;",
"#include <common>",
"#include <fog_pars_fragment>",
"#include <lights_pars_begin>",
LIGHT_FN,
GROUND_FN,
"void main(){",
"  vec3 vd=normalize(vVP);",
"  float gk=step(4.5,vC.w), cell=floor(vC.w-0.5-4.0*gk); vec2 uv=(vec2(mod(cell,2.0),floor(cell*0.5))+0.02+0.96*vUv)*0.5; vec4 t=texture2D(uAtlas,uv);",
"  vec2 nt=t.rg*2.0-1.0; vec3 n=normalize(vec3(vRot.x*nt.x-vRot.y*nt.y,vRot.y*nt.x+vRot.x*nt.y,0.62));",
"  vec3 L=sceneLight(n,vd,0.25*(1.0-gk))*(1.0-0.26*t.b)+(1.0-gk)*vGlow*vC.rgb*2.4*(0.45+0.55*(1.0-t.b));",   /* the thick middle is a little darker (self shadow) unless the light is behind it */
"  L=min(L,groundLight()*(1.2+1.4*vHz));",   /* (the haze against a low sun may glow up to 2.6 times the ground's light: a thin golden veil, never white) */   /* (number 9: a puff is the soil's own dust: never lit brighter than the level ground under the same lamps; a sun behind it no longer makes it glow white) */
"  float a=pow(t.a,1.6);",
"  if(gk>0.5){ vec2 g=vUv*9.0+vec2(cell*3.7,cell*1.9); vec2 i=floor(g), f=fract(g); f=f*f*(3.0-2.0*f);",   /* (number 9: the grit is grains, not a cloud: a speckle of value noise thins it into clumps) */
"    float h00=fract(sin(dot(i,vec2(127.1,311.7)))*43758.5453), h10=fract(sin(dot(i+vec2(1.0,0.0),vec2(127.1,311.7)))*43758.5453), h01=fract(sin(dot(i+vec2(0.0,1.0),vec2(127.1,311.7)))*43758.5453), h11=fract(sin(dot(i+vec2(1.0,1.0),vec2(127.1,311.7)))*43758.5453);",
"    a=smoothstep(0.0,0.5,t.a)*smoothstep(0.3,0.62,mix(mix(h00,h10,f.x),mix(h01,h11,f.x),f.y)); }",
"  vec4 col=vec4(vC.rgb*L*uGain,a*vA*smoothstep(0.0,0.3,vHt));",   /* m2: softer edges (dust, not a disc) */
"  if(col.a<0.003) discard;",
"  gl_FragColor=col;",
"  #include <tonemapping_fragment>",
"  #include <colorspace_fragment>",
"  #include <fog_fragment>",
"}"].join("\n");

/* ---------------- the crumbs: r3d-spray.js (number 9) ---------------- */

const MOTE_VS=[
"uniform vec3 uCam; uniform float uT; uniform vec3 uBox; uniform float uH; uniform float uSize;",
"varying float vA;",
"void main(){",
"  vec3 s=position;",
"  vec3 p=s*uBox+vec3(0.5*sin(uT*0.31+s.y*40.0),-0.16*uT+0.35*sin(uT*0.23+s.x*30.0),0.5*cos(uT*0.27+s.z*30.0));",
"  vec3 q=mod(p-uCam,uBox)-0.5*uBox; vec4 mv=viewMatrix*vec4(uCam+q,1.0);",
"  float depth=max(0.2,-mv.z), e=max(abs(q.x)/uBox.x,max(abs(q.y)/uBox.y,abs(q.z)/uBox.z));",
"  float tw=0.5+0.5*sin(uT*(1.3+s.x*2.2)+s.z*60.0);",
"  gl_PointSize=clamp(uSize*uH/depth,1.4,3.6);",
"  vA=(1.0-smoothstep(0.34,0.5,e))*(0.35+0.65*tw)*smoothstep(0.8,3.0,depth)*(1.0-smoothstep(16.0,28.0,depth))*step(0.0,-mv.z);",
"  gl_Position=projectionMatrix*mv;",
"}"].join("\n");
const MOTE_FS=[
"uniform vec3 uCol; varying float vA;",
"void main(){ vec2 d=gl_PointCoord-0.5; float r=dot(d,d)*4.0; if(r>1.0||vA<0.004) discard; gl_FragColor=vec4(uCol,vA*(1.0-r)*0.6);",
"  #include <tonemapping_fragment>",
"  #include <colorspace_fragment>",
"}"].join("\n");

export function createFx(opts){
  opts=opts||{};
  const lo=!!opts.lo, C=opts.C, look=opts.look||{}, T=tierOf(opts), OFF=motionMode()==="off", stadium=!!(C&&C.kind==="stadium"), CAM=opts.cam||null, WIDE=T.n==="high"||T.n==="ultra", LIVE=opts.live||null;   /* the camera ranks the riders: the pools are small against 40 of them (it was the weaker tiers only until the PS5 look) */
  const grp=new THREE.Group(); grp.name="fx";
  const MXC=GL.MXWar&&GL.MXWar.Course;
  /* the soil (linear colours; the shaders light them): wet = dark moist crumbs and clods, mid = the soil, dry = light dry tan, dust = the fine dust
     (m2: darker and more saturated than milestone 1's: lit by a 6.8 key their highlights now stay warm brown instead of clipping to cream) */
  const soil=look.soil||"stadium-dirt";
  const B0=soil==="sand"?{clod:[0.30,0.22,0.12],dust:[0.40,0.31,0.19],loose:1.0}:soil==="hardpack"?{clod:[0.16,0.1,0.058],dust:[0.34,0.25,0.15],loose:0.8}
    :soil==="loam"?{clod:[0.07,0.045,0.027],dust:[0.22,0.155,0.1],loose:0.45}:soil==="clay"?{clod:[0.15,0.07,0.034],dust:[0.31,0.19,0.105],loose:0.6}:{clod:[0.19,0.108,0.056],dust:[0.30,0.19,0.10],loose:0.7};
  const mul=(c,k)=>[c[0]*k,c[1]*k,c[2]*k], mix3=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
  /* (number 30 B: THE FLYING DIRT IS THE GROUND'S OWN: moist clumps, the body of the track, a little of its dry crust; the dust is its dry colour, paler and greyer, and in a stadium, where the floor is watered, there is little of it) */
  const S30=T.pbr?soilOf(look).map(c=>stadium?stadSoil(c):mudOn(c,look)):soilOf(look), grey=c=>{ const l=c[0]*0.3+c[1]*0.59+c[2]*0.11; return mix3(c,[l*1.06,l,l*0.92],0.35); }, WETAIR=stadium?T.air||0.5:1, DRYD=T.pbr&&!stadium&&!((look.wet||0)>0.3), DUSTK=DRYD?1.7:1, DUSTO=DRYD?1.2:1;   /* (DUSTK, DUSTO: the phone's tiers on a dry day outdoors: more dust behind a fast wheel, a little thicker) */
  /* the ground's own albedo (r3d-track.js: the palette x GROUND_DK 0.62, a sixth greyer; the TV's stadium clay that much darker again): f = darker (wet) or lighter (dry) */
  const GDK=0.62, dk=(c,f)=>{ const l=0.3*c[0]+0.59*c[1]+0.11*c[2], q=GDK*f*(stadium&&!T.pbr?0.78:1); return [(c[0]*0.84+l*0.16)*q,(c[1]*0.84+l*0.16)*q,(c[2]*0.84+l*0.16)*q]; };
  const COL={wet:mix3(S30[2],S30[1],0.25),mid:mix3(S30[1],S30[0],0.12),dry:mix3(S30[1],S30[0],0.3),dust:grey(dk(S30[0],1.12)),loose:B0.loose};   /* (number 9: the dust is the soil's own colour, dry and a little greyer, not a pale cream) */
  if(stadium&&!T.pbr) for(const k of ["wet","mid","dry"]) COL[k]=mul(COL[k],0.78);   /* (the TV's packed clay is drawn that much darker: r3d-track.js dimOf) */
  COL.clod=COL.mid;
  /* (number 30 D: THE SOIL'S OWN THROW. Sand: long pale-gold fans and plenty of fine dust, few lumps. Hard ground: small stones and a dust trail. Loam: dark, clumpy, heavy blobs, little dust. Clay and the stadium's packed dirt in between.
     clod = how many lumps, csz = their size, dust = the fine dust, fine = the crumbs and spray, len = how far the fan reaches) */
  const PF=soil==="sand"?{clod:0.35,csz:0.8,dust:1.6,fine:1.35,len:1.3,stone:0}:soil==="hardpack"?{clod:0.6,csz:0.8,dust:1.35,fine:1.1,len:1.0,stone:0.22}
    :soil==="loam"?{clod:1.5,csz:1.35,dust:0.5,fine:0.85,len:0.85,stone:0}:soil==="clay"?{clod:1.15,csz:1.15,dust:0.75,fine:0.95,len:0.92,stone:0}:{clod:1.0,csz:1.0,dust:1.0,fine:1.0,len:1.0,stone:0};
  const STONE=[0.34,0.31,0.28], GRATE=!look.year||look.year>=(C&&C.kind!=="stadium"?2023:2016), TWOSTROKE=!!(look.year&&look.year<=2003), SMOKEK=look.year?(look.year<=2003?1:look.year<2006?0.5:0.2):0.4;   /* two-strokes (before about 2003) leave blue smoke */
  const WA=((((look.vk||look.venue||soil).length*2654435761)>>>0)%6283)/1000, WINDK=0.35+0.9*(((look.venue||"").length*7)%10)/10, WX=Math.cos(WA)*WINDK, WZ=Math.sin(WA)*WINDK*(stadium?0.3:1);   /* the day's wind: from the venue's name, steady (the dust drifts with it for seconds); a stadium's air hardly moves */
  /* a private generator: the effects never touch Math.random (same race = same dirt) */
  let sd=0x5EEDF00D|0; const rnd=()=>{ sd=(sd+0x6D2B79F5)|0; let t=Math.imul(sd^(sd>>>15),1|sd); t=(t+Math.imul(t^(t>>>7),61|t))^t; return ((t^(t>>>14))>>>0)/4294967296; };
  const gauss=()=>(rnd()+rnd()+rnd()+rnd()-2)*1.732;   /* about a unit normal (Irwin-Hall) */
  const logn=(med,s,a,b)=>clamp(med*Math.exp(s*gauss()),a,b);
  const FX={group:grp,lo:lo,tier:T.n,budget:1,off:OFF,time:0}; GL.__mxfx=FX; { const rn=makeRain(look,lo?"lo":"hi"); if(rn) grp.add(rn); }   /* (weather team: the rain, one draw call, r3d-weather.js) */   /* (tests: the live effects object) */
  const noop=()=>{};
  if(OFF){ FX.kickPuff=FX.quiet=noop; FX.inputs=FX.rider=FX.step=FX.crashStart=FX.crashStep=FX.setBudget=FX.dispose=FX.focus=FX.debug=noop; FX.stats=()=>({tier:T.n,off:true}); FX.hash=()=>({off:true}); FX.emit=noop; FX.part={n:0,life:new Float32Array(0)}; return FX; }

  /* ================= CLODS: an InstancedMesh of rocks ================= */
  const NC=T.clods, cPos=new Float32Array(NC*3), cVel=new Float32Array(NC*3), cLife=new Float32Array(NC), cRad=new Float32Array(NC), cSc=new Float32Array(NC*3), cAx=new Float32Array(NC*3),
    cAng=new Float32Array(NC), cSpin=new Float32Array(NC), cRest=new Uint8Array(NC), cAlive=new Uint8Array(NC), cS0=new Float32Array(NC), cL0=new Float32Array(NC), cCs=new Float32Array(NC), cSn=new Float32Array(NC),
    cX0=new Float32Array(NC), cZ0=new Float32Array(NC), cG0=new Float32Array(NC), cMax=new Float32Array(NC), cK=new Float32Array(NC), cBnc=new Uint8Array(NC), cBig=new Uint8Array(NC);
  let bigLive=0;   /* (number 9: the 6 to 8 cm clods in the air now) */
  const rockG=rockGeometry(T.rock,T.pbr);
  /* m2: moist dark dirt. The high tiers: a physically based material (rough 0.55: a wet sheen catches the floodlights), the weak tiers Lambert; no warm emissive floor (it lifted every clod to tan) */
  const rockM=T.pbr?new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:0.96-0.26*clamp(+(look.wet||0),0,1),metalness:0,envMapIntensity:0.25}):new THREE.MeshLambertMaterial({color:0xffffff,vertexColors:true,emissive:0x000000});
  rockM.onBeforeCompile=function(sh){ sh.uniforms.uRH=rhU; sh.vertexShader=sh.vertexShader.replace("#include <common>","#include <common>\nuniform float uRH;").replace("#include <begin_vertex>","#include <begin_vertex>\n#ifdef USE_INSTANCING\n  { float dz=-(modelViewMatrix*instanceMatrix*vec4(0.0,0.0,0.0,1.0)).z; float px=length(instanceMatrix[0].xyz)*uRH*0.5*projectionMatrix[1][1]/max(dz,0.3); transformed*=smoothstep(0.8,1.6,dz)*clamp(1.3/max(px,0.01),1.0,1.3); }   /* (number 9: a far lump is drawn at most 1.3 times its size, never more: the lumps keep their real 1 to 5 cm) */\n#endif");   sh.fragmentShader=sh.fragmentShader.replace("#include <aomap_fragment>","{ vec3 gu=normalize((viewMatrix*vec4(0.0,1.0,0.0,0.0)).xyz), gl=ambientLightColor;\n#if NUM_HEMI_LIGHTS > 0\n gl+=getHemisphereLightIrradiance(hemisphereLights[0],gu);\n#endif\n#if NUM_DIR_LIGHTS > 0\n#pragma unroll_loop_start\nfor(int i=0;i<NUM_DIR_LIGHTS;i++){ gl+=directionalLights[ i ].color*max(0.0,dot(gu,directionalLights[ i ].direction)); }\n#pragma unroll_loop_end\n#endif\n reflectedLight.indirectDiffuse=vec3(0.0); float sl=0.0;\n#if NUM_DIR_LIGHTS > 0\n sl=max(0.0,dot(normal,directionalLights[0].direction));\n#endif\n reflectedLight.directDiffuse=diffuseColor.rgb*RECIPROCAL_PI*gl*("+(T.pbr?"0.40+0.30":"0.58+0.42")+"*dot(normal,gu)+0.45*sl); }"); };   /* (m2: shrink inside 1.6 m of the lens, not 1.1: no clod is ever a blob on the lens) */
  /* (the PS5 look, the phone's tiers: they were smooth stones, cream where they lay in a shadow and black in the rain: their light was reckoned for a level ground without the shadows. Now the lumps are the ground's own soil,
     with its gain, in the scene's own light: a lit side, a dark side, dark in a shadow; the facets of the stone rounded by half) */
  if(T.pbr){ const small=rockM.onBeforeCompile, U=look.trk?groundU(look):stadU(look); rockM.onBeforeCompile=function(sh){ const ao=sh.fragmentShader; small.call(this,sh); sh.fragmentShader=ao; sh.uniforms.uGk=U;
      sh.vertexShader=sh.vertexShader.replace("#include <beginnormal_vertex>","#include <beginnormal_vertex>\nobjectNormal=normalize(mix(objectNormal,normalize(position*vec3(1.0,1.6,1.0)+vec3(0.0,1e-4,0.0)),0.72));");
      sh.fragmentShader=sh.fragmentShader.replace("#include <common>","#include <common>\nuniform vec2 uGk;").replace("#include <color_fragment>","#include <color_fragment>\ndiffuseColor.rgb*=uGk.x;").replace("#include <aomap_fragment>",(look.trk?ROUGH_SOIL:"")+"#include <aomap_fragment>"); crumbly(sh,look); };
    rockM.customProgramCacheKey=()=>"mx-fxlump3"+(look.trk?"-o":"-s"); }
  const rhU={value:540}, NL=T.lay||0, LAYP=T.layp||0.4, NCL=NC+NL, rocks=new THREE.InstancedMesh(rockG,rockM,NCL); rocks.frustumCulled=false; rocks.receiveShadow=true; rocks.castShadow=false; rocks.name="fx-clods"; rocks.onBeforeRender=function(r){ rhU.value=targetH(r); };
  rocks.instanceMatrix.setUsage(THREE.DynamicDrawUsage); rocks.setColorAt(0,new THREE.Color(1,1,1)); rocks.instanceColor.setUsage(THREE.DynamicDrawUsage);
  const cm=rocks.instanceMatrix.array, ccol=rocks.instanceColor.array;
  for(let k=0;k<NCL;k++){ cm[k*16+15]=1; cm[k*16+12]=0; cm[k*16+13]=-999; cm[k*16+14]=0; }
  grp.add(rocks);
  let cNext=0, cLive=0, colDirty=true;
  /* ================= THE LYING LUMPS (number 31): a lump that comes to rest stays where it fell for the rest of the race: the tail of the same mesh (one draw call for all the lumps), the oldest give way ================= */
  let lNext=0, lN=0;
  function layPut(k,x,y,z){
    const j=NC+lNext; lNext=(lNext+1)%NL; if(lN<NL&&lNext>lN) lN=lNext; if(lNext===0) lN=NL;
    const o=k*3, th=cAng[k], c=Math.cos(th), s=Math.sin(th), t=1-c, ax=cAx[o], ay=cAx[o+1], az=cAx[o+2], f=cRad[k], sx=f*cSc[o], sy=f*cSc[o+1]*0.8, sz=f*cSc[o+2], m=j*16;
    cm[m]=(c+t*ax*ax)*sx; cm[m+1]=(t*ax*ay+s*az)*sx; cm[m+2]=(t*ax*az-s*ay)*sx; cm[m+4]=(t*ax*ay-s*az)*sy; cm[m+5]=(c+t*ay*ay)*sy; cm[m+6]=(t*ay*az+s*ax)*sy; cm[m+8]=(t*ax*az+s*ay)*sz; cm[m+9]=(t*ay*az-s*ax)*sz; cm[m+10]=(c+t*az*az)*sz;
    cm[m+12]=x; cm[m+13]=y-f*0.45; cm[m+14]=z; ccol[j*3]=ccol[o]*1.08; ccol[j*3+1]=ccol[o+1]*1.08; ccol[j*3+2]=ccol[o+2]*1.08; colDirty=true;   /* (half sunk, a little drier than it flew) */   /* (a little drier than it flew: a day on the ground) */
  }
  /* ================= THE TYRE MARKS (number 30 D): where a back wheel spun, slid or locked, or a bike came down, the tyre leaves a dark, torn scuff on the ground that stays for the rest of the race (a fixed store, T.marks of them, the oldest give way); flat soft quads, one instanced draw call, 2 triangles each ================= */
  const NM=T.marks||0; let mk=null, mkG=null, mkM=null, mkT=null, mm4=null, mcol=null, mNext=0, mN=0, mkDirty=false;
  if(NM>0){
    const cv=document.createElement("canvas"); cv.width=128; cv.height=32; const cx=cv.getContext("2d"), img=cx.createImageData(128,32); let sd=40503;
    const lr=function(){ sd=(Math.imul(sd,1664525)+1013904223)>>>0; return sd/4294967296; };
    for(let y=0;y<32;y++) for(let x=0;x<128;x++){
      const u=x/127, v=(y+0.5)/16-1, av=Math.abs(v), fe=clamp(u/0.12,0,1)*clamp((1-u)/0.45,0,1), ce=clamp((1-av)/0.35,0,1), tr=0.62+0.38*Math.sin(u*70+(av>0.45?1.9:0)), nz=0.55+0.45*lr(), a=fe*fe*(3-2*fe)*ce*tr*nz, o=(y*128+x)*4;
      img.data[o]=img.data[o+1]=img.data[o+2]=255; img.data[o+3]=Math.round(255*clamp(a*1.25,0,1)); }
    cx.putImageData(img,0,0); mkT=new THREE.CanvasTexture(cv); mkT.anisotropy=2;
    mkG=new THREE.BufferGeometry(); mkG.setAttribute("position",new THREE.BufferAttribute(new Float32Array([-0.5,0,-0.5, 0.5,0,-0.5, 0.5,0,0.5, -0.5,0,0.5]),3));
    mkG.setAttribute("normal",new THREE.BufferAttribute(new Float32Array([0,1,0, 0,1,0, 0,1,0, 0,1,0]),3)); mkG.setAttribute("uv",new THREE.BufferAttribute(new Float32Array([0,0, 1,0, 1,1, 0,1]),2)); mkG.setIndex([0,2,1, 0,3,2]);
    mkM=new THREE.MeshLambertMaterial({map:mkT,transparent:true,opacity:T.mkA||0.8,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}); marksMat(mkM,look,T.pbr);   /* (weather team: no print on the water, r3d-weather.js) */
    mk=new THREE.InstancedMesh(mkG,mkM,NM); mk.frustumCulled=false; mk.count=0; mk.renderOrder=1; mk.name="fx-marks";
    mk.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mk.setColorAt(0,new THREE.Color(1,1,1)); mk.instanceColor.setUsage(THREE.DynamicDrawUsage); mm4=mk.instanceMatrix.array; mcol=mk.instanceColor.array;
    grp.add(mk);
  }
  /* one scuff: (x, y, z) its middle, yaw = its way along the ground, sp = the sine of the ground's pitch there, len, wid in metres, str 0..1 (how dark) */
  function markPut(x,y,z,yaw,sp,len,wid,str){
    const j=mNext; mNext=(mNext+1)%NM; if(j>=mN) mN=j+1;
    const c=Math.cos(yaw), s=Math.sin(yaw), p=clamp(sp,-0.5,0.5), cp=Math.sqrt(1-p*p), fx=c*cp, fy=p, fz=s*cp, qx=-s, qz=c, m=j*16, k=COL.loose<0.9?0.5:0.62;
    mm4[m]=fx*len; mm4[m+1]=fy*len; mm4[m+2]=fz*len; mm4[m+3]=0; mm4[m+4]=-qz*fy; mm4[m+5]=qz*fx-qx*fz; mm4[m+6]=qx*fy; mm4[m+7]=0; mm4[m+8]=qx*wid; mm4[m+9]=0; mm4[m+10]=qz*wid; mm4[m+11]=0; mm4[m+12]=x; mm4[m+13]=y+0.025; mm4[m+14]=z; mm4[m+15]=1;
    const d=0.55+0.45*(1-str), w=COL.wet; mcol[j*3]=w[0]*d*k*1.6; mcol[j*3+1]=w[1]*d*k*1.6; mcol[j*3+2]=w[2]*d*k*1.6; mk.count=mN; mkDirty=true;
  }
  const hwOf=C&&C.hw, shoulder=stadium?0.3:0.55, floorY=stadium?-0.16:-1e9;
  /* the dirt's height at (x, z) from a course frame: (s0, lat0) where it left, the heading's cos / sin, that point; the course's real ground(); s0 < 0 = the flat start pad at gy */
  function gAt(s0,l0,cs,sn,x0,z0,gy,x,z){
    if(s0<0||!MXC) return gy;
    const dx=x-x0, dz=z-z0, s=s0+dx*cs+dz*sn, lat=l0-dx*sn+dz*cs;
    const i=Math.round(MXC.wrap(C,s)/C.ds)%C.N, hw=hwOf[i], a=Math.abs(lat);
    let g=MXC.ground(C,s,a>hw?(lat<0?-hw:hw):lat); if(a>hw) g-=shoulder*sstep(0,2.2,a-hw);
    return g>floorY?g:floorY;
  }
  /* the dirt's height under a clod: its own course coordinates from where it left (s, lateral) */
  function groundAt(k,x,z){ return gAt(cS0[k],cL0[k],cCs[k],cSn[k],cX0[k],cZ0[k],cG0[k],x,z); }
  /* one clod: where, how fast, radius (m), life (s), linear colour, the ground reference (s0 < 0 = flat at gy); big = a 6 to 8 cm clod (at most three in the air) */
  function clod(x,y,z,vx,vy,vz,rad,life,col,gy,s0,lat0,th0,big){
    const k=cNext; cNext=(cNext+1)%NC; const o=k*3;
    if(cBig[k]&&cAlive[k]){ cBig[k]=0; bigLive--; }
    life+=NL>0?1.6:0; cPos[o]=x; cPos[o+1]=y; cPos[o+2]=z; cVel[o]=vx; cVel[o+1]=vy; cVel[o+2]=vz; cLife[k]=life; cMax[k]=life;   /* (long enough to land: it is the ground that takes it out of the air) */ cRad[k]=rad; cRest[k]=0; cBnc[k]=0;
    cK[k]=dragFor(Math.sqrt(vx*vx+vz*vz),6.5+3.5*rnd());   /* (number 9: the air takes its throw; thrown at 15 to 20 m/s it comes down 5 to 8 m back) */
    if(big){ cBig[k]=1; bigLive++; }
    const q1=0.8+0.4*rnd(), q2=0.75+0.4*rnd(), q3=0.8+0.4*rnd();   /* (number 31: round lumps, no sticks: the three sides within 1.5 to 1) */ cSc[o]=q1; cSc[o+1]=q2; cSc[o+2]=q3;
    let ax=rnd()-0.5, ay=rnd()-0.5, az=rnd()-0.5; const al=Math.sqrt(ax*ax+ay*ay+az*az)||1; cAx[o]=ax/al; cAx[o+1]=ay/al; cAx[o+2]=az/al; cAng[k]=rnd()*6.28; cSpin[k]=(rnd()<0.5?-1:1)*(4+14*rnd());
    cS0[k]=s0; cL0[k]=lat0; cCs[k]=Math.cos(th0); cSn[k]=Math.sin(th0); cX0[k]=x; cZ0[k]=z; cG0[k]=gy;
    const m=0.78+0.22*rnd(), tint=1+0.10*(rnd()-0.5); ccol[o]=col[0]*m*tint; ccol[o+1]=col[1]*m; ccol[o+2]=col[2]*m/tint; colDirty=true;
    if(!cAlive[k]){ cAlive[k]=1; cLive++; }
  }
  const SZ=clamp(PF.csz,0.9,1.1), WETK=clamp(+(look.wet||0),0,1);   /* (number 9: loam throws more lumps, not bigger ones: the sizes stay 1 to 5 cm) */
  /* (number 9, the art director: "lumps of 1 to 5 cm, nine in ten under 3 cm, at most three of 6 to 8 cm in a picture". The mesh clods are the bigger lumps of the throw: DIAMETER median 2.2 cm,
     1.2 to 5 cm (one in five over 3 cm; the many crumbs of r3d-spray.js keep the whole throw at nine in ten under 3 cm). A 6 to 8 cm clod (bigClod) is a hard launch in loose soil, three in the air at most) */
  const clodR=k=>0.5*Math.min(0.05,Math.max(0.012,0.022*Math.exp(0.35*gauss())*SZ*(k||1)));
  const bigR=()=>0.5*(0.06+0.02*rnd());
  let SOILK=1;   /* (the soil of the start straight outdoors is watered, half as light as the lap: r3d-track.js; what the wheels throw up there is that soil) */
  /* (the PS5 look, the phone's tiers) the two-strokes' smoke: beside the darker ground every wisp was a ball of white cotton. Real smoke is a thin grey-blue haze: a third as bright, a third as dense, spread wider */
  const SMC=T.pbr?[0.20,0.215,0.25]:[0.64,0.69,0.82], SMA=T.pbr?0.36:1, SMR=T.pbr?1.45:1;
  const DUST2=[COL.dust[0]*0.74,COL.dust[1]*0.62,COL.dust[2]*0.48], RAINY=T.pbr&&!!(look.rain||look.mood&&look.mood.rain), WSC=mix3(S30[1],[0.46,0.46,0.47],0.62);   /* (WSC: the spray of a wet day: water with some of the soil in it) */
  let LTN=null;   /* (the phone's tiers: the lumps' tones, dry, body and moist, of r3d-dirt-light.js: read at the first throw, the track has set its soil by then) */
  const DAMP=0.56*(1-0.2*WETK), clodC=()=>{ if(PF.stone>0&&rnd()<PF.stone) return mul(STONE,0.8+0.5*rnd()); if(T.pbr){ if(!LTN){ const t=lumpTones(look); if(t) LTN=t.map(c=>[c.r,c.g,c.b]); } if(LTN){ const r=rnd(); return mul(r<0.16?LTN[0]:mix3(LTN[2],LTN[1],rnd()),(0.95+0.25*rnd())*SOILK); } } return mul(mix3(COL.wet,COL.mid,0.35+0.65*rnd()),DAMP*SOILK); };   /* (number 31: the colour of the soil under that wheel, damp inside: about a third darker than the top of the ground) */

  /* ================= SPECKS: the crumbs of the throw, ballistic on the GPU (number 9: r3d-spray.js draws them: lumps of soil lit on their own surface, true gravity, drag, one bounce) ================= */
  const NK=Math.max(16,T.specks), kP=new Float32Array(NK*4), kV=new Float32Array(NK*4), kS=new Float32Array(NK*4), kC=new Float32Array(NK*4);
  for(let k=0;k<NK;k++){ kP[k*4+3]=-1e6; kV[k*4+3]=0; kS[k*4+2]=1; }
  const kg=new THREE.InstancedBufferGeometry();
  kg.setAttribute("position",new THREE.BufferAttribute(new Float32Array([-1,-1,0, 1,-1,0, 1,1,0, -1,1,0]),3)); kg.setIndex([0,1,2, 0,2,3]);
  const jP=new THREE.InstancedBufferAttribute(kP,4).setUsage(THREE.DynamicDrawUsage), jV=new THREE.InstancedBufferAttribute(kV,4).setUsage(THREE.DynamicDrawUsage),
    jS=new THREE.InstancedBufferAttribute(kS,4).setUsage(THREE.DynamicDrawUsage), jC=new THREE.InstancedBufferAttribute(kC,4).setUsage(THREE.DynamicDrawUsage);
  kg.setAttribute("aP",jP); kg.setAttribute("aV",jV); kg.setAttribute("aS",jS); kg.setAttribute("aK",jC); kg.instanceCount=NK;
  const km=crumbMaterial(T);
  const specks=new THREE.Mesh(kg,km); specks.frustumCulled=false; specks.renderOrder=3.5; specks.name="fx-specks";   /* after the dust (renderOrder 3) */
  const _v2=new THREE.Vector2();
  function targetH(r){ const rt=r.getRenderTarget(); return rt?rt.height:r.getDrawingBufferSize(_v2).y; }
  /* (number 30 B: three.js r160 makes every canvas WITH an alpha channel: drawn straight to the screen (the Fire TV) the canvas keeps its alpha; only a render target gets the crumb mask) */
  specks.onBeforeRender=function(r){ km.blendDstAlpha=r.getRenderTarget()?THREE.OneMinusSrcAlphaFactor:THREE.OneFactor; km.uniforms.uH.value=targetH(r); };
  grp.add(specks);
  let kNext=0, kFirst=-1, kNew=0, liveK=0, simT=0, stepDt=1/60;
  const SPK=T.spk, KMAX=Math.max(24,Math.round(NK/22*0.9));   /* at most this many specks a rider a frame (22 riders at the gate share the pool) */
  /* the ground where a crumb comes down, from the thrower's own course frame (gfSet before a batch: s0 < 0 = the flat start pad at gy) */
  const GF={s0:-1,l0:0,cs:1,sn:0,x0:0,z0:0,gy:0}, FP={x:0,z:0,t:0,vy:0};
  function gfSet(s0,l0,th,x0,z0,gy){ GF.s0=s0; GF.l0=l0; GF.cs=Math.cos(th); GF.sn=Math.sin(th); GF.x0=x0; GF.z0=z0; GF.gy=gy; }
  /* a crumb: thrown from (x, y, z) at (vx, vy, vz) m/s; d its diameter (m); reach = how far the air lets it run (m); col its linear colour; u = how long ago in this frame it left (0..1 of the frame); lie = how long it lies (s) */
  function speck(x,y,z,vx,vy,vz,d,reach,col,u,lie){
    const k=kNext; kNext=(kNext+1)%NK; const o=k*4, ago=(u||0)*stepDt;
    if(kFirst<0) kFirst=k; kNew++;
    const kd=dragFor(Math.sqrt(vx*vx+vz*vz),reach), rad=d*0.5;
    fallPoint(x,y,z,vx,vy,vz,kd,GF.gy,FP);
    const gG=gAt(GF.s0,GF.l0,GF.cs,GF.sn,GF.x0,GF.z0,GF.gy,FP.x,FP.z)+rad*0.5;   /* (the dirt where it comes down: its centre touches at half its radius above it) */
    if(Math.abs(gG-GF.gy)>0.04) fallPoint(x,y,z,vx,vy,vz,kd,gG,FP);   /* (then the time it really reaches that dirt: the shader's own) */
    kP[o]=x; kP[o+1]=y; kP[o+2]=z; kP[o+3]=simT+stepDt-ago;
    kV[o]=vx; kV[o+1]=vy; kV[o+2]=vz; kV[o+3]=FP.t+0.7*Math.abs(FP.vy)/9.81+0.08+(lie==null?0.35+0.6*rnd():lie);   /* the flight, the one dull hop (at most a third of its fall speed back up), then it lies a moment and sinks */
    kS[o]=gG; kS[o+1]=rad; kS[o+2]=kd; kS[o+3]=rnd();
    const m=0.8+0.3*rnd(); kC[o]=col[0]*m; kC[o+1]=col[1]*m; kC[o+2]=col[2]*m; kC[o+3]=WETK;
  }
  /* the colour of a crumb: the ground's own soil (its albedo, r3d-track.js GROUND_DK), moist inside: half of them the wet dark, four in ten the body, one in ten the dry crust */
  const CRC={wet:dk(S30[2],0.95),mid:dk(S30[1],0.85),dry:dk(S30[0],0.8)}, CRW={wet:mul(CRC.wet,0.5),mid:mul(CRC.mid,0.46),dry:mul(CRC.dry,0.46)};   /* (CRW: the watered soil of an outdoor start straight, half as light: SOILK) */
  const speckC=()=>{ const r=rnd(), c=SOILK<1?CRW:CRC; return r<0.5?c.wet:r<0.9?c.mid:c.dry; };
  const gC=()=>SOILK<1?CRW.mid:CRC.mid;   /* (the grit: the soil's middle tone) */
  /* one piece of the throw: a fine crumb (fineK of them: 3 to 9 mm, the air stops it in 2 to 4 m) or a lump (1 to 5 cm, nine in ten under 3 cm: it runs 3.5 to 6.5 m) */
  function crumb(x,y,z,vx,vy,vz,u,fineK,col,lie){
    if(rnd()<(fineK==null?0.45:fineK)) speck(x,y,z,vx,vy,vz,fineDiam(rnd),2+2*rnd(),col||speckC(),u,lie);
    else { const d=lumpDiam(rnd,gauss,SZ); speck(x,y,z,vx,vy,vz,d,3.5+1.5*rnd()+40*(d-0.01),col||speckC(),u,lie); }
  }
  /* THE THROW OFF THE REAR TYRE (number 9): the knobs dig in and throw the soil off the back of the tyre at the speed the tyre slips over the ground
     (slip, m/s: 8 to 20 when he opens the gas, a few at a steady speed), most of it low (7 to 41 degrees up, half of it under 18), in a fan of W radians
     (20 to 40 degrees) straight back, turned by `turn` radians to the outside in a turn. TV = the velocity in the world (m/s) */
  const TV={x:0,y:0,z:0};
  function tyreV(cth,sth,slip,W,turn){
    const el=0.12+0.6*Math.pow(rnd(),1.6), S=Math.min(20,slip*(0.8+0.3*rnd())), hb=S*Math.cos(el), az=turn+(rnd()+rnd()-1)*W*0.5, ca=Math.cos(az), sa=Math.sin(az);
    TV.x=hb*(-cth*ca-sth*sa); TV.z=hb*(-sth*ca+cth*sa); TV.y=S*Math.sin(el); return TV;
  }
  const RO=createRoost({T,C,look,stadium,grp,rnd,gauss,gAt,now:()=>simT,sdt:()=>stepDt,CRC,CRW,WETK,soil}); FX.roost=RO;

  /* ================= SPRITES: dust puffs and haze, one instanced draw call ================= */
  /* the haze's day (the owner: a dry summer afternoon has a low golden veil over the pack, a wet evening none): outdoors by the day's mood, none on wet ground; the weak tiers get a small pool only on such a day */
  const MOODN=look.mood&&look.mood.name||"", HZK=stadium?1:(look.wet>0.05||look.rain)?0:MOODN==="gold"?1:MOODN==="hazy"?0.8:MOODN==="noon"?0.6:MOODN==="cu"?0.5:0.4;
  const SUNC=!stadium&&look.mood&&look.mood.sunC?new THREE.Color(look.mood.sunC):null, SUNM=SUNC?Math.max(SUNC.r,SUNC.g,SUNC.b,1e-3):1, HCOL=SUNC?[SUNC.r,SUNC.g,SUNC.b].map((c,i)=>COL.dust[i]*1.2*(0.55+0.45*c/SUNM)):COL.dust;   /* (outdoors the haze is the dust in the day's sun: golden on a gold afternoon, pale at noon) */
  const NPF=T.puffs, NHZ=T.haze, NR=T.grit||0, NS=NPF+NHZ+NR, H0=NPF, R0=NPF+NHZ;   /* (number 9: R0.. = the fine grit of the roost, drawn with the dust in the same call) */
  let PCe=T.puffsRace||NPF;   /* brief 91 round 2: the dust the emitters may keep alive: the whole pool (110 on the Fire TV tier) for the revs and the first seconds of the start only, then the tier's race pool (40: the cost the stick has always paid) */
  const sPos=new Float32Array(NS*3), sVel=new Float32Array(NS*3), sLife=new Float32Array(NS), sMax=new Float32Array(NS), sSize=new Float32Array(NS), sGrow=new Float32Array(NS), sA0=new Float32Array(NS),
    sDrag=new Float32Array(NS), sBuoy=new Float32Array(NS), sR0=new Float32Array(NS);
  const aA=new Float32Array(NS*4), aB=new Float32Array(NS*4), aC=new Float32Array(NS*4), aD=new Float32Array(NS*4);
  const sg=new THREE.InstancedBufferGeometry();
  sg.setAttribute("position",new THREE.BufferAttribute(new Float32Array([-1,-1,0, 1,-1,0, 1,1,0, -1,1,0]),3)); sg.setIndex([0,1,2, 0,2,3]);
  const iA=new THREE.InstancedBufferAttribute(aA,4).setUsage(THREE.DynamicDrawUsage), iB=new THREE.InstancedBufferAttribute(aB,4).setUsage(THREE.DynamicDrawUsage),
    iC=new THREE.InstancedBufferAttribute(aC,4).setUsage(THREE.DynamicDrawUsage), iD=new THREE.InstancedBufferAttribute(aD,4).setUsage(THREE.DynamicDrawUsage);
  sg.setAttribute("aA",iA); sg.setAttribute("aB",iB); sg.setAttribute("aC",iC); sg.setAttribute("aD",iD); sg.instanceCount=NS;
  const atlasTex=atlasTexture(T.atlas);
  const sm=new THREE.ShaderMaterial({uniforms:THREE.UniformsUtils.merge([THREE.UniformsLib.lights,THREE.UniformsLib.fog,{uAtlas:{value:atlasTex},uH:{value:720},uGain:{value:T.gain||1},uVeil:{value:1},uCapR:{value:0.26},uBank:{value:stadium?(T.bank||0):0},uSun:{value:new THREE.Vector4(0,1,0,0)},uMinS:{value:T.minS||0}}]),
    vertexShader:SPR_VS,fragmentShader:SPR_FS,lights:true,fog:true,transparent:true,depthWrite:false,depthTest:true});
  { const d=look.sunDir||[0,1,0], l=Math.hypot(d[0],d[1],d[2])||1; sm.uniforms.uSun.value.set(d[0]/l,d[1]/l,d[2]/l,stadium?0:0.9*HZK); }
  const sprites=new THREE.Mesh(sg,sm); sprites.frustumCulled=false; sprites.renderOrder=3; sprites.name="fx-sprites";
  /* THE VEIL RULE, worked out while the frame is drawn (the drawing camera; the simulation never reads it): the dust layer's opacity-weighted share of the frame,
     with the shader's own fades, is held under T.veil (a hairpin with the lens inside the pack used to be a wall of dust with ghosted riders) */
  const VEIL=T.veil, veil={cov:0,gain:1};
  sprites.onBeforeRender=function(r,sc,cam){
    sm.uniforms.uH.value=targetH(r);
    const e=cam.matrixWorldInverse.elements, P11=cam.projectionMatrix.elements[5], asp=cam.aspect||1.78, capR=sm.uniforms.uCapR.value; let cov=0;
    for(let k=0;k<NS;k++){ const o4=k*4, a=aB[o4+3]; if(a<=0.002) continue;
      const x=aA[o4], y=aA[o4+1], z=aA[o4+2], s=aA[o4+3], d=-(e[2]*x+e[6]*y+e[10]*z+e[14]); if(d<0.7) continue;
      const ry=s*P11/d, cy=(e[1]*x+e[5]*y+e[9]*z+e[13])*P11/d, cx=(e[0]*x+e[4]*y+e[8]*z+e[12])*P11/(d*asp);
      if(cx-ry/asp>1||cx+ry/asp<-1||cy-ry>1||cy+ry<-1) continue;
      const near=sstep(0.7,2.2,d), cap=ry>capR?Math.pow(capR/ry,1.5)+(1-Math.pow(capR/ry,1.5))*sstep(3.0,6.0,d):1, hi=1-0.6*sstep(0.7,3.0,y-aD[o4+1]);
      cov+=Math.min(1,0.785*ry*ry/asp)*a*near*cap*hi*0.5;   /* the share of the frame (pi r^2 / 4 in clip units) x opacity x the atlas' mean coverage */
    }
    veil.cov=cov; veil.gain=cov>VEIL?VEIL/cov:1; sm.uniforms.uVeil.value=veil.gain;
  };
  grp.add(sprites);
  let nextPf=0, nextHz=H0, colDirtyS=true;
  let liveP=0, liveH=0, liveR=0, nextRs=R0;
  function sprite(k,x,y,z,vx,vy,vz,size,grow,life,alpha,col,kind,rot,drag,buoy,gy){
    colDirtyS=true; const o=k*3, o4=k*4; sR0[k]=size; sPos[o]=x; sPos[o+1]=y; sPos[o+2]=z; sVel[o]=vx; sVel[o+1]=vy; sVel[o+2]=vz; sSize[k]=size; sGrow[k]=grow; sLife[k]=life; sMax[k]=life; sA0[k]=alpha; sDrag[k]=drag; sBuoy[k]=buoy;
    aC[o4]=col[0]; aC[o4+1]=col[1]; aC[o4+2]=col[2]; aC[o4+3]=kind; aD[o4]=rot; aD[o4+1]=gy;
    aA[o4]=x; aA[o4+1]=y; aA[o4+2]=z; aA[o4+3]=size; aB[o4]=vx; aB[o4+1]=vy; aB[o4+2]=vz; aB[o4+3]=0;
  }
  /* a puff of dust: radius r0 growing, a life, a peak alpha, a variant of the atlas; gy = the ground under it (the shader thins it with height) */
  function puff(x,y,z,vx,vy,vz,r0,grow,life,alpha,col,buoy,drag,gy){
    if(NPF<1) return; const k=nextPf; nextPf=(nextPf+1)%PCe; const m=0.88+0.24*rnd();
    if(gy!=null&&y>gy+0.45) y=gy+0.45; if(vy>0.7) vy=0.7;
    sprite(k,x,y,z,vx,vy,vz,r0*(T.dsz||1),grow,life,Math.min(T.dustCap||0.17,alpha*(T.dustA||1)*TUNE.dust),[col[0]*m,col[1]*m,col[2]*m],1+((rnd()*4)|0),rnd()*6.283,drag==null?1.5:drag,buoy==null?0.2:buoy,gy==null?y-0.3:gy);
  }
  /* (number 9) THE FINE GRIT of a throw: a speckled spray of soil grains too small to draw one by one (they give the roost its body). One sprite of the lumpy atlas, grainy (kind 5..8),
     thrown with the lumps; the air stops it within 2 to 4 m (drag k = its speed over its reach), it falls under its own weight (gravity 9.81 against that drag: about 2 m/s) and is gone within
     a second, faded where it reaches the dirt. It never hangs: only the dust does */
  function grit(x,y,z,vx,vy,vz,r0,grow,life,alpha,col,gy){
    if(NR<1) return; const k=nextRs; nextRs=R0+((nextRs-R0+1)%NR); const m=0.85+0.3*rnd(), vh=Math.sqrt(vx*vx+vz*vz);
    const d=0.42*m;   /* (a spray of grains: the lamps light their tops, the camera sees as much of their shaded sides and of the grains in their shadow: under half the ground's brightness) */
    sprite(k,x,y,z,vx,vy,vz,r0,grow,life,alpha,[col[0]*d,col[1]*d,col[2]*d],5+((rnd()*4)|0),rnd()*6.283,Math.max(2.5,vh/(2.4+1.2*rnd())),-9.81,gy);
  }
  function haze(x,y,z,vx,vy,vz,r0,grow,life,alpha,col,gy){
    if(NHZ<1) return; const k=nextHz; nextHz=H0+((nextHz-H0+1)%NHZ);
    sprite(k,x,y,z,vx,vy,vz,r0,grow,life,alpha,[col[0],col[1],col[2]],1+((rnd()*4)|0),rnd()*6.283,0.6,0.1,gy==null?y-0.8:gy); aD[k*4+2]=stadium?0:1;
  }

  /* ================= MOTES: dust floating round the camera (all on the GPU; high tier) ================= */
  let motes=null, mm=null;
  if(T.motes>0){
    const mg=new THREE.BufferGeometry(), mp=new Float32Array(T.motes*3); for(let i=0;i<mp.length;i++) mp[i]=rnd();
    mg.setAttribute("position",new THREE.BufferAttribute(mp,3));
    mm=new THREE.ShaderMaterial({uniforms:{uCam:{value:new THREE.Vector3()},uT:{value:0},uBox:{value:new THREE.Vector3(22,9,22)},uH:{value:720},uSize:{value:0.012},uCol:{value:new THREE.Vector3(1.0,0.74,0.44)}},
      vertexShader:MOTE_VS,fragmentShader:MOTE_FS,transparent:true,depthWrite:false,depthTest:true,blending:THREE.AdditiveBlending});
    motes=new THREE.Points(mg,mm); motes.frustumCulled=false; motes.renderOrder=4; motes.name="fx-motes";
    motes.onBeforeRender=function(r,sc,cam){ mm.uniforms.uCam.value.copy(cam.position); mm.uniforms.uH.value=targetH(r); };
    grp.add(motes);
  }

  /* (number 9: no mud flecks on the lens any more: the picture stays clear. `burst` and `rec` stay: the mud on the riders reads them) */
  const burst=[];   /* recent bursts near the ground: x, y, z, strength (decays), set by landings and crashes */
  const rec=[];     /* the riders' emission memory (what the mud reads) */

  /* ================= the per-rider memory and the emission regulator ================= */
  function recOf(i){ let e=rec[i]; if(!e){ e={bk:0.78+0.44*(((i*2654435761)>>>0)%1000)/1000,f:-9,wA:0,air:false,x:0,y:0,z:0,spray:0,acc:0,power:0,berm:0,launch:0,ls:0,cA:0,kA:0,dA:0,hA:0,fA:0,mudS:0}; rec[i]=e; } return e; }
  let bdK=1;   /* the budget alone: the cards of spray are few, the full crumb pool does not hold them back */
  const PS={c:1,k:1,p:1,h:1,r:1};   /* how much of the wanted emission the pools take now (from last frame's fill) */
  const RATE=T.rate, LENSK=0.0226;   /* (brief 82: the lens dirt's growth per second per unit of roost behind him: calibrated in fix27/lab27.js, 1-3 tear-offs a 100 s race for a pack rider) */
  let FRAME=1, slowT=0, fastT=0;   /* FRAME counts the steps: a rider's memory is current if FX.rider ran for it this frame or the last */

  /* ---------------- the inputs the zone in race3d.js rider() asks for, above poseRider ---------------- */
  FX.inputs=function(st,dt){
    const e=recOf(st.i), v=st.v||0;
    if(dt>0) e.acc+=(st.acc-e.acc)*Math.min(1,dt*7);
    /* wheelspin is a low-speed thing: hard acceleration in a low gear (out of a turn, up a face, off the gate) digs the tyre in, at speed it hooks up */
    const pad=st.onStart&&st.D<18&&v>1.2, launch=pad?1-st.D/18:0, lowSpeed=1.05-0.85*clamp(v/16,0,1);
    const power=clamp(clamp(Math.max(e.acc,0)/3.2,0,1.4)*lowSpeed+launch*0.9,0,1.4);
    /* a berm or a rut: the back end slides out and the tyre throws dirt to the outside, harder under power (a rider holding speed through a turn is on the gas) */
    const corner=clamp(Math.abs(st.lean)*1.7,0,1)*clamp(v/4,0,1), berm=corner*(0.7+0.3*clamp(power*1.2,0,1));
    e.power=Math.max(power,TUNE.force||0); e.berm=berm; e.launch=launch;   /* (tests: __fxk.force=1 holds the throttle open) */
    e.ls=(st.onStart&&st.D<18)?clamp(1-st.D/18,0,1):0;   /* (polish: how much the pad is under him, from the drop on: `launch` needs v > 1.2, so the first half second of the start threw full dust and spray from all 22 riders: the wall of dust in front of the gate) */
    st.throttle=clamp(power+berm*0.5,0,1);
    st.slip=clamp(power*0.7+berm*0.45+(st.sand||0)*0.3+launch*0.25,0,1);
    st.roost=st.slip*8;
  };

  /* ---------------- take-off: the rear wheel digs into the lip and throws a handful of dirt and a puff back ---------------- */
  function takeoff(st,cth,sth,rx,rz){
    const v=st.v, g=st.tR+0.05, px=st.x-cth*0.8, pz=st.z-sth*0.8, s0=st.onStart?-1:st.s-0.8, n=Math.round((6+v*0.5)*RATE), m=Math.round((40+v*4)*RATE*SPK);
    /* (number 9: the last push off the lip: the tyre spins up as it leaves the face and throws the soil back at 5 to 12 m/s, a little up off the lip) */
    for(let k=0;k<n;k++){ const V=tyreV(cth,sth,5+7*rnd(),0.55,0); clod(px+rx*(rnd()-0.5)*0.15,g+0.05,pz+rz*(rnd()-0.5)*0.15,V.x,V.y+0.8,V.z,clodR(1),0.9+0.8*rnd(),clodC(),g,s0,st.lat,st.th); }
    gfSet(s0,st.lat,st.th,px,pz,g-0.05);
    for(let k=0;k<m;k++){ const V=tyreV(cth,sth,4+8*rnd(),0.65,0); crumb(px+rx*(rnd()-0.5)*0.15,g+0.06,pz+rz*(rnd()-0.5)*0.15,V.x,V.y+0.8,V.z,rnd()); }
    for(let k=0;k<2;k++){ const V=tyreV(cth,sth,4+6*rnd(),0.6,0); grit(px,g+0.12,pz,V.x*0.8,V.y*0.8+0.6,V.z*0.8,0.12+0.06*rnd(),0.8+0.4*rnd(),0.45+0.25*rnd(),0.2+0.1*rnd(),gC(),g); }
    RO.lip(st,cth,sth);   /* (a handful back off the lip: r3d-roost.js) */
    for(let k=0,q=Math.max(1,Math.round(2*Math.min(1,0.4+RATE)));k<q;k++){ const side=(rnd()<0.5?-1:1)*(0.3+1.0*rnd()); puff(px,g+0.3,pz,cth*v*0.1-cth*0.6+rx*side,0.5+0.7*rnd(),sth*v*0.1-sth*0.6+rz*side,0.4+0.25*rnd(),0.9+0.4*rnd(),1.3+0.6*rnd(),(0.22+0.1*rnd())*WETAIR,COL.dust,0.22,1.3,g); }
  }
  /* ---------------- landing: dust and a ring of clods and crumbs, bigger for a harder landing (st.impact, m/s) ---------------- */
  function landing(st,cth,sth,rx,rz){
    const im=st.impact, big=clamp((im-1)/7,0,1), dc=COL.dust;
    const nC=Math.round((7+im*3.5)*RATE), nS=Math.round((60+im*30)*RATE*SPK), nP=Math.max(2,Math.round((4+im*0.9)*Math.min(1,0.4+RATE)));
    for(let w=0;w<2;w++){                      /* the rear wheel lands under the bike, the front a wheelbase ahead */
      const off=w?0.72:-0.72, px=st.x+cth*off, pz=st.z+sth*off, gy=(w?st.tF:st.tR)+0.03, wt=w?0.45:0.55, s0=st.onStart?-1:st.s+off;
      for(let k=0,n=Math.round(nC*wt);k<n;k++){ const a=rnd()*6.283, sp=(0.9+2.6*rnd()+0.28*im)*(0.5+0.5*rnd()), up=1.4+0.4*im*rnd()+2.4*rnd();
        clod(px,gy+0.02,pz,Math.cos(a)*sp+cth*st.v*0.35,up,Math.sin(a)*sp+sth*st.v*0.35,clodR(1),1.0+0.9*rnd(),clodC(),gy,s0,st.lat,st.th); }
      gfSet(s0,st.lat,st.th,px,pz,gy-0.03);
      for(let k=0,n=Math.round(nS*wt);k<n;k++){ const a=rnd()*6.283, sp=(1.4+4.2*rnd()+0.4*im)*(0.5+0.5*rnd()); crumb(px,gy+0.04,pz,Math.cos(a)*sp+cth*st.v*0.4,1.2+3.2*rnd()+0.3*im,Math.sin(a)*sp+sth*st.v*0.4,rnd()*0.5); }
      /* (number 9) THE RING: the tyre squashes the soil and pushes it out all the way round, low and flat, a hand high, 1 to 3 m out: a ring of crumbs (no painted card any more) */
      for(let k=0,n=Math.round((30+9*im)*RATE*SPK*wt*2);k<n;k++){ const a=(k+rnd())/n*6.283, sp=(2.0+0.45*im)*(0.6+0.8*rnd()); crumb(px+Math.cos(a)*0.16,gy+0.03,pz+Math.sin(a)*0.16,Math.cos(a)*sp+cth*st.v*0.25,0.4+1.1*rnd()+0.1*im,Math.sin(a)*sp+sth*st.v*0.25,rnd()*0.5,0.65); }
      for(let k=0,n=Math.round((3+0.5*im)*wt*2*Math.min(1,0.5+RATE));k<n;k++){ const a=(k+rnd())/n*6.283, sp=(1.8+0.35*im)*(0.7+0.6*rnd()); grit(px+Math.cos(a)*0.2,gy+0.08,pz+Math.sin(a)*0.2,Math.cos(a)*sp+cth*st.v*0.3,0.5+0.8*rnd(),Math.sin(a)*sp+sth*st.v*0.3,0.12+0.06*rnd(),0.7+0.4*rnd(),0.4+0.25*rnd(),(0.18+0.12*rnd())*(0.6+0.4*big),gC(),gy); }
      for(let k=0,n=Math.max(1,Math.round(nP*wt));k<n;k++){ const a=(k/n+rnd()*0.4)*6.283, sp=0.9+1.9*rnd()+0.25*im;
        puff(px+Math.cos(a)*0.2,gy+0.14,pz+Math.sin(a)*0.2,Math.cos(a)*sp+cth*st.v*0.45,0.2+0.4*rnd(),Math.sin(a)*sp+sth*st.v*0.45,(0.28+0.14*rnd()+0.03*im)*1.7,(0.7+0.35*rnd())*1.3,1.1+0.7*rnd()+0.12*im,(0.22+0.26*big+0.1*rnd())*(0.4+0.6*WETAIR),dc,0.15,1.7,gy); }   /* (polish, director note N4: 1.7x / 1.3x: the landing dust reads in mid and wide shots) */
    }
    if(mk){ const sp=(st.tF-st.tR)/1.44; for(let w=0;w<2;w++){ const off=w?0.72:-0.72, gy=(w?st.tF:st.tR); markPut(st.x+cth*off,gy,st.z+sth*off,st.th,sp,0.8+0.1*im,0.3+0.03*im,0.5+0.5*big); if(im>4){ for(let q=0;q<2;q++) markPut(st.x+cth*off,gy,st.z+sth*off,st.th+(q?1.2:-1.2)+0.4*(rnd()-0.5),sp*0.5,0.5+0.07*im,0.2,0.4+0.5*big); } } }   /* (the tyres' prints where he came down) */
    if(burst.length>5) burst.shift(); burst.push([st.x,st.y,st.z,0.35+0.5*big]);
    RO.land(st,cth,sth);   /* (the ring of lumps low to both sides: r3d-roost.js) */
  }

  /* how much the camera cares about a rider (weaker tiers only: the pools are small, so the dirt goes where the viewer looks): 1 near, less far, little behind */
  const cpos={x:0,z:0,fx:0,fz:1};
  function camNote(){ if(!CAM) return; const e=CAM.matrixWorld.elements; cpos.x=CAM.position.x; cpos.z=CAM.position.z; const fx=-e[8], fz=-e[10], l=Math.hypot(fx,fz)||1; cpos.fx=fx/l; cpos.fz=fz/l; }
  const focus=[{x:0,z:0,on:false},{x:0,z:0,on:false}];
  FX.focus=function(a,b){ const f=[a,b]; for(let i=0;i<2;i++){ const p=f[i], o=focus[i]; if(p){ o.x=p.x; o.z=p.z; o.on=true; } else o.on=false; } };   /* the leader and the person (race state only): the high tiers send the dirt where the viewer mostly looks without ever reading the camera */
  function care(x,z){
    if(!CAM){ let fd=1e9; for(let i=0;i<2;i++){ const o=focus[i]; if(!o.on) continue; const fx=x-o.x, fz=z-o.z, d=Math.sqrt(fx*fx+fz*fz); if(d<fd) fd=d; } if(fd>=1e9) return 1; return fd<22?1:fd<55?1-0.55*(fd-22)/33:0.45-0.3*Math.min(1,(fd-55)/60); }
    const dx=x-cpos.x, dz=z-cpos.z, d=Math.sqrt(dx*dx+dz*dz), f=(dx*cpos.fx+dz*cpos.fz)/(d+1e-3);
    let w=d<18?1:d<45?1-0.62*(d-18)/27:Math.max(0.1,0.38-0.28*(d-45)/50); if(f<0.1&&d>5) w*=0.25;
    if(WIDE) for(let i=0;i<2;i++){ const o=focus[i]; if(o.on&&w<0.6&&Math.hypot(x-o.x,z-o.z)<30) w=0.6; }   /* (the PS5 look: 40 riders shared one pool of dust and the bike in the picture threw a tenth of its own. Now the dirt goes where the lens looks, and to the leader and the person, ready for the next cut) */
    return WIDE&&w<0.12?0.12:w;
  }

  /* ---------------- the rider, every frame: the roost off the rear wheel, the flick off the front, the dust trail, the haze, the mud ---------------- */
  FX.rider=function(st,dt){
    const e=recOf(st.i); e.f=FRAME; e.x=st.x; e.y=st.y; e.z=st.z;
    if(!(dt>0)) return;
    stepDt=Math.min(dt,0.12);
    const cth=Math.cos(st.th), sth=Math.sin(st.th), rx=-sth, rz=cth, v=st.v||0;
    if(st.landed&&st.impact>1.0) landing(st,cth,sth,rx,rz);
    if(st.air&&!e.air&&v>5) takeoff(st,cth,sth,rx,rz); e.air=st.air;
    /* mud: riding in the roost of a rider ahead in the same line dirties him (st.mud 0..1, slowly clears); the lens reads the sprays */
    let ex=0, ex2=0;
    { for(let j=0;j<rec.length;j++){ const o=rec[j]; if(!o||o===e||o.f<FRAME-1||o.spray<0.05) continue; const dx=o.x-st.x, dz=o.z-st.z, al=dx*cth+dz*sth, ac=Math.abs(-dx*sth+dz*cth); if(al>1.2&&al<9&&ac<1.7) ex+=o.spray*(1-al/9)*(1-ac/1.7); if(al>0.8&&al<15&&ac<2.2) ex2+=o.spray*(1-al/15)*(1-ac/2.2); }
      st.mud=clamp((st.mud||0)*(1-dt*0.012)+ex*dt*0.1,0,1);
      /* brief 82 THE GOGGLE LENS (view only: nothing here reaches the model): the film of dirt on the lens, per rider 0..1. It grows with the dirt actually thrown at him: a rider within 15 m behind another
         one (ex2: the same roost the mud above reads, over a longer and wider window) at speed collects it fast, the pack's roost faster, a rider alone in clean air almost none (a tenth of a percent
         a second); the speed (a face at 16 m/s), the track's wetness (st.mud: the dirt already on the bike says how wet the ground is) and his own seeded spread (his index, never Math.random)
         scale it. A fall adds half of it (race3d.js beginCrash). A tear-off (r3d-rider-pose.js) sets it back to 0. */
      { const spd=clamp(v/16,0,1.2), wet=1+2*(st.mud||0), sp=0.8+0.4*(((st.i*2654435761)>>>0)%1000)/1000;
        const sn=st.toSee>0?1:0; st.lens=clamp((st.lens||0)+(0.0009+LENSK*ex2*(1+3*sn)+0.05*sn)*spd*wet*sp*dt,0,1); } }   /* (E5: a man the picture is on, helmet a twelfth of its height or more, collects the dirt four times as fast in a roost and a little even in clean air: his lens is dirty enough to be torn off before the cut is over; view only) */
    if(st.dig>0) e.power=st.dig;   /* (number 31: the winner stands and lets the back wheel spin: r3d-joy.js) */
    if(st.air||st.gate||v<0.3&&!(st.dig>0)){ e.spray*=Math.exp(-dt*2.5); return; }
    const pw=e.power, bm=e.berm, ef=Math.max(pw,bm*0.9), cruise=clamp(v/18,0,1), sand=st.sand||0, brake=clamp((-e.acc-1.6)/4,0,1), loose=COL.loose;
    const imp=(st.me?1.5:1)*(st.red?1.15:1)*RATE*care(st.x,st.z);
    e.spray+=(clamp(pw*0.9+bm*0.9+sand*cruise*0.5,0,1)-e.spray)*Math.min(1,dt*4);
    SOILK=st.onStart&&!stadium?0.42:1; const cD=SOILK<1?DUST2:COL.dust, off=GRATE&&st.onStart?clamp((st.D-1.9)/0.6,0,1):1;   /* (the audit of the start: on the metal grate the wheel throws nothing; when it bites the soil two metres on it throws lumps by the handful: the field left the gate like trams) */
    const gR=st.tR+0.03, gF=st.tF+0.03, s0R=st.onStart?-1:st.s-0.8, s0F=st.onStart?-1:st.s+0.8, sgn=st.k>0?1:-1, lift=0.55+0.45*Math.min(1,ef+0.3);
    /* THE ROOST (number 9): single lumps and crumbs off the back of the rear tyre at the speed it slips over the ground (tyreV: 8 to 20 m/s when he opens the gas, 2.5 to 5 at a steady speed),
       in a fan of 20 to 40 degrees (wider the harder he twists it), straight back, to the outside in a turn (the back end slides). The air takes their throw (fine crumbs stop within 2 to 4 m, lumps 3 to 6,
       clods come down 5 to 8 m back), gravity is the true one, they bounce once and lie. On a straight at speed 10 to 20 lumps are alive, out of a turn, off the gate or out of a rut 60 to 100. */
    const gas=clamp(e.acc/2.6,0,1)*(1.05-0.45*cruise)+(e.acc>-0.4?0.16*cruise:0), pulse=clamp(0.5+0.62*Math.sin(st.i*2.399+simT*(5.5+1.7*((st.i*7)%5)))*Math.sin(simT*(1.9+0.37*((st.i*3)%7))+st.i),0,1), dv=clamp(Math.max(gas,pw,bm*0.75,0.3*cruise*cruise*pulse*Math.min(1,PF.fine))*1.1+0.25*sand*cruise-0.06,0,1);   /* (the floor: a bike on the throttle at speed always flicks a thin tail, in bursts as the tyre hooks and slips: never steady, never the same for two riders) */
    const slip=Math.min(20,2.5+16*dv)*PF.len, fanW=0.35+0.35*dv, turn=-sgn*bm*0.5;   /* (the slip speed, the fan's width, its turn to the outside) */
    RO.fan(st,dt,cth,sth,gR,s0R,pw,bm,sand,cruise,off,imp/RATE,e.ls,SOILK);   /* (the body of the fan you can see, the start's wall, the water: r3d-roost.js) */
    e.cA+=PF.clod*TUNE.clod*TUNE.lump*((3+6*cruise*(0.3+0.7*pulse))*(1-0.5*brake)+64*Math.pow(dv,1.2)+30*bm+20*sand*cruise)*(1+1.2*e.ls)*off*dt*PS.c*imp/RATE; let n=e.cA|0; e.cA-=n; if(n>12) n=12;   /* (the lumps are not scaled by the tier's rate: the picture is made of them; the pool and the regulator hold the number) */
    while(n-->0){
      const u=rnd(), V=tyreV(cth,sth,slip,fanW,turn), bx=st.x-cth*(0.76+v*dt*u)+rx*(rnd()-0.5)*0.08, bz=st.z-sth*(0.76+v*dt*u)+rz*(rnd()-0.5)*0.08;
      const big=dv>0.7&&bigLive<3&&rnd()<0.012*PF.clod;   /* (a hard launch tears out a clod of 6 to 8 cm now and then: never more than three in the air) */
      clod(bx,gR+0.05+0.12*rnd(),bz,V.x,V.y,V.z,big?bigR():clodR(1),1.0+0.8*rnd(),clodC(),gR,s0R,st.lat,st.th,big);
    }
    /* a whoop's top: the rear wheel lifts off the crest and a small puff of soil comes off it (the slope of the ground under the wheel turns over at speed) */
    { const sl=e.tp!=null?(st.tR-e.tp)/dt:0; e.tp=st.tR; if(e.sl1>0.9&&sl<0.2&&v>7&&!brake&&!e.ls){ const k0=e.sl1; gfSet(s0R,st.lat,st.th,st.x-cth*0.8,st.z-sth*0.8,gR-0.03); for(let q=0,m=Math.round(8*PF.fine*SPK);q<m;q++){ const up=0.8+1.8*rnd(); crumb(st.x-cth*0.8+rx*(rnd()-0.5)*0.2,gR+0.05,st.z-sth*0.8+rz*(rnd()-0.5)*0.2,-cth*(0.5+2*rnd())+rx*(rnd()-0.5)*1.4,up,-sth*(0.5+2*rnd())+rz*(rnd()-0.5)*1.4,rnd(),0.6); }
        puff(st.x-cth*0.9,gR+0.15,st.z-sth*0.9,cth*v*0.1-cth*0.4,0.35+0.4*rnd(),sth*v*0.1-sth*0.4,0.26+0.14*rnd(),1.0,1.0+0.5*rnd(),0.10*clamp(k0/2,0.5,1.4)*PF.dust*WETAIR,COL.dust,0.2,1.4,gR); }
      e.sl1=e.sl1==null?sl:e.sl1+(sl-e.sl1)*Math.min(1,dt*9); }
    /* THE TYRE MARKS: the back wheel digging under power, sliding out of a berm, or locked on the brakes tears a scuff into the ground every couple of metres */
    if(mk){ const mi=Math.max(clamp((pw-0.45)/0.45,0,1),bm>0.55&&v>6?clamp((bm-0.5)/0.4,0,1)*0.85:0,brake>0.55&&v>8?clamp((brake-0.45)*1.4,0,1):0)*(1-0.6*e.ls);
      if(mi>0.1){ e.mkD=(e.mkD||0)+v*dt; const gap=2.0+1.6*rnd(); if(e.mkD>gap){ e.mkD=0; if(rnd()<0.35+0.65*care(st.x,st.z)){ const slide=-sgn*bm*0.3*(0.6+0.8*rnd()), L=(1.3+1.3*mi)*(0.8+0.5*rnd()), W=0.2+0.14*mi+0.05*rnd();
        markPut(st.x-cth*0.72,st.tR,st.z-sth*0.72,st.th+slide,(st.tF-st.tR)/1.44,L,W,0.35+0.65*mi); } } } }
    /* the two-stroke's blue smoke: a thin wisp out of the pipe at every blip of the throttle (bikes before about 2003) */
    if(TWOSTROKE){ e.smA=(e.smA||0)+(1.5+8*Math.max(pw,bm*0.5)+3*(1-cruise))*dt*PS.p*RATE*SMOKEK; n=e.smA|0; e.smA-=n; if(n>2) n=2;
      while(n-->0) puff(st.x-cth*(0.95+v*dt*rnd())+rx*0.22,gR+0.5+0.15*rnd(),st.z-sth*(0.95+v*dt*rnd())+rz*0.22,cth*v*0.06-cth*0.5+rx*(rnd()-0.5)*0.4,0.2+0.3*rnd(),sth*v*0.06-sth*0.5+rz*(rnd()-0.5)*0.4,(0.10+0.05*rnd())*SMR,(1.4+0.6*rnd())*SMR,1.1+0.7*rnd(),(0.17+0.09*rnd()+0.1*pw)*SMA,SMC,0.22,1.7,gR+0.3); }
    /* THE ROOST HITS HIM: a rider in the line of the one ahead takes it on his front plate, his goggles and his chest: crumbs come off him, a little dust */
    if(ex>0.05&&v>4&&!(st.gate)){ e.htA=(e.htA||0)+(10+60*Math.min(1,ex*1.2))*dt*PS.k*RATE; n=e.htA|0; e.htA-=n; if(n>3) n=3;
      if(n>0) gfSet(st.onStart?-1:st.s,st.lat,st.th,st.x,st.z,gR-0.03);
      while(n-->0){ const hy=gR+0.55+0.55*rnd(), sp=1+2.2*rnd(); crumb(st.x+cth*(0.45+0.4*rnd())+rx*(rnd()-0.5)*0.4,hy,st.z+sth*(0.45+0.4*rnd())+rz*(rnd()-0.5)*0.4,cth*v*0.4-cth*sp*0.3+rx*(rnd()-0.5)*sp,0.4+1.6*rnd(),sth*v*0.4-sth*sp*0.3+rz*(rnd()-0.5)*sp,rnd(),0.8); } }
    /* THE STORM: hundreds of crumbs a second off the rear tyre, the same throw as the lumps (tyreV): under power a fan of dark crumbs flying back at the slip speed, in a turn out over the edge, at a steady speed a thin spray */
    e.kA+=PF.fine*TUNE.crumb*(110*cruise+2600*pw+2000*bm+500*sand*cruise)*SPK*off*dt*PS.k*imp;   /* (m2: 40% on the start pad, was 3%: the old cut was for milestone 1's big cream spray sprites; dark 1 cm crumbs do not veil the gate) */
    n=e.kA|0; e.kA-=n; if(n>KMAX) n=KMAX;
    if(n>0) gfSet(s0R,st.lat,st.th,st.x-cth*0.8,st.z-sth*0.8,gR-0.03);
    while(n-->0){
      const u=rnd(), V=tyreV(cth,sth,slip,fanW,turn);
      crumb(st.x-cth*(0.78+v*dt*u)+rx*(rnd()-0.5)*0.16,gR+0.03+0.09*rnd(),st.z-sth*(0.78+v*dt*u)+rz*(rnd()-0.5)*0.16,V.x,V.y,V.z,u);
    }
    /* (number 9) the fine grit of the same throw: the body of the roost, a speckled spray that the air stops within 2 to 4 m and that falls (grit) */
    if(NR>0){ e.gA=(e.gA||0)+(3*cruise*pulse+40*Math.pow(dv,1.3)+18*bm+10*sand*cruise)*PF.fine*(0.45+0.55*(1-e.ls))*off*dt*PS.r*imp; n=e.gA|0; e.gA-=n; if(n>3) n=3;
      while(n-->0){ const u=rnd(), V=tyreV(cth,sth,slip,fanW,turn), f=0.65+0.3*rnd();
        grit(st.x-cth*(0.85+v*dt*u),gR+0.1+0.1*rnd(),st.z-sth*(0.85+v*dt*u),V.x*f,V.y*f*0.8,V.z*f,0.08+0.05*rnd(),0.35+0.3*rnd(),0.3+0.25*rnd(),(0.7+0.25*rnd())*(0.5+0.5*dv),gC(),gR); } }
    /* the front wheel in a berm or a rut flicks dirt to the outside and ahead */
    e.fA+=(bm>0.2&&v>4?(26+90*bm)*(0.4+0.6*Math.min(1,v/12)):0)*dt*PS.k*imp*SPK; n=e.fA|0; e.fA-=n; if(n>16) n=16;
    while(n-->0){ const fo=0.78+rnd()*0.1, out=-sgn*(2.0+3.5*rnd()), up=1.4+3.0*rnd(), fr=0.25*v+0.5*v*rnd(), u=rnd();
      const fx=st.x+cth*(fo-v*dt*u)+rx*(rnd()-0.5)*0.1, fz=st.z+sth*(fo-v*dt*u)+rz*(rnd()-0.5)*0.1;
      if(rnd()<0.12) clod(fx,gF+0.05,fz,cth*fr+rx*out,up,sth*fr+rz*out,clodR(1),0.9+0.8*rnd(),clodC(),gF,s0F,st.lat,st.th);
      else { gfSet(s0F,st.lat,st.th,st.x+cth*0.8,st.z+sth*0.8,gF-0.03); crumb(fx,gF+0.06,fz,cth*fr+rx*out*1.2,up*1.1,sth*fr+rz*out*1.2,u,0.55); } }
    /* (number 9) HARD ON THE BRAKES: the front tyre ploughs and pushes a small wave of soil ahead of it, out to both sides, slower than the bike (it opens behind the wheel like a bow wave) */
    if(brake>0.35&&v>5){ e.bA=(e.bA||0)+(30+150*(brake-0.35))*Math.min(1,v/14)*PF.fine*SPK*dt*PS.k*imp; n=e.bA|0; e.bA-=n; if(n>10) n=10;
      if(n>0) gfSet(s0F,st.lat,st.th,st.x+cth*0.8,st.z+sth*0.8,gF-0.03);
      while(n-->0){ const u=rnd(), sd=rnd()<0.5?-1:1, a=(0.45+0.6*rnd())*sd, sp=v*(0.3+0.35*rnd()), ca=Math.cos(a), sa=Math.sin(a), fo=0.95-v*dt*u;
        crumb(st.x+cth*fo+rx*sd*0.09,gF+0.03,st.z+sth*fo+rz*sd*0.09,sp*(cth*ca+rx*sa),0.8+1.8*rnd(),sp*(sth*ca+rz*sa),u,0.7);
        if(rnd()<0.12) grit(st.x+cth*fo+rx*sd*0.12,gF+0.08,st.z+sth*fo+rz*sd*0.12,sp*0.8*(cth*ca+rx*sa),0.5+0.8*rnd(),sp*0.8*(sth*ca+rz*sa),0.09+0.05*rnd(),0.6+0.4*rnd(),0.35+0.2*rnd(),0.16+0.1*rnd(),gC(),gF); } }
    /* the dust off the rear tyre: a rooster tail of puffs in a hollow fan (the line straight behind the bike stays clear for a chase camera), low on the floor, more under power, on the brakes and in sand; the 22 on the gate throw less each */
    const lf=(1-0.62*e.ls)*off, pwD=pw*lf, efD=Math.max(pwD,bm*0.9);   /* (polish: the 22 on the gate throw almost no dust each: together they were a wall of it between the camera and the field) */
    e.dA+=((1.2+3.5*cruise*loose)*lf*DUSTK+16*pwD*loose+9*bm+6*sand*cruise+6*brake)*(DUSTK>1?Math.max(PF.dust,0.8):PF.dust)*dt*PS.p*imp; n=e.dA|0; e.dA-=n; if(n>8) n=8;
    while(n-->0){ const side=(rnd()<0.5?-1:1)*(0.5+1.4*rnd()), hi=rnd()<0.2*efD?1.8:1, off=0.9+v*dt*rnd(), ox=rx*side*0.2;
      puff(st.x-cth*off+ox,gR+0.08+0.12*rnd(),st.z-sth*off+rz*side*0.2,cth*v*0.12-cth*(0.3+0.8*rnd())+rx*side*0.9-sgn*bm*rx*1.2,(0.08+0.3*rnd())*(hi>1?1.4:1),sth*v*0.12-sth*(0.3+0.8*rnd())+rz*side*0.9-sgn*bm*rz*1.2,
      (0.5+0.36*rnd()+0.28*efD)*(1-0.4*e.ls),1.05+0.65*rnd()+0.4*efD,1.5+1.0*rnd()+0.4*efD,(0.18+0.13*rnd()+0.15*efD+0.05*sand)*(0.7+0.3*loose)*lf*1.05*DUSTO*WETAIR,cD,0.05,1.4,gR); }   /* (m2: 1.4x bigger, 1.3x faster growing and x1.25 as opaque as the first cut: coverage from size, not opacity; x2.6 opacity drew solid pancakes) */
    /* (the PS5 look, the phone's tiers) RAIN: the wheels throw up the film of water that lies on everything: a pale grey veil behind the rear tyre, low, falling, gone within a second; thicker the faster he goes */
    if(RAINY&&v>4){ e.wS=(e.wS||0)+(4+17*cruise)*lf*dt*PS.p*imp; n=e.wS|0; e.wS-=n; if(n>3) n=3;
      while(n-->0){ const sd=rnd()-0.5, bk=0.85+v*dt*rnd(), sp=1.0+1.6*rnd();
        puff(st.x-cth*bk+rx*sd*0.3,gR+0.10+0.18*rnd(),st.z-sth*bk+rz*sd*0.3,cth*(v*0.24-sp)+rx*sd*1.8,0.6+0.55*rnd(),sth*(v*0.24-sp)+rz*sd*1.8,0.15+0.10*rnd(),1.25+0.6*rnd(),0.55+0.4*rnd(),(0.09+0.06*rnd())*(0.5+0.6*cruise),WSC,-1.1,1.8,gR); } }
    /* the haze that hangs over the track behind a fast pack: large, faint, slow, low */
    e.hA+=(v>6?(0.8+0.7*efD)*lf:0)*dt*PS.h*(st.me?1.3:1)*RATE*HZK; n=e.hA|0; e.hA-=n; if(n>3) n=3;   /* (HZK: the day; the TV tiers have no haze: its big soft cards cost more fill than the stick has) */
    while(n-->0) haze(st.x-cth*(1.4+3*rnd())+rx*(rnd()-0.5)*1.5,gR+(stadium?0.55+0.7*rnd():0.3+0.45*rnd()),st.z-sth*(1.4+3*rnd())+rz*(rnd()-0.5)*1.5,(rnd()-0.5)*0.5,0.12,(rnd()-0.5)*0.5,1.3+0.8*rnd(),0.45+0.25*rnd(),stadium?3.2+2.4*rnd():3.0+2.0*rnd(),(0.045+0.03*rnd())*(stadium?1:2.3*HZK),HCOL,gR);   /* (outdoors low over the pack, 3 to 5 s, a little thinner: never over a rider's number) */
  };

  /* ---------------- a crash begins at f ({x, z, th}, the centre line) where the rider r was, the ground gy: a burst of dirt and a cloud of dust ---------------- */
  FX.crashStart=function(f,gy,r){
    const p=r&&r.pos?r.pos:null, x=p?p.x:f.x, z=p?p.z:f.z, th=r&&r.th!=null?r.th:f.th||0, v=r&&r.v?Math.min(20,r.v):10, cth=Math.cos(th), sth=Math.sin(th), g=gy+0.05;
    const nC=Math.round(36*RATE), nS=Math.round(260*RATE*SPK), nP=Math.max(4,Math.round(12*Math.min(1,0.35+RATE)));
    for(let k=0;k<nC;k++){ const a=rnd()*6.283, sp=1.2+4.2*rnd(), fw=v*(0.25+0.45*rnd()); clod(x+(rnd()-0.5)*0.9,g+0.1+0.4*rnd(),z+(rnd()-0.5)*0.9,Math.cos(a)*sp+cth*fw,2+4.5*rnd(),Math.sin(a)*sp+sth*fw,clodR(1),1.2+1.0*rnd(),clodC(),g,-1,0,th); }
    gfSet(-1,0,th,x,z,gy);
    for(let k=0;k<nS;k++){ const a=rnd()*6.283, sp=1.5+5.5*rnd(), fw=v*(0.2+0.5*rnd()); crumb(x+(rnd()-0.5)*0.8,g+0.1+0.5*rnd(),z+(rnd()-0.5)*0.8,Math.cos(a)*sp+cth*fw,1.5+5*rnd(),Math.sin(a)*sp+sth*fw,rnd()*0.4); }
    for(let k=0;k<nP;k++){ const a=(k/nP+rnd()*0.3)*6.283, sp=0.8+2.4*rnd(), fw=v*(0.12+0.3*rnd()); puff(x+Math.cos(a)*0.3,g+0.3+0.35*rnd(),z+Math.sin(a)*0.3,Math.cos(a)*sp+cth*fw,0.45+0.9*rnd(),Math.sin(a)*sp+sth*fw,(0.5+0.3*rnd())*1.6,(0.9+0.5*rnd())*1.3,2.1+1.2*rnd(),0.34+0.18*rnd(),COL.dust,0.22,1.2,g); }   /* (polish, N4: the crash cloud 1.6x / 1.3x) */
    burst.push([x,g,z,0.9]); if(burst.length>6) burst.shift();
  };
  /* brief 91: the rev before the drop: a thin blue-grey wisp out of the silencer, more as the revs climb (rv 0..1; x, y, z the silencer's end, dx, dz the way the bike points); a few per second per bike, the tier's rate, the same pool as the dust (nothing else puffs on the gate) */
  FX.early=function(on){ PCe=on?NPF:(T.puffsRace||NPF); };   /* (race3d.js: the gate and the first 3 s after the drop) */
  FX.revPuff=function(x,y,z,dx,dz,rv,dt,i,thin){   /* (thin: how dense, 1 = as before: the haze of the wait is a third of it) */
    /* (round 1: it was a faint haze, alpha 0.10-0.22 at 1.2-8 puffs a second: 7 of 255 on the picture. Now a grey-blue plume, about 0.8 m wide a metre behind the bike on the 720-line picture, thicker as the revs climb) */
    const e=recOf(i); e.rA=(e.rA||0)+(3+11*rv)*SMOKEK*Math.min(dt,0.1)*RATE*PS.p; let n=e.rA|0; e.rA-=n; if(n>2) n=2;
    while(n-->0){ const sp=0.9+2.0*rnd()*rv; puff(x-dx*0.05,y+0.03*rnd(),z-dz*0.05,-dx*sp+(rnd()-0.5)*0.5,0.18+0.35*rnd(),-dz*sp+(rnd()-0.5)*0.5,(0.12+0.05*rnd())*SMR,(1.0+0.5*rnd())*SMR,0.8+0.4*rnd(),(0.30+0.22*rv+0.06*rnd())*(thin||1)*(T.pbr?0.42:1),T.pbr?SMC:[0.80,0.82,0.86],0.12,2.0,y-0.5); }
  };

  /* brief 100: the kick-start catches: a puff of blue-grey exhaust smoke out of the silencer (x, y, z: its end; dx, dz: the way the bike points; n: 0 the first bang, 1 and 2 the blips) */
  FX.kickPuff=function(x,y,z,dx,dz,n){
    const k=n===0?5:3;
    for(let q=0;q<k;q++){ const sp=0.9+1.4*rnd()*(n===0?1:0.6); puff(x-dx*0.05,y+0.03*rnd(),z-dz*0.05,-dx*sp+(rnd()-0.5)*0.5,0.15+0.35*rnd(),-dz*sp+(rnd()-0.5)*0.5,0.07+0.05*rnd(),1.6+0.8*rnd(),0.55+0.4*rnd(),((n===0?0.30:0.2)+0.08*rnd())*(T.pbr?0.55:1),T.pbr?SMC:[0.78,0.80,0.84],0.12,2.2,y-0.5); }
  };
  /* the crash script, every frame: dust where the rider hits the dirt and at each bounce (c.fx counts them), a plough of dirt behind the sliding bike
     (c = the crash record, t = seconds since the fall, ts = how long the bike slides; (hx, hgy, hz) the rider, (bx, gy, bz) the bike, thB its heading) */
  FX.crashStep=function(c,t,dt,hx,hgy,hz,bx,gy,bz,thB,ts){
    if(!(dt>0)) return;
    stepDt=Math.min(dt,0.12);
    const ev=c.fxT||[0.62,1.01,1.4];   /* (fix46d: the impact times of the crash kind r3d-crash.js draws) */
    while(c.fx<ev.length&&t>=ev[c.fx]){
      const first=c.fx===0, nC=Math.round((first?14:8)*RATE), nP=Math.max(2,Math.round((first?5:3)*Math.min(1,0.35+RATE))), nS=Math.round((first?110:60)*RATE*SPK), g=hgy+0.06;
      for(let k=0;k<nC;k++){ const a=rnd()*6.283, sp=0.8+2.8*rnd(); clod(hx+(rnd()-0.5)*0.6,g+0.15,hz+(rnd()-0.5)*0.6,Math.cos(a)*sp,1.6+3*rnd(),Math.sin(a)*sp,clodR(1),1.0+0.9*rnd(),clodC(),g,-1,0,thB); }
      gfSet(-1,0,thB,hx,hz,hgy);
      for(let k=0;k<nS;k++){ const a=rnd()*6.283, sp=1+4*rnd(); crumb(hx+(rnd()-0.5)*0.6,g+0.2,hz+(rnd()-0.5)*0.6,Math.cos(a)*sp,1+3.6*rnd(),Math.sin(a)*sp,rnd()*0.4); }
      for(let k=0;k<nP;k++){ const a=rnd()*6.283, sp=0.6+1.8*rnd(); puff(hx+Math.cos(a)*0.3,g+0.2+0.3*rnd(),hz+Math.sin(a)*0.3,Math.cos(a)*sp,0.4+0.8*rnd(),Math.sin(a)*sp,0.45+0.3*rnd(),0.85+0.4*rnd(),1.5+1.0*rnd(),(first?0.34:0.24)+0.12*rnd(),COL.dust,0.22,1.3,g); }
      burst.push([hx,g,hz,first?0.7:0.45]); if(burst.length>6) burst.shift(); c.fx++;
    }
    if(t<ts){   /* the bike ploughs along on its side: a spray of dirt to its far side and a trail of dust */
      const sl=1-t/ts, cb=Math.cos(thB), sb=Math.sin(thB); let nC=Math.min(3,((c.cA=(c.cA||0)+dt*(12+14*sl)*PS.c*RATE)|0)); c.cA-=nC;
      while(nC-->0) clod(bx+(rnd()-0.5)*0.6,gy+0.12,bz+(rnd()-0.5)*0.6,-cb*(0.4+1.2*rnd())+(rnd()-0.5)*2.4,0.8+2.4*rnd(),-sb*(0.4+1.2*rnd())+(rnd()-0.5)*2.4,clodR(1),0.9+0.8*rnd(),clodC(),gy,-1,0,thB);
      let nS=Math.min(14,((c.cS=(c.cS||0)+dt*(160+160*sl)*PS.k*RATE*SPK)|0)); c.cS-=nS;
      if(nS>0) gfSet(-1,0,thB,bx,bz,gy);
      while(nS-->0) crumb(bx+(rnd()-0.5)*0.7,gy+0.1,bz+(rnd()-0.5)*0.7,-cb*(0.8+2*rnd())+(rnd()-0.5)*3,0.8+3*rnd(),-sb*(0.8+2*rnd())+(rnd()-0.5)*3,rnd());
      let nP=Math.min(2,((c.cP=(c.cP||0)+dt*(10+10*sl)*PS.p*RATE)|0)); c.cP-=nP;
      while(nP-->0) puff(bx+(rnd()-0.5)*0.7,gy+0.18+0.2*rnd(),bz+(rnd()-0.5)*0.7,-Math.cos(thB)*1.0+(rnd()-0.5)*0.8,0.25+0.45*rnd(),-Math.sin(thB)*1.0+(rnd()-0.5)*0.8,0.35+0.25*rnd(),0.7+0.4*rnd(),1.3+0.8*rnd(),0.18+0.12*rnd(),COL.dust,0.18,1.5,gy);
    }
  };

  /* ================= the step: move everything, write the buffers, set next frame's regulator ================= */
  let airW=1;
  FX.step=function(dt){
    if(!(dt>0)) return;
    if(!LIVE){   /* with no ladder (perf's Q.live) the budget adapts by itself: slow frames thin the emission, fast frames bring it back */
      if(dt>0.22){ slowT=0; } else if(dt>0.036){ slowT+=dt; fastT=0; } else if(dt<0.022){ fastT+=dt; slowT=Math.max(0,slowT-dt*0.5); }
      if(slowT>2.0&&FX.budget>0.36){ FX.budget=Math.max(0.35,FX.budget*0.8); slowT=0; } else if(fastT>5&&FX.budget<1&&!FX.pinned){ FX.budget=Math.min(1,FX.budget*1.12); fastT=0; } }
    if(T.pbr&&!stadium&&look.airK&&look.airK!==airW){ airW=look.airK; km.uniforms.uGain.value=(T.cGain||1)*airW; sm.uniforms.uGain.value=(T.gain||1)*airW; RO.gain(airW); }   /* (outdoors on the phone's tiers: the dirt in the air keeps the ground's own light, whatever the view's exposure: r3d-dirt-light.js groundLight) */
    dt=Math.min(dt,0.12); simT+=dt; stepDt=dt; if(mm) mm.uniforms.uT.value=simT; km.uniforms.uTime.value=simT; camNote();
    for(let b=burst.length-1;b>=0;b--){ burst[b][3]-=dt*0.8; if(burst[b][3]<=0) burst.splice(b,1); }
    const sub=dt>0.034?Math.ceil(dt/0.0167):1, h=dt/sub;
    for(let s=0;s<sub;s++) stepOnce(h);
    rocks.instanceMatrix.needsUpdate=true; if(colDirty){ rocks.instanceColor.needsUpdate=true; colDirty=false; }
    if(mkDirty){ mk.instanceMatrix.needsUpdate=true; mk.instanceColor.needsUpdate=true; mkDirty=false; }
    iA.needsUpdate=true; iB.needsUpdate=true; iC.needsUpdate=colDirtyS; iD.needsUpdate=colDirtyS; colDirtyS=false;
    /* the specks thrown this frame: only their slots go up to the GPU (one or two ranges of the ring) */
    if(kNew>0){
      const at=[jP,jV,jS,jC];
      if(kNew>=NK) at.forEach(a=>{ a.clearUpdateRanges(); a.needsUpdate=true; });
      else { const a0=kFirst, n0=Math.min(kNew,NK-a0), n1=kNew-n0; at.forEach(a=>{ a.addUpdateRange(a0*4,n0*4); if(n1>0) a.addUpdateRange(0,n1*4); a.needsUpdate=true; }); }
      kNew=0; kFirst=-1;
    }
    let lk=0; for(let k=0;k<NK;k++){ const o=k*4; if(simT-kP[o+3]<kV[o+3]) lk++; } liveK=lk;
    /* the regulator: a pool that is filling up slows its emitters down (so 22 riders on the gate share the budget); the budget scales it all */
    FRAME++; const bd=FX.budget*(LIVE&&LIVE.particleScale!=null?clamp(LIVE.particleScale,0.05,1):1); bdK=bd;
    PS.c=clamp(1.7*(1-cLive/NC),0.08,1)*bd; PS.k=clamp(1.6*(1-liveK/NK),0.06,1)*bd; PS.p=clamp(1.7*(1-liveP/Math.max(1,PCe)),0.06,1)*bd; PS.h=NHZ?clamp(1.7*(1-liveH/NHZ),0.05,1)*bd:0; PS.r=NR?clamp(1.7*(1-liveR/NR),0.05,1)*bd:0;
    RO.step(simT,bd);
  };

  function stepOnce(h){
    /* clods (number 9: the air takes the speed they were thrown with and their rise (k over 5 to 8 m), gravity pulls with its full 9.81; ONE dull bounce, then they lie) */
    let live=0;
    for(let k=0;k<NC;k++){
      if(!cAlive[k]) continue;
      let L=cLife[k]-h; cLife[k]=L; const o=k*3, m=k*16;
      if(L<=0){ cAlive[k]=0; if(cBig[k]){ cBig[k]=0; bigLive--; } cm[m]=cm[m+1]=cm[m+2]=cm[m+4]=cm[m+5]=cm[m+6]=cm[m+8]=cm[m+9]=cm[m+10]=0; cm[m+13]=-999; continue; }
      live++;
      let x=cPos[o], y=cPos[o+1], z=cPos[o+2], vx=0, vy=0, vz=0;
      if(!cRest[k]){
        const dr=Math.exp(-cK[k]*h);
        vx=cVel[o]*dr; vz=cVel[o+2]*dr; vy=cVel[o+1]; if(vy>0) vy*=dr; vy-=9.81*h;
        x+=vx*h; y+=vy*h; z+=vz*h;
        const g=groundAt(k,x,z)+cRad[k]*0.55;
        if(y<g){ y=g;
          if(!cBnc[k]&&vy<-1.0){ vy=-vy*(0.18+0.04*(k%5)); vx*=0.45; vz*=0.45; cSpin[k]*=0.5; cBnc[k]=1; }
          else { vx=vy=vz=0; cRest[k]=1; cSpin[k]=0; if(NL>0&&!cBig[k]&&rnd()<LAYP){ layPut(k,x,y,z); cAlive[k]=0; live--; cm[m]=cm[m+1]=cm[m+2]=cm[m+4]=cm[m+5]=cm[m+6]=cm[m+8]=cm[m+9]=cm[m+10]=0; cm[m+13]=-999; continue; } const keep=0.4+0.5*(k%5)/5; if(L>keep) cLife[k]=L=keep; } }
        cVel[o]=vx; cVel[o+1]=vy; cVel[o+2]=vz; cPos[o]=x; cPos[o+1]=y; cPos[o+2]=z; cAng[k]+=cSpin[k]*h;
      }
      /* the matrix: rotation about the clod's own axis by its angle (Rodrigues), scaled, shrinking away at the end of its life (no stretch: the picture stays sharp) */
      const th=cAng[k], c=Math.cos(th), s=Math.sin(th), t=1-c, ax=cAx[o], ay=cAx[o+1], az=cAx[o+2], f=cRad[k]*(L<0.3?L/0.3:1), sx=f*cSc[o], sy=f*cSc[o+1], sz=f*cSc[o+2];
      cm[m]=(c+t*ax*ax)*sx; cm[m+1]=(t*ax*ay+s*az)*sx; cm[m+2]=(t*ax*az-s*ay)*sx; cm[m+4]=(t*ax*ay-s*az)*sy; cm[m+5]=(c+t*ay*ay)*sy; cm[m+6]=(t*ay*az+s*ax)*sy; cm[m+8]=(t*ax*az+s*ay)*sz; cm[m+9]=(t*ay*az-s*ax)*sz; cm[m+10]=(c+t*az*az)*sz;
      cm[m+12]=x; cm[m+13]=y; cm[m+14]=z;
    }
    cLive=live;
    /* sprites */
    let lp=0, lh=0, lr=0;
    for(let k=0;k<NS;k++){
      let L=sLife[k]; if(L<=0) continue; L-=h; sLife[k]=L; const o=k*3, o4=k*4;
      if(L<=0){ aA[o4+3]=0; aB[o4+3]=0; continue; }
      if(k<H0) lp++; else if(k<R0) lh++; else lr++;
      const dr=Math.max(0,1-sDrag[k]*h), gk=k>=R0?0:0.9, wx=WX*gk, wz=WZ*gk; let vx=wx+(sVel[o]-wx)*dr, vy=sVel[o+1]*dr+sBuoy[k]*h, vz=wz+(sVel[o+2]-wz)*dr;   /* (the dust slows to the wind's speed, not to a standstill: it drifts for seconds; the grit just falls) */
      sVel[o]=vx; sVel[o+1]=vy; sVel[o+2]=vz; const x=sPos[o]+vx*h, y=sPos[o+1]+vy*h, z=sPos[o+2]+vz*h; sPos[o]=x; sPos[o+1]=y; sPos[o+2]=z;
      const sz=sSize[k]+sGrow[k]*h; sSize[k]=sz;
      if(k>=R0&&y<aD[o4+1]-0.05){ sLife[k]=0; aA[o4+3]=0; aB[o4+3]=0; continue; }   /* (the grit has reached the dirt: gone) */
      const m=sMax[k], att=Math.min(1,(m-L)/(k>=R0?0.03:0.14)), fo=k>=R0?Math.min(1,L/(0.4*m))*Math.min(1,sR0[k]/sz):Math.pow(L/m,0.85);   /* (the grit is there at once, thins as it spreads (the same grains over a larger patch) and at the end) */
      aA[o4]=x; aA[o4+1]=y; aA[o4+2]=z; aA[o4+3]=sz; aB[o4]=vx; aB[o4+1]=vy; aB[o4+2]=vz; aB[o4+3]=sA0[k]*att*fo;
    }
    liveP=lp; liveH=lh; liveR=lr;
  }

  /* tests: the live particles within r metres of (x, z): counts and a few samples; the rider memory */
  FX.debug=function(x,z,r){
    const o={clods:0,specks:0,puffs:0,haze:0,samples:[],rec:rec.map(e=>e?{power:+e.power.toFixed(2),berm:+e.berm.toFixed(2),spray:+e.spray.toFixed(2),cA:+e.cA.toFixed(2)}:null)};
    for(let k=0;k<NC;k++){ if(!cAlive[k]) continue; const dx=cPos[k*3]-x, dz=cPos[k*3+2]-z; if(dx*dx+dz*dz<r*r){ o.clods++; if(o.samples.length<6) o.samples.push(["c",+cPos[k*3].toFixed(2),+cPos[k*3+1].toFixed(2),+cPos[k*3+2].toFixed(2),+cLife[k].toFixed(2),cRest[k],+cRad[k].toFixed(3)]); } }
    for(let k=0;k<NK;k++){ const q=k*4; if(simT-kP[q+3]>=kV[q+3]) continue; const dx=kP[q]-x, dz=kP[q+2]-z; if(dx*dx+dz*dz<r*r) o.specks++; }
    for(let k=0;k<NS;k++){ if(sLife[k]<=0) continue; const dx=sPos[k*3]-x, dz=sPos[k*3+2]-z; if(dx*dx+dz*dz<r*r){ if(k<H0) o.puffs++; else o.haze++; } }
    return o;
  };
  /* tests (number 30 D): how much of the frame the see-through sprites (dust, smoke, roost lumps) paint twice or more: a 96-wide grid, every live sprite that is seen at 4% or more, projected with the drawing camera; the share of the cells painted once / twice / three times */
  FX.overdraw=function(cam,asp){
    cam=cam||opts.cam||null; asp=asp||(cam&&cam.aspect)||1.78; if(!cam) return null;
    const GW=96, GH=Math.max(8,Math.round(GW/(asp||1.78))), g=new Uint8Array(GW*GH), gn=new Uint8Array(GW*GH), e=cam.matrixWorldInverse.elements, P0=cam.projectionMatrix.elements[0], P5=cam.projectionMatrix.elements[5];
    for(let k=0;k<NS;k++){ const o4=k*4; if(aB[o4+3]<0.04) continue; const x=aA[o4], y=aA[o4+1], z=aA[o4+2], s=aA[o4+3], d=-(e[2]*x+e[6]*y+e[10]*z+e[14]); if(d<0.7) continue;
      const nx=(e[0]*x+e[4]*y+e[8]*z+e[12])*P0/d, ny=(e[1]*x+e[5]*y+e[9]*z+e[13])*P5/d, rx=s*P0/d*0.8, ry=s*P5/d*0.8, a=aB[o4+3]*Math.min(1,(d-0.7)/1.5); if(a<0.04) continue;
      const i0=Math.max(0,Math.floor((nx-rx+1)*0.5*GW)), i1=Math.min(GW-1,Math.floor((nx+rx+1)*0.5*GW)), j0=Math.max(0,Math.floor((1-ny-ry)*0.5*GH)), j1=Math.min(GH-1,Math.floor((1-ny+ry)*0.5*GH));
      for(let j=j0;j<=j1;j++) for(let i=i0;i<=i1;i++){ const u=((i+0.5)/GW*2-1-nx)/Math.max(rx,1e-6), v=((1-(j+0.5)/GH*2)-ny)/Math.max(ry,1e-6); if(u*u+v*v<=1&&g[j*GW+i]<250){ g[j*GW+i]++; if(d<9) gn[j*GW+i]++; } } }
    let c1=0,c2=0,c3=0,mx=0; for(let q=0;q<g.length;q++){ const v=g[q]; if(v>=1) c1++; if(v>=2) c2++; if(v>=3) c3++; if(v>mx) mx=v; }
    let n2=0; for(let q=0;q<gn.length;q++) if(gn[q]>=2) n2++;   /* (n2: the same, for the sprites nearer than 9 m to the lens) */
    return {once:+(c1/g.length).toFixed(4),twice:+(c2/g.length).toFixed(4),thrice:+(c3/g.length).toFixed(4),max:mx,near2:+(n2/g.length).toFixed(4)};
  };
  /* tests: a checksum of every pool, the generator state and the lens, to prove two runs of the same tick agree */
  FX.hash=function(){
    let a=0,b2=0,c=0,d=0,e2=0,k2=0;
    for(let k=0;k<NC*3;k++){ a+=cPos[k]*(1+(k%7)); b2+=cVel[k]; } for(let k=0;k<NC;k++){ c+=cLife[k]*(1+k%5)+cRest[k]+cAng[k]*0.01; }
    for(let k=0;k<NS*3;k++){ d+=sPos[k]*(1+(k%5)); } for(let k=0;k<NS*4;k++){ e2+=aB[k]*(1+(k%3))+aA[k]; }
    for(let k=0;k<NK*4;k++){ k2+=(kP[k]>-1e5?kP[k]:0)*(1+(k%5))+kV[k]*(1+(k%3)); }
    return {clods:[a,b2,c].map(x=>+x.toFixed(5)),sprites:[+d.toFixed(5),+e2.toFixed(5)],specks:+k2.toFixed(4),live:[cLive,liveK,liveP,liveH],simT:+simT.toFixed(6),FRAME:FRAME,sd:sd,mote:mm?+mm.uniforms.uT.value.toFixed(6):null,budget:FX.budget,PS:[PS.c,PS.k,PS.p,PS.h].map(x=>+x.toFixed(4)),burst:burst.length,focus:focus.map(o=>[o.on,+o.x.toFixed(3),+o.z.toFixed(3)]),roost:RO.hash()};
  };
  FX.quiet=function(on){ rocks.visible=specks.visible=!on; RO.quiet(on); };   /* (the interview: nobody rides, nothing flies: two draw calls and 15,600 triangles less on the Fire TV while it runs) */
  FX.setBudget=function(f){ FX.budget=clamp(f,0.05,1); FX.pinned=f<1; };   /* (a budget set from outside is kept: the self-adapting ladder only brings back what it took) */
  FX.emit=function(x,y,z,vx,vy,vz,size,life,dirt){ if(size>0.3) puff(x,y,z,vx,vy,vz,size,0.5,life,0.25,dirt||COL.dust,0.2,1.5,y-0.3); else clod(x,y,z,vx,vy,vz,Math.max(0.006,size*0.4),life,dirt||COL.clod,y-0.1,-1,0,0); };
  FX.stats=function(){ return {tier:T.n,clods:cLive,clodPool:NC,specks:liveK,speckPool:NK,puffs:liveP,puffPool:NPF,haze:liveH,hazePool:NHZ,motes:T.motes,lens:T.lens,budget:FX.budget,veil:{cov:+veil.cov.toFixed(3),gain:+veil.gain.toFixed(3),cap:VEIL},regulator:{c:+PS.c.toFixed(2),k:+PS.k.toFixed(2),p:+PS.p.toFixed(2),r:+PS.r.toFixed(2)},grit:liveR,gritPool:NR,big:bigLive,lying:lN,marks:mN,markPool:NM,hot:hotRider(),roost:RO.stats()}; };
  function hotRider(){ let b=-1,bv=0.02; for(let j=0;j<rec.length;j++){ const o=rec[j]; if(o&&o.f>=FRAME-2&&o.spray>bv){ bv=o.spray; b=j; } } return b; }   /* (tests: the rider who throws most dirt now) */
  FX.part={n:NC,pos:cPos,vel:cVel,life:cLife,max:cMax,get next(){ return cNext; }};
  /* brief 93: something struck a block beside the track (r3d-props.js): the crust of roost that lay on it bursts off, a puff of dust off the padding; a bale of hay sheds straw. (x, y, z) the place, (nx, nz) the way it was pushed, f how hard (m/s),
     kind 0 a riding bike, 1 a sliding bike, 2 a man, (vx, vz) the speed of what struck it */
  const STRAW=[0.56,0.40,0.15], STRAWD=[0.34,0.24,0.09];
  FX.knock=function(x,y,z,nx,nz,f,kind,bale,vx,vz){
    const p=clamp(f/9,0.12,1), g=y-0.2, w=RATE*(0.5+0.5*care(x,z)), nS=Math.round((bale?46:34)*(0.35+p)*w*Math.max(0.6,SPK)), nC=Math.round((bale?0:5)*(0.3+p)*w), nP=Math.max(1,Math.round((bale?3:3)*(0.3+p)*Math.min(1,0.4+RATE)));
    gfSet(-1,0,0,x,z,g);
    for(let k=0;k<nS;k++){ const s=(rnd()+rnd()-1)*2.6, u=0.4+rnd(), c=bale?(rnd()<0.7?STRAW:STRAWD):speckC(); crumb(x+(rnd()-0.5)*0.5,y+(rnd()-0.3)*0.3,z+(rnd()-0.5)*0.5,nx*f*0.35*u-nz*s+vx*0.18*rnd(),0.8+(bale?2.6:3.2)*rnd()*(0.5+p),nz*f*0.35*u+nx*s+vz*0.18*rnd(),rnd()*0.3,bale?0.3:0.45,c); }
    for(let k=0;k<nC;k++){ const s=(rnd()-0.5)*3; clod(x+(rnd()-0.5)*0.4,y,z+(rnd()-0.5)*0.4,nx*f*0.3*rnd()-nz*s,1.0+2.4*rnd()*(0.5+p),nz*f*0.3*rnd()+nx*s,clodR(1),0.9+0.6*rnd(),clodC(),g,-1,0,0); }
    for(let k=0;k<nP;k++) puff(x+(rnd()-0.5)*0.5,y+0.1*rnd(),z+(rnd()-0.5)*0.5,nx*f*0.22*rnd()+vx*0.08,0.35+0.5*rnd(),nz*f*0.22*rnd()+vz*0.08,0.26+0.2*rnd()+0.14*p,0.8+0.5*rnd(),0.8+0.6*rnd(),0.16+0.16*p+0.06*rnd(),bale?STRAW:COL.dust,0.2,1.6,g);
    if(kind===0&&burst.length<5) burst.push([x,y,z,0.2+0.25*p]); };
  FX.dispose=function(){ RO.dispose(); if(mk){ mk.dispose(); mkG.dispose(); mkM.dispose(); mkT.dispose(); } if(GL.__mxfx===FX) GL.__mxfx=null; rocks.dispose(); rockG.dispose(); rockM.dispose(); kg.dispose(); km.dispose(); sg.dispose(); sm.dispose(); atlasTex.dispose(); if(motes){ motes.geometry.dispose(); mm.dispose(); } };
  return FX;
}
