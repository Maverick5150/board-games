/* MOTOCROSS WAR 3D — THE ROOST YOU CAN SEE FROM THE SOFA (owner: fx; r3d-fx.js throws it through the calls below, this file draws it and holds its rules).
   Measured first on the Fire TV's own 960 x 540 picture, the director's cameras: the old throw changed a few dozen pixels round a tyre on the gas; its crumbs were under a pixel
   and faded, so nothing read as dirt being thrown. What this file adds:
   - THE FAN: behind every tyre that is on the gas a body of lumps of the ground's own soil, thrown at the speed the tyre slips (dig 0..1 from r3d-fx.js: the power, the berm, the sand),
     dense at the tyre and torn into single lumps at its end (the same start, a spread of speeds and angles: they part as they fly), 2 to 5 m long. Out of a turn a low flat fan
     (3 to 27 degrees up, 20 to 40 degrees wide), in a berm thrown to the outside over its edge, higher and longer in sand, short and heavy in clay and loam, almost nothing at a steady
     speed on hard ground. The gas is read raw: when it shuts the fan stops at once and the last lumps come down.
   - A LUMP is a point of soil of its true size (1 to 5 cm across), drawn a little bigger than life only as far as the picture's pixels need (uMinPx), never over 9 cm across at any
     distance (uCap: what would still be too small fades instead of growing); a round, slightly knobbly ball lit by the scene's own lights on its own surface (a bright side and a dark
     side), the colour of the moist soil under the crust (darker than the dry top). No streak, no blur, nothing on the lens. Its flight is the GPU's, written once when it is thrown:
     p0 + v0 (1 - e^-kt) / k - g t^2 / 2 with the true gravity, the landing found on the real ground (aS.x), one dull bounce, it lies a moment and sinks (as r3d-spray.js).
   - THE START: off the pad every tyre digs at once: the lumps go up 20 to 46 degrees and the fans of the whole gate stand as a wall 1 to 2 m high for about a second, then fall;
     nothing flies forward, so the riders ahead stay clear (the metal grate still throws nothing: r3d-fx.js `off`).
   - LANDING AND TAKE-OFF: a hard landing throws a ring of lumps low to both sides of each wheel; the lip a handful back off the rear tyre as it leaves.
   - WATER: a tyre through a pool (the round pools of r3d-weather.js, the same field worked out here in single-precision arithmetic) throws a sheet of brown water to both sides,
     0.5 to 1.5 m high, that breaks into drops; rings run over the pool and stop at its edge (the ring's own shader asks the same field).
   COST: one draw call of points (no triangles, one vertex a lump) and, only while a ring lives, one of flat quads (two triangles a ring); fixed pools per tier, only the new slots go up to
   the GPU each frame, nothing is made while racing. Determinism: r3d-fx.js's private seeded generator (never Math.random); the simulation never reads the camera on the high tiers.
   API: createRoost(K) -> R: R.fan(st, dt, cth, sth, gR, s0R, pw, bm, sand, cruise, off, imp, ls, soilk), R.land(st, cth, sth), R.lip(st, cth, sth), R.step(simT, bd), R.quiet(on),
   R.stats(), R.hash(), R.dispose(). K = the effects' own kit (r3d-fx.js createFx): T, C, look, stadium, grp, rnd, gauss, gAt, now, sdt, CRC, CRW, WETK, soil. */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
import {fallPoint,dragFor} from "./r3d-spray.js";
import {clamp} from "./r3d-util.js";
const THREE=THREE_NS;
const GL=typeof window!=="undefined"?window:globalThis;
const tune=k=>{ const t=GL.__fxk; return t&&t[k]!=null?t[k]:1; };   /* (tests: __fxk.fan scales the fan, .wall the start, .water the splash, live while looking at the pictures; read, never made here: r3d-fx.js owns __fxk) */

/* the pools per tier: n = lumps and drops (points), rate = the share of the wanted throw, minPx = the least radius in pixels a lump is drawn at (grown up to the cap, never past it),
   maxPx = the most, rings = the water rings */
const FT={
  stick: {n:9000,  rate:0.62, minPx:1.3,  maxPx:6,  rings:16},
  low:   {n:6000,  rate:0.5,  minPx:1.25, maxPx:7,  rings:12},
  medium:{n:14000, rate:1.2,  minPx:1.1,  maxPx:8,  rings:24, fl:0.16},
  high:  {n:22000, rate:1.8,  minPx:1.0,  maxPx:10, rings:32, fl:0.24},
  ultra: {n:28000, rate:2.2,  minPx:1.0,  maxPx:11, rings:40, fl:0.28}
};   /* (fl: the least a tyre digs at full speed with the gas not shut, the phone's tiers: a knobby tyre at 15 m/s always throws something) */
/* the soil's own throw: n = how many lumps, len = how far and how fast (the slip), el = how high (radians added), sz = their size */
const SOILF={sand:{n:1.2,len:1.3,el:0.10,sz:0.7},hardpack:{n:0.5,len:1.0,el:0.0,sz:0.75},loam:{n:1.1,len:0.86,el:-0.02,sz:1.25},clay:{n:0.9,len:0.76,el:-0.04,sz:1.32},dflt:{n:1.0,len:0.95,el:0.0,sz:1.1}};

