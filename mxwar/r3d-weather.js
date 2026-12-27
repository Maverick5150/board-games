/* MOTOCROSS WAR 3D - THE WET DAY (weather team). Rain you can see: water that lies in the ruts and hollows of the dirt and shows the sky upside down, and the rain itself.
   (1) PUDDLES: a patch for the dirt's pixel shader (r3d-track.js calls trackU / trackFs, three lines). Where the dirt is low (hollows of the relief, the floor of a rut, the foot of a jump) it holds water: a sharp,
       irregular edge, a dark wet rim, and inside it the SKY'S OWN PICTURE (the cloud panorama of the round's mood, r3d-sky.js) seen upside down: weak looking down at it, strong at a flat angle, and where the gap in the
       clouds is, a bright vertical path of glitter. No extra mesh, no extra pass, no extra texture but the sky's: it works on the Fire TV's plain material as well as on the phone's.
   (2) RAIN: one draw call of slanted streaks, drawn in screen space (a vertex shader that moves them with the clock, nothing allocated per frame), near ones longer and fainter far ones shorter; r3d-fx.js adds the
       mesh to its group (two lines). Only on a round whose mood says it rains (M.rain).
   The model never reads any of this: pictures only. */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
import {panoTex} from "./r3d-sky.js";
import {moodOf} from "./r3d-mood.js";
const THREE=THREE_NS;

const lin=h=>new THREE.Color(h);   /* (hex -> linear: three.js converts) */
function sunDir(M,stadium){
  let x,y,z; const el=(M.elDeg||20)*Math.PI/180, az=(M.azDeg||0)*Math.PI/180;
  if(stadium){ const a=Math.atan2(36,-78)+az; x=Math.cos(el)*Math.cos(a); y=Math.sin(el); z=Math.cos(el)*Math.sin(a); }
  else { x=-160*Math.cos(az)-90*Math.sin(az); y=Math.tan(el)*183.6; z=90*Math.cos(az)-160*Math.sin(az); }
  const l=Math.hypot(x,y,z)||1; return new THREE.Vector3(x/l,y/l,z/l);
}

