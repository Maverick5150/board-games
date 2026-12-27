/* MOTOCROSS WAR 3D - THE DAY SKY (number 30 E). A plain blue gradient is what a game's sky looks like; a TV camera's sky has a pale hazy foot, light round the sun, thin high streaks and, on most days,
   a few low flat-bottomed clouds that drift very slowly. One patch of the sky dome's own material (no new draw call, no new texture): the gradient stays, the pixel shader lays over it
   (1) the sun's own light, wide and warm, (2) a hazy foot, (3) cirrus: long thin streaks high up, (4) cumulus: low, lit from the sun's side, dark and flat underneath, fading into the haze at the horizon.
   The sprite clouds of r3d-outdoor.js (venues with clouds 1..3) stay in front of it. Fragment shader only, 4 hashed noise reads a layer, no derivatives; nothing is allocated per frame. Reduced motion: it stands still. */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;
function stillWorld(){ try{ const d=document.documentElement, B=(typeof window!=="undefined")&&window.BGUI; return d.getAttribute("data-effects")==="reduced"||d.getAttribute("data-motion")==="reduce"||!!(B&&B.reducedMotion&&B.reducedMotion()); }catch(e){ return false; } }

const NOISE=`float h2(vec2 p){ p=fract(p*vec2(0.1031,0.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h2(i),h2(i+vec2(1.0,0.0)),f.x),mix(h2(i+vec2(0.0,1.0)),h2(i+vec2(1.0,1.0)),f.x),f.y); }
float fb4(vec2 p){ float a=0.5, s=0.0; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.03+vec2(1.7,9.2); a*=0.5; } return s; }`;

/* sky: the dome mesh (MeshBasicMaterial with vertex colours); o: {sun: [x,y,z] (any length), cloud: 0..3 (the venue's clouds), haze: 0..1, hor: [r,g,b] linear (the horizon's colour), seed, still} */
export function skyShade(sky,o){
  const m=sky.material, s=o.sun, l=Math.hypot(s[0],s[1],s[2])||1, c=o.cloud|0, hz=o.haze==null?0.4:o.haze, hor=o.hor||[0.7,0.78,0.85];
  const U={uSun:{value:new THREE.Vector3(s[0]/l,s[1]/l,s[2]/l)},uT:{value:0},uCu:{value:[0.30,0.42,0.58,0.78][Math.max(0,Math.min(3,c))]},uCi:{value:0.62},uHz:{value:hz},uHor:{value:new THREE.Vector3(hor[0],hor[1],hor[2])},uSd:{value:(o.seed||1)*7.31%53.0}};
  m.onBeforeCompile=sh=>{ Object.assign(sh.uniforms,U);
    sh.vertexShader=sh.vertexShader.replace("#include <common>","#include <common>\nvarying vec3 vSd;").replace("#include <begin_vertex>","#include <begin_vertex>\nvSd=position;");
    sh.fragmentShader=sh.fragmentShader.replace("#include <common>",`#include <common>
varying vec3 vSd; uniform vec3 uSun; uniform float uT; uniform float uCu; uniform float uCi; uniform float uHz; uniform vec3 uHor; uniform float uSd;
${NOISE}`).replace("#include <color_fragment>",`#include <color_fragment>
{ vec3 d=normalize(vSd); float el=max(d.y,0.0), sd=max(dot(d,uSun),0.0);
  vec3 base=diffuseColor.rgb;
  /* the foot: the air is thicker and paler along the ground, more so toward the sun */
  float foot=exp(-el*5.5); base=mix(base,uHor*(1.0+0.35*pow(sd,3.0)),clamp(foot*(0.30+0.55*uHz),0.0,0.85));
  /* the sun's light on the air round it: wide and warm, a hot core */
  base+=vec3(1.0,0.80,0.52)*(0.10*pow(sd,5.0)+0.34*pow(sd,40.0))*(1.0-0.5*el)+vec3(1.0,0.93,0.80)*0.9*pow(sd,400.0);
  vec2 w=vec2(uT*0.0035,uT*0.0012);
  /* cirrus: long thin streaks, high up, stretched along the wind */
  if(el>0.03){ vec2 p=d.xz/(el+0.22); float ci=fb4(vec2(p.x*0.55+w.x*1.6,p.y*2.3)+uSd)*fb4(vec2(p.x*0.9-w.x,p.y*3.1+7.0)+uSd); ci=smoothstep(0.22,0.50,ci)*uCi*smoothstep(0.03,0.30,el);
    base=mix(base,vec3(1.05,1.03,1.00)*(0.92+0.5*pow(sd,4.0)),ci*0.42); }
  /* cumulus: low and lit from the sun's side, flat and grey-blue underneath, going to haze at the horizon */
  if(uCu>0.01&&el>0.015){ vec2 p=d.xz/(el+0.10)*0.62+w+uSd*0.3; float n=fb4(p*vec2(1.0,1.45)), n2=fb4(p*vec2(1.0,1.45)+vec2(0.11,0.07)*vec2(uSun.x,uSun.z)*3.0);
    float th=1.0-uCu*0.62, cov=smoothstep(th,th+0.13,n)*smoothstep(0.015,0.12,el);
    float lit=clamp(0.55+(n-n2)*5.5,0.0,1.0), top=clamp((n-th)*4.0,0.0,1.0);
    vec3 shade=vec3(0.50,0.57,0.68)*(0.78+0.3*uHz), sunl=vec3(1.18,1.14,1.06);
    vec3 cc=mix(shade,sunl,clamp(lit*0.85+top*0.25,0.0,1.0)); cc=mix(cc,uHor*1.05,clamp(foot*0.9,0.0,0.85));
    base=mix(base,cc,cov*0.92); }
  diffuseColor.rgb=base; }`);
  };
  m.customProgramCacheKey=()=>"mx-sky30e"; m.needsUpdate=true;
  if(!(o.still!=null?o.still:stillWorld())){ let t0=-1; sky.onBeforeRender=()=>{ const t=performance.now()*0.001; if(t0<0) t0=t; U.uT.value=(t-t0)%3000; }; }
}