export const LUMP_VS=[
"attribute vec4 aP; attribute vec4 aV; attribute vec4 aS; attribute vec4 aK;",   /* aP = x y z t0; aV = vx vy vz life; aS = the ground where it comes down, radius (m), drag k, seed; aK = r g b, kind x 2 + wet */
"uniform float uTime; uniform float uH; uniform float uMinPx; uniform float uMaxPx; uniform float uCap;",
"varying vec4 vC; varying vec4 vQ; varying vec2 vRot; varying vec3 vL0; varying vec3 vLx; varying vec3 vLy; varying vec3 vLz; varying vec3 vG;",
"#include <common>",
"#include <fog_pars_vertex>",
"#include <lights_pars_begin>",
"void main(){",
"  vC=vec4(0.0); vQ=vec4(0.0); vRot=vec2(1.0,0.0); vL0=vec3(0.0); vLx=vec3(0.0); vLy=vec3(0.0); vLz=vec3(0.0); vG=vec3(1.0);",
"  float age=uTime-aP.w, life=aV.w;",
"  if(age<0.0||age>=life){ gl_Position=vec4(0.0,0.0,2.0,1.0); gl_PointSize=1.0; return; }",
"  float kind=floor(aK.w*0.5), wet=aK.w-2.0*kind;",
"  float k=max(aS.z,0.05), dy=aP.y-aS.x, vy=aV.y;",
"  float t1=(max(vy,0.0)+sqrt(max(0.0,vy*vy+19.62*max(dy,0.0))))/9.81+0.02;",
"  for(int i=0;i<5;i++){ float e0=exp(-k*t1); float f=dy+vy*(1.0-e0)/k-4.905*t1*t1; float d=min(vy*e0-9.81*t1,-0.05); t1=max(0.0,t1-f/d); }",
"  float ta=min(age,t1), e=exp(-k*ta);",
"  vec3 p=aP.xyz+aV.xyz*((1.0-e)/k); p.y-=4.905*ta*ta;",
"  float spin=ta, sink=1.0;",
"  if(age>t1){",
"    vec3 v1=aV.xyz*e; v1.y-=9.81*t1;",
"    float rs=(0.16+0.16*fract(aS.w*7.31))*(1.0-kind), fr=(0.30+0.25*fract(aS.w*3.17))*(1.0-0.8*kind);",   /* dirt on dirt: one dull bounce, half its run gone; a drop does not bounce */
"    float vb=max(0.0,-v1.y)*rs, t2=2.0*vb/9.81, a2=min(age-t1,t2), e2=exp(-k*a2);",
"    p.xz+=v1.xz*fr*((1.0-e2)/k); p.y+=max(0.0,vb*a2-4.905*a2*a2);",
"    spin+=a2*0.6;",
"    sink=kind>0.5?1.0-smoothstep(0.0,0.1,age-t1):1.0-smoothstep(life-0.3,life,age);",   /* a lump lies, then sinks into the dirt; a drop is gone into the ground at once */
"  }",
"  vec4 mvPosition=modelViewMatrix*vec4(p,1.0);",
"  float depth=-mvPosition.z;",
"  if(depth<0.4){ gl_Position=vec4(0.0,0.0,2.0,1.0); gl_PointSize=1.0; return; }",
"  float ppm=uH*0.5*projectionMatrix[1][1]/depth, px=aS.y*ppm*sink;",                    /* its true radius in pixels */
"  float want=uMinPx*clamp(sqrt(aS.y/0.0095),0.75,1.5)*sink, cap=uCap*ppm*sink;",          /* what the picture needs (the bigger lumps stay bigger), and the 9 cm cap */
"  float alpha=smoothstep(0.0,0.012,age)*smoothstep(0.7,1.8,depth)*(kind>0.5?0.74:1.0);",   /* (never on the lens) */
"  if(px<want){ px=max(px,min(want,cap)); alpha*=clamp(px/want,0.3,1.0); }",               /* a little bigger than life, only as far as the pixels need; past the cap it fades instead */
"  px=min(px,uMaxPx);",
"  float ang=aS.w*6.2832+spin*(4.0+9.0*fract(aS.w*5.3))*(fract(aS.w*9.1)>0.5?1.0:-1.0);",  /* it tumbles while it flies */
"  vRot=vec2(cos(ang),sin(ang)); vC=vec4(aK.rgb,alpha); vQ=vec4(px,aS.w,wet,kind);",
/* the scene's light on the lump, once per lump: a lump is a few pixels, so its light is taken as linear in the normal (L0 + n.x Lx + n.y Ly + n.z Lz, the first terms of the
   lights' spread: the hemisphere exactly, a lamp as 1/4 + 1/2 cos); vG = the light on the level ground under the same lamps (r3d-fx.js GROUND_FN), the bounds of the lump's light */
"  vec3 up=normalize((viewMatrix*vec4(0.0,1.0,0.0,0.0)).xyz), L0=ambientLightColor, Lx=vec3(0.0), Ly=vec3(0.0), Lz=vec3(0.0), G=ambientLightColor;",
"  #if NUM_HEMI_LIGHTS > 0",
"  for(int i=0;i<NUM_HEMI_LIGHTS;i++){ vec3 sc=hemisphereLights[i].skyColor, gc=hemisphereLights[i].groundColor, hd=hemisphereLights[i].direction, h=0.5*(sc-gc); L0+=0.5*(sc+gc); Lx+=h*hd.x; Ly+=h*hd.y; Lz+=h*hd.z; G+=getHemisphereLightIrradiance(hemisphereLights[i],up); }",
"  #endif",
"  #if NUM_DIR_LIGHTS > 0",
"  for(int i=0;i<NUM_DIR_LIGHTS;i++){ vec3 c=directionalLights[i].color, ld=directionalLights[i].direction, h=0.5*c; L0+=0.25*c; Lx+=h*ld.x; Ly+=h*ld.y; Lz+=h*ld.z; G+=c*max(0.0,dot(up,ld)); }",
"  #endif",
"  vL0=L0; vLx=Lx; vLy=Ly; vLz=Lz; vG=G;",
"  gl_PointSize=2.0*px+1.0;",
"  gl_Position=projectionMatrix*mvPosition;",
"  #include <fog_vertex>",
"}"].join("\n");