/* the uniforms of the dirt's material: the sky as the water sees it */
export function trackU(U,look,hi){
  let M; try{ M=moodOf(look); }catch(e){ return; } if(!M||!(look.puddles>0)) return;
  const stadium=!!M.stadium, EMPTY=new THREE.DataTexture(new Uint8Array([0,0,0,0]),1,1); EMPTY.needsUpdate=true;
  const top=lin(M.skyTop||M.top||"#454f5c"), hor=lin(M.skyHor||M.hor||"#79828c"), sc=M.night||M.dome?new THREE.Color(0x000000):lin(M.sunC||"#fff0d8"), tint=M.tint||[1,1,1];
  const V={uWxP:{value:EMPTY},uWxPo:{value:0},uWxSun:{value:sunDir(M,stadium)},uWxTop:{value:new THREE.Vector3(top.r,top.g,top.b)},uWxHor:{value:new THREE.Vector3(hor.r,hor.g,hor.b)},uWxSc:{value:new THREE.Vector3(sc.r,sc.g,sc.b)},uWxT:{value:new THREE.Vector3(tint[0],tint[1],tint[2])},uWxK:{value:new THREE.Vector4(M.rain?1.0:0.8,M.night?0.5:1.0,stadium?1:0,M.rain&&!stadium?1.42:1.0)}};
  if(M.pano&&(!stadium||M.dusk)){ const T=panoTex(M.pano,!!hi,()=>{}), set=()=>{ V.uWxP.value=T; V.uWxPo.value=1; }; if(T.userData.ok) set(); else T.userData.cb.push(set); }
  Object.assign(U,V); U.uWxOn={value:1};
}
const PARS=`uniform sampler2D uWxP; uniform float uWxPo; uniform vec3 uWxSun; uniform vec3 uWxTop; uniform vec3 uWxHor; uniform vec3 uWxSc; uniform vec3 uWxT; uniform vec4 uWxK;
vec3 wxSky(vec3 d,float sm){ float el=max(d.y,0.0), sd=max(dot(d,uWxSun),0.0);
  vec3 c=mix(uWxHor,uWxTop,pow(el,0.45));
  c+=uWxSc*(0.05*pow(sd,4.0)+0.55*pow(sd,48.0)*(1.0+3.0*sm));
  if(uWxPo>0.5){ float u=fract((atan(d.x,d.z)-atan(uWxSun.x,uWxSun.z))*0.15915494+0.5), v=pow(min(el*0.63661977,1.0),0.6); vec4 pc=texture2D(uWxP,vec2(u,1.0-v)); c=mix(c,pc.rgb*uWxT,pc.a); }
  return c; }
`;
/* the water: coverage by the lowness of the ground (hollows of the relief, the crumbs' cavity, the floor of a rut, the foot of a face), a sharp edge with a wandering line, a dark rim outside it */
const PUD=`float mxHol=mxT.b*mix(1.0,mxC.a,0.12)+0.12*mxMc;
#ifdef MX_RUT
mxHol-=0.34*mxDp+0.10*mxPo;
#endif
float mxPw=(sin(vWxz.x*1.7+2.3*sin(vWxz.y*1.3+0.4))*sin(vWxz.y*1.9+2.0*sin(vWxz.x*1.1+1.1))+0.5*sin(vWxz.x*5.3+vWxz.y*3.7))*0.045+(mxC.r-0.5)*0.035;
vec2 mxPd=normalize(vDir.xy), mxPq=vec2(dot(vWxz,mxPd)*0.16,dot(vWxz,vec2(-mxPd.y,mxPd.x))*0.85);   /* (water lies long: 1 to 6 m along the riding line, a metre across) */
float mxPl=sin(mxPq.x+1.7*sin(mxPq.y*0.9+0.3))*sin(mxPq.y*1.1+1.2*sin(mxPq.x*0.8+2.0))+0.6*sin(mxPq.x*0.43+mxPq.y*0.37+1.0);
float mxPth=mix(0.20,0.52,uWetK.y), mxPe=mxHol+mxPw+0.10*mxPl+0.06*sin(vWxz.x*0.21+1.3*sin(vWxz.y*0.17))*sin(vWxz.y*0.19+0.9);
#ifdef MX_START
mxPe+=0.09;
#endif
float mxPud=uWetK.y>0.0?smoothstep(mxPth+0.012,mxPth-0.012,mxPe):0.0;
float mxPrim=uWetK.y>0.0?smoothstep(mxPth+0.075,mxPth+0.012,mxPe)*(1.0-mxPud):0.0;
float mxPuR=mxPud;
/* (the water does not depend on the relief: long pools in the ruts, 15 to 40 cm wide and 1 to 6 m long, and larger pools, laid by the riding line's own coordinates; a third of the ground in a downpour) */
float mxPA=dot(vWxz,mxPd), mxPS=dot(vWxz,vec2(-mxPd.y,mxPd.x));
float mxPf=min(cos(mxPS*5.2+2.4*sin(mxPA*0.55+0.8*sin(mxPS*0.31))+0.9*mxPl)-0.50-0.34*sin(mxPA*0.11+mxPS*0.17+1.0)+mxPw*2.2, (sin(mxPA*0.33+1.7*sin(mxPS*0.21)+0.5*sin(mxPA*0.07*mxPS))+0.20)*1.8);
mxPf=max(mxPf,(sin(vWxz.x*0.43+1.2*sin(vWxz.y*0.31))*sin(vWxz.y*0.51+1.1*sin(vWxz.x*0.27))+0.5*sin(vWxz.x*0.17+vWxz.y*0.23)-0.80+mxPw*1.5)*1.4);
float mxPfw=max(0.05,fwidth(mxPf)*1.2); float mxPup=abs(dot(normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition))),normalize((viewMatrix*vec4(0.0,1.0,0.0,0.0)).xyz)));   /* (water lies on the level, not down a slope) */
float mxPu2=uWetK.y>0.0?smoothstep(-mxPfw,mxPfw,mxPf)*(1.0-0.5*smoothstep(0.08,0.4,fwidth(mxPf)))*smoothstep(0.55,0.85,mxPup):0.0;
mxPrim=max(mxPrim*(1.0-mxPu2),uWetK.y>0.0?smoothstep(-0.22,-0.02,mxPf)*(1.0-mxPu2):0.0); mxPud=max(mxPud,mxPu2)*smoothstep(0.55,0.85,mxPup);`;
const RIM=`diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.0116,0.0072,0.0052),0.85*mxPrim)*mix(uWxK.w,1.0,mxPud);\n`;
const MIR=`if(uWxK.w>1.05&&mxPud<0.5){ float wh=(mxC.g-0.5)*1.2+(mxC.b-0.5)*0.8+(mxM.g-0.5)*0.7, wc2=clamp(dot(normalize((viewMatrix*vec4(0.0,1.0,0.0,0.0)).xyz),normalize(vViewPosition)),0.0,1.0);
  outgoingLight+=vec3(0.050,0.054,0.062)*smoothstep(0.12,0.55,wh)*(0.40+0.60*(1.0-wc2))*(1.0-mxPud)*smoothstep(40.0,10.0,length(vViewPosition)); }   /* (a cool shine on the flanks of the wet crumbs and ruts that look to the sky's light side; never a square cell) */
if(mxPud>0.01){ vec3 wV=normalize(vViewPosition), wN=normalize((viewMatrix*vec4(0.0,1.0,0.0,0.0)).xyz); float wc=clamp(dot(wN,wV),0.0,1.0);
  float wr=sin(vWxz.x*2.9+1.7*sin(vWxz.y*1.9))*sin(vWxz.y*4.3+1.3*sin(vWxz.x*2.3))+0.6*sin(vWxz.y*11.0+vWxz.x*0.7);
  vec3 wR=reflect(-wV,wN); wR=normalize(wR+wN*(0.012*wr)); vec3 wD=normalize((vec4(wR,0.0)*viewMatrix).xyz); wD.y=max(wD.y,0.003); wD=normalize(wD);
  vec3 wsk=(wxSky(wD,1.0-wc)*5.0)/(vec3(1.0)+wxSky(wD,1.0-wc)*4.0)*uWxK.y*(0.62+0.38*(1.0-wc))*vec3(0.96,0.95,0.94)*(0.76+0.22*smoothstep(-0.7,0.8,mxPl))*(0.84+0.16*wr)*(0.82+0.18*smoothstep(-0.6,0.6,mxPl));
  float mxPdp=max(smoothstep(0.0,0.30,mxPf),step(0.5,mxPuR));   /* (shallow at the edge, deep inside: the rim of a pool shows the mud through it) */
  float wis=smoothstep(0.30,0.72,sin(vWxz.x*7.0+1.3*sin(vWxz.y*5.0))*sin(vWxz.y*6.0+1.1*sin(vWxz.x*4.0)));   /* (crumbs and clods stand out of the water here and there) */ float wf=0.20+0.72*pow(1.0-wc,2.0);
  outgoingLight=mix(outgoingLight,wsk*(0.55+0.45*mxPdp)+outgoingLight*(0.12+0.5*(1.0-mxPdp)),clamp(wf*smoothstep(0.0,0.75,mxPud)*uWxK.x*(1.0-0.35*wis),0.0,0.95)); }
`;
export function trackFs(f,look){
  if(!(look&&look.puddles>0)) return f;
  const a="float mxPud=uWetK.y*smoothstep(0.80,0.50,mxT.b*mix(1.0,mxC.a,0.5)+0.12*mxMc);";
  if(f.indexOf(a)<0||f.indexOf("#include <opaque_fragment>")<0||f.indexOf("#include <color_fragment>")<0) return f;
  f=f.replace(/uSheen\*mxPud\*\(fr\*0\.30\+sp\*uTun\.w\*8\.0\+0\.\d+\)/,"uSheen*mxPud*(fr*0.02+sp*uTun.w*0.6)");   /* (the sky does the shining now: the old lamp glare in the water is a third of what it was) */
  return f.replace("#include <common>","#include <common>\n"+PARS).replace(a,PUD).replace("#include <color_fragment>","#include <color_fragment>\n"+RIM).replace("#include <opaque_fragment>",MIR+"#include <opaque_fragment>");
}

