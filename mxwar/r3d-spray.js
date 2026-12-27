/* MOTOCROSS WAR 3D — THE CRUMBS OF THE FLYING DIRT (owner: fx; r3d-fx.js throws them, this file draws them and holds their physics).
   Number 9 of the art director's list ("flying dirt is torn cardboard": flat, light, ragged pieces of one colour) answered here:
   - A CRUMB IS A LUMP: a round, slightly knobbly outline (never a star, a leaf or a torn card), drawn as a small ball of soil lit by the scene's OWN lights on
     its own surface: the side toward the sun or the lamps is lit, the side away from them is in shade, the edge is darker (a rough lump), so every crumb has
     a light and a dark side whatever the light of the place. Its colour is the venue's moist soil (the ground's own albedo, a little darker: wet inside).
     Wet days give it a small hard glint of the lamp. NO streak and no blur: the picture stays crystal clear.
   - ITS FLIGHT (all on the graphics chip, written once when it is thrown, no work per frame on the CPU):
       p(t) = p0 + v0 (1 - e^(-k t)) / k - g t^2 / 2
     the air takes the speed it was thrown with (k from its size and how far it may reach: fine crumbs stop after 2 to 4 m, lumps 4 to 6 m, clods 5 to 8 m)
     and gravity pulls with its full 9.81 (a crumb never floats down like a feather: nothing hangs in the air but dust). It comes down where the dirt is
     (the thrower measures the ground at the point it will reach: aS.x), bounces ONCE, dull (a fifth to a third of its fall back up, half its run lost),
     lies, and sinks into the dirt in its last 0.35 s.
   - SIZES (crumbDiam): lumps of 1 to 5 cm, nine in ten under 3 cm (log-normal, median 1.7 cm); fine crumbs of 3 to 9 mm (a fine dark spray); a crumb never
     shrinks under about a pixel and a half (a sub-pixel crumb is a faint dot of its own darkness, it never shimmers) and never grows into a blob near the lens.
   Attributes: aP = x0 y0 z0 t0; aV = vx vy vz life; aS = the ground's height where it comes down (its centre's height on touching), radius (m), drag k (1/s), seed;
   aK = r g b (linear albedo), wet 0..1. */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;