export const LUMP_FS=[
"uniform float uGain;",
"#ifdef FAN_HI",
"uniform vec2 uFl;",
"#endif",
"varying vec4 vC; varying vec4 vQ; varying vec2 vRot; varying vec3 vL0; varying vec3 vLx; varying vec3 vLy; varying vec3 vLz; varying vec3 vG;",
"#include <common>",
"#include <fog_pars_fragment>",
"#include <lights_pars_begin>",
"void main(){",
"  float px=vQ.x, kind=vQ.w, sd=vQ.y;",
"  vec2 d=(gl_PointCoord-0.5)*(2.0*px+1.0); d.y=-d.y;",                                   /* pixels from its middle, y up */
"  float l=length(d); vec2 u=d/max(l,1e-4), w=vec2(vRot.x*u.x+vRot.y*u.y,vRot.x*u.y-vRot.y*u.x);",
"  float edge=px*(1.0+(1.0-kind)*(0.11*w.x*(4.0*w.x*w.x-3.0)+0.07*(2.0*w.x*w.y)*(fract(sd*7.9)*2.0-1.0)));",   /* a knobbly round outline, turning with the lump (a drop is round) */
"  float cov=clamp(edge-l+0.5,0.0,1.0)*min(1.0,px*1.3);",
"  #ifdef LUMP_DEPTH",
"  if(cov<0.5||vC.a<0.02) discard; float a=vC.a;",
"  #else",
"  float a=vC.a*cov; if(a<0.01) discard;",
"  #endif",
"  vec2 q=d/max(edge,0.6); float z=sqrt(max(0.0,1.0-min(1.0,dot(q,q))));",
"  vec2 b=vec2(sin(q.x*5.1+sd*13.0)+0.6*sin(q.y*8.3+sd*5.0),sin(q.y*4.7+sd*7.0)+0.6*sin(q.x*7.9+sd*11.0))*0.16*(1.0-kind);",   /* knobs and facets of a crumbling lump */
"  vec3 n=normalize(vec3(q+b,z+0.15));",
"  #ifdef FAN_HI",
"  vec3 L=clamp(vL0+n.x*vLx+n.y*vLy+n.z*vLz,vG*uFl.x,vG*uFl.y);",
"  #else",
"  vec3 L=clamp(vL0+n.x*vLx+n.y*vLy+n.z*vLz,vG*0.30,vG*1.6);",
"  #endif",                                         /* the ground's own soil under the same lamps: a lit side and a dark side, never black, never glowing, whatever the venue */
"  vec3 col=vC.rgb*L*RECIPROCAL_PI*(kind>0.5?1.0:uGain)*(0.55+0.45*z);",                  /* a rough lump: its edge is in its own shade; uGain: the ground's own gain (the track shader brightens its dark albedo) */
"  #if NUM_DIR_LIGHTS > 0",
"  { vec3 h=normalize(directionalLights[0].direction+vec3(0.0,0.0,1.0)); col+=directionalLights[0].color*pow(max(0.0,dot(n,h)),kind>0.5?24.0:30.0)*(kind>0.5?0.20:0.07*vQ.z); }",   /* wet mud: the lamp's small hard glint; a drop of water: a brighter one */
"  #endif",
"  #if NUM_HEMI_LIGHTS > 0",
"  if(kind>0.5) col=mix(col,hemisphereLights[0].skyColor*RECIPROCAL_PI*0.9,0.45*pow(1.0-z,2.0));",   /* a drop of brown water: the sky on its rim */
"  #endif",
"  gl_FragColor=vec4(col,a);",
"  #include <tonemapping_fragment>",
"  #include <colorspace_fragment>",
"  #include <fog_fragment>",
"}"].join("\n");

/* the round pools of r3d-weather.js (PUD: mxVb), the same functions: a hash without sine, value noise and its push at the water's edge */
const WX_FN=[
"vec2 wxJit(vec2 p){ return vec2(sin(p.x*0.37+p.y*0.8+1.4*sin(p.y*0.21+1.0))*0.30+sin(p.x*1.7-p.y*1.3+2.1)*0.07+sin(p.x*4.3+p.y*3.1+0.7)*0.03,",
"  sin(p.x*0.41+p.y*0.9+1.6*sin(p.x*0.13+2.0))*0.30+sin(p.x*1.9-p.y*2.1+0.3)*0.07+sin(p.x*4.1+p.y*2.9+1.9)*0.03); }",
"float wxH(vec2 p){ p=fract(p*vec2(443.897,441.423)); p+=dot(p,p.yx+19.19); return fract((p.x+p.y)*p.x); }",
"float wxN(vec2 p){ vec2 i=floor(p), f=p-i, u=f*f*(3.0-2.0*f); float a=wxH(i), b=wxH(i+vec2(1.0,0.0)), c=wxH(i+vec2(0.0,1.0)), d=wxH(i+vec2(1.0,1.0)); return a+(b-a)*u.x+(c-a)*u.y+(a-b-c+d)*u.x*u.y; }"].join("\n");
const RING_VS=[
"attribute vec4 aR; attribute vec4 aW; attribute vec4 aF;",   /* aR = x y z t0; aW = the widest radius, life, strength, the slope's push on the pool field; aF = s, lat at the middle, cos / sin of the way along */
"uniform float uTime;",
"varying vec2 vXZ; varying vec4 vR; varying vec4 vF; varying vec2 vWp;",
"#include <common>",
"#include <fog_pars_vertex>",
"void main(){",
"  float age=uTime-aR.w, life=aW.y; vR=vec4(0.0); vF=aF; vXZ=vec2(0.0); vWp=vec2(0.0);",
"  if(age<0.0||age>=life){ gl_Position=vec4(0.0,0.0,2.0,1.0); return; }",
"  float t=age/life, rad=aW.x*(1.0-exp(-3.2*t))+0.04, ext=rad+0.14;",   /* the ring runs out fast and slows */
"  vec3 wp=vec3(aR.x+position.x*ext,aR.y,aR.z+position.z*ext);",
"  vXZ=position.xz*ext; vWp=wp.xz; vR=vec4(rad,t,aW.z,aW.w);",
"  vec4 mvPosition=modelViewMatrix*vec4(wp,1.0);",
"  gl_Position=projectionMatrix*mvPosition;",
"  #include <fog_vertex>",
"}"].join("\n");
const RING_FS=[
"uniform float uPk;",
"varying vec2 vXZ; varying vec4 vR; varying vec4 vF; varying vec2 vWp;",
"#include <common>",
"#include <fog_pars_fragment>",
"#include <lights_pars_begin>",
WX_FN,
"void main(){",
"  float rad=vR.x, t=vR.y, w=0.035+0.05*t, x=(length(vXZ)-rad)/w;",
"  float band=exp(-x*x)*(1.0-t)*(1.0-t)*vR.z; if(band<0.012) discard;",
"  vec2 tm=vec2(vF.x+vXZ.x*vF.z+vXZ.y*vF.w,vF.y-vXZ.x*vF.w+vXZ.y*vF.z), pj=wxJit(tm), P=vWp+pj.yx*0.6;",   /* the place in the track's metres, near enough round the middle */
"  float pw=(sin(vWp.x*1.7+2.3*sin(vWp.y*1.3+0.4))*sin(vWp.y*1.9+2.0*sin(vWp.x*1.1+1.1))+0.5*sin(vWp.x*5.3+vWp.y*3.7))*0.045;",
"  float fb=((wxN(P*0.30)-0.5)+(wxN(P*0.85+vec2(7.1,3.3))-0.5)*0.18-0.27)*2.2+pw*0.8+(wxN(vWp*3.1+vec2(2.3,8.1))-0.5)*0.30+uPk+vR.w;",
"  float a=band*smoothstep(-0.02,0.05,fb); if(a<0.012) discard;",   /* the ring runs over the water and stops at its edge */
"  vec3 sky=ambientLightColor;",
"  #if NUM_HEMI_LIGHTS > 0",
"  sky+=hemisphereLights[0].skyColor;",
"  #endif",
"  vec3 col=sky*RECIPROCAL_PI*(x>0.0?0.62:0.16);",   /* its crest catches the sky, the trough behind it is the dark of the muddy water */
"  gl_FragColor=vec4(col,a*0.55);",
"  #include <tonemapping_fragment>",
"  #include <colorspace_fragment>",
"  #include <fog_fragment>",
"}"].join("\n");