/* ---------------- the rain: one draw call ---------------- */
export function makeRain(look,tier){
  let M; try{ M=moodOf(look); }catch(e){ return null; } if(!M||!(M.rain>0)) return null;
  const N=tier==="lo"?300:380, g=new THREE.BufferGeometry(), P=new Float32Array(N*4*3), I=new Uint16Array(N*6), Sd=new Float32Array(N*4*2);
  let s=2166136261>>>0; const rnd=()=>{ s=Math.imul(s^(s>>>15),2246822519)>>>0; s^=s>>>13; s=Math.imul(s,3266489917)>>>0; s^=s>>>16; return (s>>>0)/4294967296; };
  for(let i=0;i<N;i++){ const a=rnd(), b=rnd(), c=rnd(); for(let k=0;k<4;k++){ P[(i*4+k)*3]=a; P[(i*4+k)*3+1]=b; P[(i*4+k)*3+2]=c; Sd[(i*4+k)*2]=k&1; Sd[(i*4+k)*2+1]=k>>1; }
    const o=i*4; I.set([o,o+1,o+2,o+1,o+3,o+2],i*6); }
  g.setAttribute("position",new THREE.BufferAttribute(P,3)); g.setAttribute("aC",new THREE.BufferAttribute(Sd,2)); g.setIndex(new THREE.BufferAttribute(I,1));
  const U={uT:{value:0},uPx:{value:new THREE.Vector2(960,540)},uK:{value:M.rain},uC:{value:new THREE.Color(M.stadium?0xb8c4dc:0xe6ebf2)}};
  const m=new THREE.ShaderMaterial({uniforms:U,transparent:true,depthTest:false,depthWrite:false,fog:false,side:THREE.DoubleSide,
    vertexShader:`attribute vec2 aC; uniform float uT; uniform vec2 uPx; varying float vA; varying vec2 vC;
void main(){ float W=uPx.x, H=uPx.y, d=position.z, k=H/540.0, len=mix(26.0,62.0,d)*k, wd=max(1.4,mix(1.2,1.8,d)*k), sp=mix(0.75,1.5,d);
  float s=fract(position.y+uT*sp), cy=H*(1.1-1.2*s), cx=(position.x*1.2-0.2)*W+(1.1*H-cy)*0.2126;   /* slanted 12 degrees: it falls down and to the right */
  vec2 dir=normalize(vec2(0.2126,-1.0)), nrm=vec2(-dir.y,dir.x), p=vec2(cx,cy)+dir*(aC.y-0.5)*len+nrm*(aC.x-0.5)*wd;
  vA=mix(0.16,0.30,d)*(0.7+0.6*fract(position.x*91.7)); vC=aC; gl_Position=vec4(p.x/W*2.0-1.0,p.y/H*2.0-1.0,0.0,1.0); }`,
    fragmentShader:`uniform vec3 uC; uniform float uK; varying float vA; varying vec2 vC;
void main(){ float e=1.0-abs(vC.x*2.0-1.0), t=smoothstep(0.0,0.35,vC.y)*smoothstep(1.0,0.55,vC.y); gl_FragColor=vec4(uC,vA*uK*e*(0.35+0.65*t)); }`});
  const mesh=new THREE.Mesh(g,m); mesh.frustumCulled=false; mesh.renderOrder=999; mesh.name="mx-rain"; mesh.userData.wx=true;
  mesh.onBeforeRender=function(r){ const sz=r.getDrawingBufferSize(TMP2); U.uPx.value.copy(sz); U.uT.value=(performance.now()*0.001)%1000; };
  return mesh;
}
const TMP2=new THREE.Vector2();