export const CRUMB_VS=[
"attribute vec4 aP; attribute vec4 aV; attribute vec4 aS; attribute vec4 aK;",
"uniform float uTime; uniform float uH; uniform float uMinPx; uniform float uMaxPx;",
"varying vec2 vUv; varying vec3 vCol; varying float vA; varying float vSeed; varying float vWet; varying vec2 vRot;",
"#include <common>",
"#include <fog_pars_vertex>",
"void main(){",
"  vUv=position.xy*1.3; vCol=aK.rgb; vA=0.0; vSeed=aS.w; vWet=aK.w; vRot=vec2(1.0,0.0);",
"  float age=uTime-aP.w, life=aV.w;",
"  if(age<0.0||age>=life){ gl_Position=vec4(0.0,0.0,2.0,1.0); return; }",
"  float k=max(aS.z,0.05), dy=aP.y-aS.x, vy=aV.y;",
   /* when it reaches the dirt: y0 + vy (1 - e^-kt) / k - g t^2 / 2 = the ground (Newton from the fall without air, which comes later: it converges from above) */
"  float t1=(max(vy,0.0)+sqrt(max(0.0,vy*vy+19.62*max(dy,0.0))))/9.81+0.02;",
"  for(int i=0;i<5;i++){ float e0=exp(-k*t1); float f=dy+vy*(1.0-e0)/k-4.905*t1*t1; float d=min(vy*e0-9.81*t1,-0.05); t1=max(0.0,t1-f/d); }",
"  float ta=min(age,t1), e=exp(-k*ta);",
"  vec3 p=aP.xyz+aV.xyz*((1.0-e)/k); p.y-=4.905*ta*ta;",
"  float spin=ta, sink=1.0;",
"  if(age>t1){",
"    vec3 v1=aV.xyz*e; v1.y-=9.81*t1;",                                       /* its speed as it hits the dirt */
"    float rs=0.18+0.16*fract(aS.w*7.31), fr=0.35+0.25*fract(aS.w*3.17);",    /* dirt on dirt: a dull bounce, half its run gone */
"    float vb=max(0.0,-v1.y)*rs, t2=2.0*vb/9.81, a2=min(age-t1,t2), e2=exp(-k*a2);",
"    p.xz+=v1.xz*fr*((1.0-e2)/k); p.y+=max(0.0,vb*a2-4.905*a2*a2);",
"    spin+=a2*0.6;",
"    sink=1.0-smoothstep(life-0.35,life,age);",                                /* it lies, then sinks into the dirt */
"  }",
"  vec4 mvPosition=modelViewMatrix*vec4(p,1.0);",
"  float depth=-mvPosition.z;",
"  if(depth<0.2){ gl_Position=vec4(0.0,0.0,2.0,1.0); return; }",
"  float ppm=uH*0.5*projectionMatrix[1][1]/depth, px=aS.y*ppm*sink;",       /* its radius in pixels */
"  float alpha=smoothstep(0.0,0.012,age)*smoothstep(0.35,0.9,depth);",       /* (never on the lens) */
"  if(px<uMinPx){ alpha*=max(0.2,px/uMinPx); px=uMinPx; }",                 /* under a pixel: a faint dot of its own darkness */
"  px=min(px,uMaxPx);",
"  float ang=aS.w*6.2832+spin*(5.0+9.0*fract(aS.w*5.3))*(fract(aS.w*9.1)>0.5?1.0:-1.0);",   /* it tumbles while it flies */
"  vRot=vec2(cos(ang),sin(ang));",
"  vec2 c=position.xy*1.3, off=vec2(vRot.x*c.x-vRot.y*c.y,vRot.y*c.x+vRot.x*c.y)*px;",
"  vec4 cp=projectionMatrix*mvPosition;",
"  cp.xy+=off*(2.0/uH)*vec2(projectionMatrix[0][0]/projectionMatrix[1][1],1.0)*cp.w;",
"  gl_Position=cp; vA=alpha;",
"  #include <fog_vertex>",
"}"].join("\n");

export const CRUMB_FS=[
"uniform float uGain;",
"varying vec2 vUv; varying vec3 vCol; varying float vA; varying float vSeed; varying float vWet; varying vec2 vRot;",
"#include <common>",
"#include <fog_pars_fragment>",
"#include <lights_pars_begin>",
"void main(){",
"  vec2 q=vUv; float an=atan(q.y,q.x+1e-5);",
"  float edge=1.0+0.10*sin(an*3.0+vSeed*41.0)+0.06*sin(an*5.0+vSeed*17.0)+0.035*sin(an*8.0+vSeed*23.0);",   /* a knobbly round outline (it turns with the lump) */
"  float r=length(q)/edge;",
"  #ifdef SPK_DEPTH",
"  if(r>1.0||vA<0.01) discard; float a=vA;",
"  #else",
"  float a=vA*(1.0-smoothstep(0.86,1.05,r)); if(a<0.004) discard;",
"  #endif",
"  vec2 qs=vec2(vRot.x*q.x-vRot.y*q.y,vRot.y*q.x+vRot.x*q.y)/edge;",                      /* on the screen: view x right, y up */
"  float z=sqrt(max(0.0,1.0-min(1.0,dot(qs,qs))));",
"  vec2 b=vec2(sin(q.x*5.1+vSeed*13.0)+0.6*sin(q.y*8.3+vSeed*5.0),sin(q.y*4.7+vSeed*7.0)+0.6*sin(q.x*7.9+vSeed*11.0))*0.2;",   /* knobs and facets of a crumbling lump */
"  b=vec2(vRot.x*b.x-vRot.y*b.y,vRot.y*b.x+vRot.x*b.y);",
"  vec3 n=normalize(vec3(qs+b,z+0.12));",
"  vec3 L=ambientLightColor;",
"  #if NUM_HEMI_LIGHTS > 0",
"  for(int i=0;i<NUM_HEMI_LIGHTS;i++) L+=getHemisphereLightIrradiance(hemisphereLights[i],n);",
"  #endif",
"  #if NUM_DIR_LIGHTS > 0",
"  for(int i=0;i<NUM_DIR_LIGHTS;i++) L+=directionalLights[i].color*max(0.0,dot(n,directionalLights[i].direction));",
"  #endif",
"  vec3 col=vCol*L*RECIPROCAL_PI*uGain*(0.58+0.42*z);",                      /* a rough lump: its edge is in its own shade */
"  #if NUM_DIR_LIGHTS > 0",
"  if(vWet>0.02){ vec3 h=normalize(directionalLights[0].direction+vec3(0.0,0.0,1.0)); col+=directionalLights[0].color*vWet*0.07*pow(max(0.0,dot(n,h)),30.0); }",   /* wet mud: the lamp's small hard glint */
"  #endif",
"  gl_FragColor=vec4(col,a);",
"  #include <tonemapping_fragment>",
"  #include <colorspace_fragment>",
"  #include <fog_fragment>",
"}"].join("\n");