/* the same pool field on the CPU, in single precision where it matters (the hash: one rounding in another place is another pool) */
const f32=Math.fround, F443=f32(443.897), F441=f32(441.423), F19=f32(19.19);
function fr32(v){ v=f32(v); return f32(v-Math.floor(v)); }
function wxH(ix,iy){ let x=fr32(ix*F443), y=fr32(iy*F441); const d=f32(f32(x*f32(y+F19))+f32(y*f32(x+F19))); x=f32(x+d); y=f32(y+d); return fr32(f32(x+y)*x); }
function wxN(px,py){ px=f32(px); py=f32(py); const ix=Math.floor(px), iy=Math.floor(py), fx=px-ix, fy=py-iy, ux=fx*fx*(3-2*fx), uy=fy*fy*(3-2*fy);
  const a=wxH(ix,iy), b=wxH(ix+1,iy), c=wxH(ix,iy+1), d=wxH(ix+1,iy+1); return a+(b-a)*ux+(c-a)*uy+(a-b-c+d)*ux*uy; }

export function createRoost(K){
  const T=K.T, F=Object.assign({},FT[T.n]||FT.high), C=K.C, look=K.look||{}, stadium=!!K.stadium, rnd=K.rnd, gauss=K.gauss, gAt=K.gAt, MXC=GL.MXWar&&GL.MXWar.Course;
  const R={}, soil=K.soil||look.soil||"stadium-dirt", SF=SOILF[soil]||SOILF.dflt, WETK=clamp(+(K.WETK||0),0,1), SANDALL=soil==="sand";
  /* ================= THE LUMPS AND DROPS: one pool of points ================= */
  const NL=Math.max(64,F.n), lP=new Float32Array(NL*4), lV=new Float32Array(NL*4), lS=new Float32Array(NL*4), lK=new Float32Array(NL*4);
  for(let k=0;k<NL;k++){ lP[k*4+3]=-1e6; lS[k*4+2]=1; }
  const geo=new THREE.BufferGeometry();
  const aP=new THREE.BufferAttribute(lP,4).setUsage(THREE.DynamicDrawUsage), aV=new THREE.BufferAttribute(lV,4).setUsage(THREE.DynamicDrawUsage),
    aS=new THREE.BufferAttribute(lS,4).setUsage(THREE.DynamicDrawUsage), aK=new THREE.BufferAttribute(lK,4).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute("position",aP); geo.setAttribute("aP",aP); geo.setAttribute("aV",aV); geo.setAttribute("aS",aS); geo.setAttribute("aK",aK);   /* (position: the draw's count; the shader reads aP) */
  const G0=(T.cGain||1)*(stadium?(T.pbr?2.3:1.55):T.pbr?1.45*(1+0.45*WETK):1.45)*tune("gain");   /* (the phone's tiers in a stadium and on a wet day: against the ground right behind them the lumps were black shot, a tenth to a quarter of its light) */
  const mat=new THREE.ShaderMaterial({uniforms:THREE.UniformsUtils.merge([THREE.UniformsLib.lights,THREE.UniformsLib.fog,{uTime:{value:0},uH:{value:720},uMinPx:{value:F.minPx},uMaxPx:{value:F.maxPx},uCap:{value:0.045},uGain:{value:G0}}]),
    vertexShader:LUMP_VS,fragmentShader:LUMP_FS,lights:true,fog:true,transparent:true,depthWrite:!!T.depth,depthTest:true,defines:Object.assign({},T.depth?{LUMP_DEPTH:1}:{},T.pbr?{FAN_HI:1}:{}),
    /* (the crumb mask of r3d-spray.js: the colour blends, a render target's alpha becomes 1 - the lump's coverage, so the post chain's motion blur leaves the lumps alone) */
    blending:THREE.CustomBlending,blendSrc:THREE.SrcAlphaFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneMinusSrcAlphaFactor});
  if(T.pbr) mat.uniforms.uFl={value:stadium?new THREE.Vector2(0.48,1.4):new THREE.Vector2(0.30+0.16*WETK,1.6-0.2*WETK)};   /* (the phone's tiers) the darkest and the brightest side of a lump, against the light on the level ground */
  const pts=new THREE.Points(geo,mat); pts.frustumCulled=false; pts.renderOrder=3.6; pts.name="fx-fan";
  const _v2=new THREE.Vector2(); const targetH=r=>{ const rt=r.getRenderTarget(); return rt?rt.height:r.getDrawingBufferSize(_v2).y; };
  pts.onBeforeRender=function(r){ mat.blendDstAlpha=r.getRenderTarget()?THREE.OneMinusSrcAlphaFactor:THREE.OneFactor; mat.uniforms.uH.value=targetH(r); };
  K.grp.add(pts);
  let lNext=0, lFirst=-1, lNew=0, liveL=0, PSF=1, quiet=false;
  /* ================= THE RINGS on the water: flat quads, drawn only while one lives ================= */
  const PUD=clamp(+(look.puddles||look.rain||0),0,1), NR=PUD>0&&!stadium?Math.max(4,F.rings):0;
  let rg=null, rgeo=null, rmat=null, rR=null, rW=null, rF=null, aR=null, aW=null, aF=null, rNext=0, rFirst=-1, rNew=0, liveR=0;
  const PK=(0.85*PUD-0.85)*0.45+(0.88-0.9)*0.18;   /* (the pools' constant: mxVk, and mxVe with the cavity of the level ground) */
  if(NR>0){
    rR=new Float32Array(NR*4); rW=new Float32Array(NR*4); rF=new Float32Array(NR*4); for(let k=0;k<NR;k++){ rR[k*4+3]=-1e6; rW[k*4+1]=1; }
    rgeo=new THREE.InstancedBufferGeometry();
    rgeo.setAttribute("position",new THREE.BufferAttribute(new Float32Array([-1,0,-1, 1,0,-1, 1,0,1, -1,0,1]),3)); rgeo.setIndex([0,2,1, 0,3,2]);
    aR=new THREE.InstancedBufferAttribute(rR,4).setUsage(THREE.DynamicDrawUsage); aW=new THREE.InstancedBufferAttribute(rW,4).setUsage(THREE.DynamicDrawUsage); aF=new THREE.InstancedBufferAttribute(rF,4).setUsage(THREE.DynamicDrawUsage);
    rgeo.setAttribute("aR",aR); rgeo.setAttribute("aW",aW); rgeo.setAttribute("aF",aF); rgeo.instanceCount=NR;
    rmat=new THREE.ShaderMaterial({uniforms:THREE.UniformsUtils.merge([THREE.UniformsLib.lights,THREE.UniformsLib.fog,{uTime:{value:0},uPk:{value:PK}}]),vertexShader:RING_VS,fragmentShader:RING_FS,lights:true,fog:true,
      transparent:true,depthWrite:false,depthTest:true,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
    rg=new THREE.Mesh(rgeo,rmat); rg.frustumCulled=false; rg.renderOrder=1.5; rg.name="fx-water"; rg.visible=false; K.grp.add(rg);
  }
  /* the slots written since the last upload go up to the GPU: one or two ranges of the ring (fixed objects: nothing is made per frame). Several steps can run between two pictures:
     the pending stretch grows until three.js has sent it (onUploadCallback), never replaced by the last step's */
  const LA0={start:0,count:0}, LA1={start:0,count:0}, RB0={start:0,count:0}, RB1={start:0,count:0};
  function ranges(list,first,cnt,N,A0,A1){
    if(cnt>=N){ for(let i=0;i<list.length;i++){ list[i].clearUpdateRanges(); list[i].needsUpdate=true; } return; }
    const n0=Math.min(cnt,N-first), n1=cnt-n0; A0.start=first*4; A0.count=n0*4; A1.start=0; A1.count=n1*4;
    for(let i=0;i<list.length;i++){ const a=list[i]; a.updateRanges.length=0; a.updateRanges.push(A0); if(n1>0) a.updateRanges.push(A1); a.needsUpdate=true; }
  }
  const LUP=[aP,aV,aS,aK], RUP=NR?[aR,aW,aF]:null;
  let lpF=0, lpN=0, rpF=0, rpN=0;   /* (the pending stretches: first slot, how many) */
  aP.onUploadCallback=function(){ lpN=0; }; if(NR) aR.onUploadCallback=function(){ rpN=0; };

  /* the ground where a lump comes down, from the thrower's own course frame (s0 < 0 = the flat pad at gy) */
  const GF={s0:-1,l0:0,cs:1,sn:0,x0:0,z0:0,gy:0}, FP={x:0,z:0,t:0,vy:0};
  function gf(s0,l0,th,x0,z0,gy){ GF.s0=s0; GF.l0=l0; GF.cs=Math.cos(th); GF.sn=Math.sin(th); GF.x0=x0; GF.z0=z0; GF.gy=gy; }
  /* one lump (kind 0) or drop (kind 1): thrown from (x, y, z) at (vx, vy, vz); d its diameter (m); reach = how far the air lets it run (m); col its linear colour; u = how long ago in this frame it left (0..1); lie = how long it lies (s) */
  function lump(x,y,z,vx,vy,vz,d,reach,col,u,lie,kind,wet){
    const k=lNext, o=k*4, sdt=K.sdt(), ago=(u||0)*sdt;
    if(K.now()-lP[o+3]<lV[o+3]-0.3) return;   /* (the pool is full: the oldest is still in the air; the new one is not thrown rather than the old one vanishing) */
    lNext=(lNext+1)%NL;
    if(lFirst<0) lFirst=k; lNew++;
    const kd=dragFor(Math.sqrt(vx*vx+vz*vz),reach), rad=d*0.5;
    fallPoint(x,y,z,vx,vy,vz,kd,GF.gy,FP);
    const gG=gAt(GF.s0,GF.l0,GF.cs,GF.sn,GF.x0,GF.z0,GF.gy,FP.x,FP.z)+rad*0.5;
    if(Math.abs(gG-GF.gy)>0.04) fallPoint(x,y,z,vx,vy,vz,kd,gG,FP);
    lP[o]=x; lP[o+1]=y; lP[o+2]=z; lP[o+3]=K.now()+sdt-ago;
    lV[o]=vx; lV[o+1]=vy; lV[o+2]=vz; lV[o+3]=kind?FP.t+0.12:FP.t+0.7*Math.abs(FP.vy)/9.81+0.08+lie;
    lS[o]=gG; lS[o+1]=rad; lS[o+2]=kd; lS[o+3]=rnd();
    const m=0.82+0.3*rnd(); lK[o]=col[0]*m; lK[o+1]=col[1]*m; lK[o+2]=col[2]*m; lK[o+3]=(kind?2:0)+Math.min(0.99,wet);
  }
  /* sizes, in metres of diameter: the fan's lumps 1 to 5 cm (median 1.9 cm, bigger in loam and clay, smaller in sand and on hard ground); a drop of water 3 to 9 mm */
  const lumpD=k=>Math.min(0.05,Math.max(0.008,0.019*Math.exp(0.42*gauss())*SF.sz*(k||1)*(1+0.25*WETK)));
  const dropD=()=>0.003+0.006*rnd()*rnd();
  /* the colour of a lump: the moist soil under the crust (r3d-fx.js CRC: the ground's own albedo), darker than the dry top; a wet day darker still */
  const WD=F.fl?1+0.25*WETK:1-0.15*WETK;   /* (the phone's tiers: wet mud in the air is brown with a shine, not black, beside a ground that mirrors the sky) */
  const lumpC=soilk=>{ const r=rnd(), c=soilk<1?K.CRW:K.CRC, s=r<0.55?c.wet:r<0.9?c.mid:c.dry; LC[0]=s[0]*WD; LC[1]=s[1]*WD; LC[2]=s[2]*WD; return LC; }, LC=[0,0,0];
  const WATC=[K.CRC.wet[0]*1.35+0.03,K.CRC.wet[1]*1.3+0.03,K.CRC.wet[2]*1.2+0.035];   /* the brown water of a track's pool: the soil in it, a little of the sky */

  /* the riders' own memory (the throw's remainder, the water) */
  const M=[];
  function mOf(i){ let m=M[i]; if(!m){ m={fA:0,wA0:0,wA1:0,in0:false,in1:false,rt0:9,rt1:9,lev:1,levT:-9}; M[i]=m; } return m; }
  const VX={x:0,y:0,z:0};
  /* the throw off the rear tyre: slip = the fastest a lump leaves the knobs (m/s), f = this lump's share of it, el0 / elR = its angle up (radians: from, spread), W = the fan's width,
     turn = its turn to the outside */
  function throwV(cth,sth,slip,f,el0,elR,W,turn){
    const el=el0+elR*Math.pow(rnd(),1.8), S=slip*f, hb=S*Math.cos(el), az=turn+(rnd()+rnd()-1)*W*0.5, ca=Math.cos(az), sa=Math.sin(az);
    VX.x=hb*(-cth*ca-sth*sa); VX.z=hb*(-sth*ca+cth*sa); VX.y=S*Math.sin(el); return VX;
  }
  /* most of the soil leaves slowly and falls within a metre or two (the body at the tyre), a few lumps fly the whole way (its torn end): the share of the fastest speed, median 0.5 */
  const sf=()=>0.18+0.92*Math.pow(rnd(),1.5);

  /* ---------------- THE FAN, every frame for a rider on the ground (r3d-fx.js FX.rider) ----------------
     pw = his power (wheelspin), bm = the berm, sand = the sand under him, cruise = his speed (0..1 at 18 m/s), off = 0 on the start's metal grate, imp = how much the picture cares (camera rank,
     the person, the red plate), ls = how much of the start pad is under him, soilk < 1 on the watered soil of an outdoor start straight */
  R.fan=function(st,dt,cth,sth,gR,s0R,pw,bm,sand,cruise,off,imp,ls,soilk){
    if(!(dt>0)) return;
    const m=mOf(st.i), v=st.v||0, acc=st.acc||0, sk=SANDALL?1:clamp(sand,0,1), sgn=st.k>0?1:-1, rx=-sth, rz=cth;
    if(PUD>0&&!st.onStart&&v>2.5&&NL) water(st,m,dt,cth,sth,v,imp);
    /* how hard the tyre digs: the gas read raw (it bites the moment it opens and stops at once when it shuts; pw, the effects' smoothed power, lags a tenth of a second), the berm while he
       holds the throttle, sand at any speed on the gas */
    const gas=acc>0.25, hold=acc>-0.6, pr=clamp(acc/3.2,0,1.4)*(1.05-0.85*clamp(v/16,0,1));
    let dig=0;
    if(ls>0.02) dig=off*(0.72+0.28*ls);   /* the start: every tyre digs (off: nothing on the metal grate) */
    else dig=clamp(Math.max(gas?Math.max(pw,pr)*1.05:0,hold?bm*0.8:0)+(hold?0.42*sk*cruise:0)-0.07,0,1);
    if(F.fl&&!(ls>0.02)&&acc>-0.4&&v>4) dig=Math.max(dig,F.fl*cruise);
    if(dig<=0.01){ m.fA=0; return; }
    const wall=ls>0.02, len=SF.len*(1-0.18*WETK), rate=wall?tune("wall")*tune("fan")*F.rate*SF.n*420*dig:tune("fan")*F.rate*SF.n*(90+1600*Math.pow(dig,1.25)+240*bm)*(1+0.3*WETK);   /* (the start: 22 to 40 fans share the pool, about 260 lumps a second each on the Fire TV) */
    m.fA+=rate*dt*PSF*imp; let n=m.fA|0; m.fA-=n; if(n>40) n=40;
    if(n<=0) return;
    /* the slip speed, its angle up, the fan's width and its turn to the outside; how far the air lets the lumps run (2 to 5 m) */
    const slip=(wall?12+5*ls:5+15*dig)*len, el0=wall?0.34:0.05+SF.el, elR=wall?0.46:0.42+0.5*SF.el, W=wall?0.55:0.35+0.35*dig, turn=-sgn*bm*0.55, reach0=(wall?5.5:2.2+3.2*dig)*len;
    gf(s0R,st.lat,st.th,st.x-cth*0.8,st.z-sth*0.8,gR-0.03);
    const out=-sgn*bm*0.08;   /* (the back end slides out in a berm: the dirt leaves a little to the outside) */
    while(n-->0){
      const u=rnd(), f=sf(), V=throwV(cth,sth,slip,f,el0,elR,W,turn), back=0.8+0.16*rnd()+v*dt*u, side=(rnd()-0.5)*0.14+out;
      lump(st.x-cth*back+rx*side,gR+0.02+0.17*Math.pow(rnd(),1.5),st.z-sth*back+rz*side,V.x,V.y,V.z,lumpD(1),reach0*f*(0.85+0.3*rnd()),lumpC(soilk),u,0.05+0.15*rnd(),0,WETK);
    }
  };

  /* ---------------- LANDING: a ring of lumps thrown low to both sides of each wheel (st.impact, m/s) ---------------- */
  R.land=function(st,cth,sth){
    const im=st.impact||0; if(im<1.6||!NL) return;
    const rx=-sth, rz=cth, v=st.v||0, nT=Math.round((10+11*Math.min(im,9))*F.rate*tune("fan")*Math.max(0.35,PSF));
    for(let w=0;w<2;w++){
      const off=w?0.72:-0.72, px=st.x+cth*off, pz=st.z+sth*off, gy=(w?st.tF:st.tR)+0.03, n=Math.round(nT*(w?0.42:0.58)), s0=st.onStart?-1:st.s+off;
      gf(s0,st.lat,st.th,px,pz,gy-0.03);
      for(let k=0;k<n;k++){
        const sd=k&1?1:-1, a=sd*1.5708+(rnd()-0.5)*1.3, sp=(1.1+0.32*Math.min(im,9))*(0.55+0.8*rnd()), ca=Math.cos(a), sa=Math.sin(a), fw=v*(0.22+0.18*rnd());
        lump(px+rx*sd*0.12,gy+0.02,pz+rz*sd*0.12,cth*(sp*ca+fw)+rx*sp*sa,0.5+1.3*rnd()+0.06*im,sth*(sp*ca+fw)+rz*sp*sa,lumpD(1),1.6+1.4*rnd(),lumpC(1),rnd()*0.5,0.15+0.35*rnd(),0,WETK);
      }
    }
  };
  /* ---------------- TAKE-OFF: the rear tyre's last push throws a handful back off the lip ---------------- */
  R.lip=function(st,cth,sth){
    if(!NL) return;
    const v=st.v||0, g=st.tR+0.05, px=st.x-cth*0.8, pz=st.z-sth*0.8, s0=st.onStart?-1:st.s-0.8, n=Math.round((18+1.6*v)*F.rate*tune("fan")*Math.max(0.35,PSF));
    gf(s0,st.lat,st.th,px,pz,g-0.05);
    for(let k=0;k<n;k++){ const V=throwV(cth,sth,10,0.4+0.6*rnd(),-0.08,0.5,0.6,0); lump(px+(-sth)*(rnd()-0.5)*0.16,g+0.04+0.1*rnd(),pz+cth*(rnd()-0.5)*0.16,V.x,V.y+0.6,V.z,lumpD(1),1.8+1.6*rnd(),lumpC(1),rnd(),0.12+0.3*rnd(),0,WETK); }
  };

  /* ---------------- WATER: a wheel in one of the round pools throws a sheet of brown water to both sides; rings run over the pool ---------------- */
  const J={x:0,y:0};
  function jit(s,l){ J.x=Math.sin(s*0.37+l*0.8+1.4*Math.sin(l*0.21+1.0))*0.30+Math.sin(s*1.7-l*1.3+2.1)*0.07+Math.sin(s*4.3+l*3.1+0.7)*0.03;
    J.y=Math.sin(s*0.41+l*0.9+1.6*Math.sin(s*0.13+2.0))*0.30+Math.sin(s*1.9-l*2.1+0.3)*0.07+Math.sin(s*4.1+l*2.9+1.9)*0.03; }
  /* the pool field at (x, z) (s, lat: the track's metres there): > 0 = water. lev = how level the ground is (r3d-weather.js mxLev) */
  function poolF(x,z,s,l,lev){
    jit(s,l); const px=x+J.y*0.6, pz=z+J.x*0.6;
    const pw=(Math.sin(x*1.7+2.3*Math.sin(z*1.3+0.4))*Math.sin(z*1.9+2.0*Math.sin(x*1.1+1.1))+0.5*Math.sin(x*5.3+z*3.7))*0.045;
    return ((wxN(px*0.30,pz*0.30)-0.5)+(wxN(px*0.85+7.1,pz*0.85+3.3)-0.5)*0.18-0.27)*2.2+pw*0.8+(wxN(x*3.1+2.3,z*3.1+8.1)-0.5)*0.30+PK-(1-lev)*1.6;
  }
  const sstep=(a,b,x)=>{ const t=clamp((x-a)/(b-a),0,1); return t*t*(3-2*t); };
  function levelAt(s,l){   /* how level the ground is there: water lies under 8 degrees, none past 17 */
    if(!MXC||!C) return 1; const h=0.6, gs=(MXC.ground(C,s+h,l)-MXC.ground(C,s-h,l))/(2*h), gl=(MXC.ground(C,s,l+h)-MXC.ground(C,s,l-h))/(2*h);
    return sstep(0.958,0.991,1/Math.sqrt(1+gs*gs+gl*gl));
  }
  function water(st,m,dt,cth,sth,v,imp){
    for(let w=0;w<2;w++){
      const off=w?0.72:-0.72, x=st.x+cth*off, z=st.z+sth*off, s=MXC&&C?MXC.wrap(C,st.s+off):st.s+off, l=st.lat;
      let f=poolF(x,z,s,l,1), inW=false;
      if(f>0.02){ if(Math.abs(st.s-m.levT)>1.5){ m.lev=levelAt(s,l); m.levT=st.s; } f-=(1-m.lev)*1.6; inW=f>0.02; }
      const was=w?m.in1:m.in0; if(w) m.in1=inW; else m.in0=inW;
      if(!inW) continue;
      const gy=(w?st.tF:st.tR)+0.02, spd=clamp(v/12,0.3,1.4);
      /* the rings: one as the wheel goes in, then one every 0.3 s while it rolls through */
      if(NR){ const rt=(w?m.rt1:m.rt0)+dt; if(!was||rt>0.3){ ring(x,gy,z,s,l,st.th,0.6+0.5*spd+0.3*rnd(),1.0+0.4*rnd(),0.6+0.3*Math.min(1,spd),-(1-m.lev)*1.6); if(w) m.rt1=0; else m.rt0=0; } else if(w) m.rt1=rt; else m.rt0=rt; }
      /* the sheet: drops to both sides, a little ahead off the front wheel (the bow), back off the rear */
      const kA=(220+90*v)*tune("water")*F.rate*dt*PSF*imp; let n; if(w){ m.wA1+=kA; n=m.wA1|0; m.wA1-=n; } else { m.wA0+=kA; n=m.wA0|0; m.wA0-=n; } if(n>30) n=30;
      if(n<=0) continue;
      gf(-1,0,st.th,x,z,gy-0.02);
      const rx=-sth, rz=cth;
      while(n-->0){
        const u=rnd(), sd=n&1?1:-1, lat=(1.0+2.6*rnd())*spd*sd, up=3.2+2.6*rnd()*Math.min(1.2,spd), al=w?v*(0.08+0.22*rnd()):-(0.6+2.4*rnd())*spd, bk=v*dt*u;
        lump(x-cth*bk+rx*sd*0.1,gy+0.03+0.08*rnd(),z-sth*bk+rz*sd*0.1,cth*al+rx*lat,up,sth*al+rz*lat,dropD(),1.3+1.4*rnd(),WATC,u,0,1,0.9);
      }
    }
  }
  function ring(x,y,z,s,l,th,R0,life,str,lev){
    const k=rNext; rNext=(rNext+1)%NR; const o=k*4; if(rFirst<0) rFirst=k; rNew++;
    rR[o]=x; rR[o+1]=y; rR[o+2]=z; rR[o+3]=K.now()+K.sdt(); rW[o]=R0; rW[o+1]=life; rW[o+2]=str; rW[o+3]=lev; rF[o]=s; rF[o+1]=l; rF[o+2]=Math.cos(th); rF[o+3]=Math.sin(th);
  }

  /* ---------------- the step: the clock, the new slots up to the GPU, the live counts and next frame's regulator (bd = the effects' budget) ---------------- */
  R.step=function(simT,bd){
    mat.uniforms.uTime.value=simT; if(rmat) rmat.uniforms.uTime.value=simT;
    if(lNew>0){ if(lpN===0) lpF=lFirst; lpN=Math.min(NL,lpN+lNew); ranges(LUP,lpF,lpN,NL,LA0,LA1); lNew=0; lFirst=-1; }
    if(rNew>0){ if(rpN===0) rpF=rFirst; rpN=Math.min(NR,rpN+rNew); ranges(RUP,rpF,rpN,NR,RB0,RB1); rNew=0; rFirst=-1; }
    let n=0; for(let k=0;k<NL;k++){ const o=k*4; if(simT-lP[o+3]<lV[o+3]) n++; } liveL=n;
    let r=0; for(let k=0;k<NR;k++){ const o=k*4; if(simT-rR[o+3]<rW[o+1]) r++; } liveR=r;
    PSF=clamp(1.6*(1-liveL/NL),0.06,1)*(bd==null?1:bd);
    pts.visible=!quiet&&liveL>0; if(rg) rg.visible=!quiet&&liveR>0;   /* (no draw call while nothing flies) */
  };
  R.quiet=function(on){ quiet=!!on; if(on){ pts.visible=false; if(rg) rg.visible=false; } };
  R.gain=function(k){ mat.uniforms.uGain.value=G0*k; };   /* (r3d-fx.js: the ground's light outdoors) */
  R.stats=function(){ return {fan:liveL,fanPool:NL,rings:liveR,ringPool:NR,fanReg:+PSF.toFixed(2),soil:soil,pud:PUD}; };
  R.hash=function(){ let a=0; for(let k=0;k<NL*4;k++) a+=(lP[k]>-1e5?lP[k]:0)*(1+(k%5))+lV[k]*(1+(k%3))+lS[k]; return {fan:+a.toFixed(3),live:liveL,rings:liveR}; };
  /* tests: the pool field and whether a point is in the water */
  R.pool=function(x,z,s,l){ return PUD>0?poolF(x,z,s,l,levelAt(s,l)):-9; };
  R.dispose=function(){ geo.dispose(); mat.dispose(); if(rg){ rgeo.dispose(); rmat.dispose(); } };
  R.points=pts; R.rings=rg;
  return R;
}