/* the crumbs' material: lit by the scene (lights: true), fog; depth = their cores write depth (the depth of field keeps a crumb sharp at its own distance) */
export function crumbMaterial(T){
  return new THREE.ShaderMaterial({uniforms:THREE.UniformsUtils.merge([THREE.UniformsLib.lights,THREE.UniformsLib.fog,{uTime:{value:0},uH:{value:720},uMinPx:{value:T.minPx||0.6},uMaxPx:{value:T.maxPx||10},uGain:{value:T.cGain||1}}]),
    vertexShader:CRUMB_VS,fragmentShader:CRUMB_FS,lights:true,fog:true,transparent:true,depthWrite:!!T.depth,depthTest:true,defines:T.depth?{SPK_DEPTH:1}:{},
    /* (the crumb mask, as before: the colour blends, a render target's alpha becomes 1 - the crumb's coverage, so the post chain's motion blur leaves the crumbs alone) */
    blending:THREE.CustomBlending,blendSrc:THREE.SrcAlphaFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneMinusSrcAlphaFactor});
}

/* sizes, in metres of DIAMETER. r = the effects' seeded generator, g = its unit normal. A lump: 1 to 5 cm, nine in ten under 3 cm (median 1.7 cm); a fine crumb: 3 to 9 mm */
export function lumpDiam(r,g,k){ const d=0.017*Math.exp(0.443*g()); return Math.min(0.05*(k||1),Math.max(0.010,d*(k||1))); }
export function fineDiam(r){ return 0.003+0.006*r()*r(); }
/* the drag that lets a crumb thrown at speed vh (m/s, along the ground) reach about `reach` metres before the air has taken its speed */
export function dragFor(vh,reach){ return Math.max(0.6,vh/Math.max(0.4,reach)); }
/* where and when a crumb thrown from (x, y, z) at (vx, vy, vz) with drag k comes down on a ground at height gy: the same landing time as the shader (Newton on
   gy = y + vy (1 - e^-kt) / k - g t^2 / 2), its point there (the thrower measures the ground at it) and its fall speed. o.x, o.z = the point, o.t = when, o.vy = its vertical speed then */
export function fallPoint(x,y,z,vx,vy,vz,k,gy,o){
  const dy=y-gy; let t=(Math.max(vy,0)+Math.sqrt(Math.max(0,vy*vy+19.62*Math.max(0,dy))))/9.81+0.02;
  for(let i=0;i<5;i++){ const e0=Math.exp(-k*t), f=dy+vy*(1-e0)/k-4.905*t*t, d=Math.min(vy*e0-9.81*t,-0.05); t=Math.max(0,t-f/d); }
  const e=Math.exp(-k*t), f=(1-e)/k;
  o.x=x+vx*f; o.z=z+vz*f; o.t=t; o.vy=vy*e-9.81*t; return o;
}
