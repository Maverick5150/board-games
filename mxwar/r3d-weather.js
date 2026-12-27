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
vec2 mxPq=vec2(vTm.x*0.16,vTm.y*0.85);   /* (water lies long: 1 to 6 m along the riding line, a metre across; vTm = metres along and across the track) */
float mxPl=sin(mxPq.x+1.7*sin(mxPq.y*0.9+0.3))*sin(mxPq.y*1.1+1.2*sin(mxPq.x*0.8+2.0))+0.6*sin(mxPq.x*0.43+mxPq.y*0.37+1.0);
float mxPth=mix(0.20,0.52,uWetK.y), mxPe=mxHol+mxPw+0.10*mxPl+0.06*sin(vWxz.x*0.21+1.3*sin(vWxz.y*0.17))*sin(vWxz.y*0.19+0.9);
#ifdef MX_START
mxPe+=0.09;
#endif
float mxPud=uWetK.y>0.0?smoothstep(mxPth+0.012,mxPth-0.012,mxPe):0.0;
float mxPrim=uWetK.y>0.0?smoothstep(mxPth+0.075,mxPth+0.012,mxPe)*(1.0-mxPud):0.0;
float mxPuR=mxPud;
/* (the water does not depend on the relief: long pools in the ruts, 15 to 40 cm wide and 1 to 6 m long, and larger pools, laid by the riding line's own coordinates; a third of the ground in a downpour) */
float mxPA=vTm.x, mxPS=vTm.y+0.42*sin(vTm.y*1.7+0.9)+0.20*sin(vTm.y*3.9+2.0);   /* (no two ruts the same distance apart) */
#ifdef MX_START
float mxPv=0.7*sin(mxPA*0.16+0.8*sin(mxPS*0.31));   /* (down the start straight they run straight to the first turn) */
#else
float mxPv=1.7*sin(mxPA*0.37+0.8*sin(mxPS*0.31))+0.5*sin(mxPA*0.13+mxPS*0.4);
#endif
float mxPf=min(cos(mxPS*4.6+mxPv+0.8*mxPl)-0.50-0.34*sin(mxPA*0.11+mxPS*0.17+1.0)+mxPw*2.2, (sin(mxPA*0.33+1.7*sin(mxPS*0.21)+0.5*sin(mxPA*0.07*mxPS))+0.20)*1.8);
mxPf=max(mxPf,(sin(vWxz.x*0.43+1.2*sin(vWxz.y*0.31))*sin(vWxz.y*0.51+1.1*sin(vWxz.x*0.27))+0.5*sin(vWxz.x*0.17+vWxz.y*0.23)-0.80+mxPw*1.5)*1.4);
mxPf-=(mxC.r-0.5)*1.25+(0.88-mxT.b)*0.35;   /* (the water stands at one height: crumbs, clods and rut lips stick out of it, so its edge is as ragged as the dirt itself) */
float mxPfw=max(0.05,fwidth(mxPf)*1.2);
#ifdef FLAT_SHADED
float mxPup=abs(dot(normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition))),normalize((viewMatrix*vec4(0.0,1.0,0.0,0.0)).xyz)));
#else
float mxPup=abs(dot(normalize(vNormal),normalize((viewMatrix*vec4(0.0,1.0,0.0,0.0)).xyz)));
#endif
float mxLev=smoothstep(0.962,0.991,mxPup);   /* (water lies on the level: none on a slope of more than 15 degrees, all of it under 8) */
float mxPu2=uWetK.y>0.0?smoothstep(-mxPfw,mxPfw,mxPf)*(1.0-0.5*smoothstep(0.08,0.4,fwidth(mxPf)))*mxLev:0.0;
mxPrim=max(mxPrim*(1.0-mxPu2),uWetK.y>0.0?smoothstep(-0.22,-0.02,mxPf)*(1.0-mxPu2)*(0.35+0.65*mxLev):0.0); mxPud=max(mxPud,mxPu2)*mxLev;`;
const RIM=`diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.0140,0.0090,0.0064),0.55*mxPrim)*mix(uWxK.w,1.0,mxPud);\n`;
/* the mirror: what the water shows is the sky above it, never brighter than that sky (a pool that is whiter than the clouds reads as snow): little of it looking down, much at a flat angle (Fresnel), the brown
   of the mud below shows through; toward the bright gap in the clouds a path of broken glitter runs over water and wet mud, and nowhere else */
const MIR=`vec3 wV=normalize(vViewPosition), wN=normalize((viewMatrix*vec4(0.0,1.0,0.0,0.0)).xyz); float wc=clamp(dot(wN,wV),0.0,1.0);
vec3 wG=(vec4(-wV,0.0)*viewMatrix).xyz; float wAz=max(dot(normalize(wG.xz+vec2(1e-5)),normalize(uWxSun.xz+vec2(1e-5))),0.0), wGl=wAz*wAz; wGl*=wGl; wGl*=wGl; float wGb=wGl*wGl*wGl;   /* (toward the light: wide ^8, narrow ^24) */
float wFar=smoothstep(60.0,8.0,length(vViewPosition));
if(uWxK.w>1.05&&mxPud<0.6){ float wh=(mxC.g-0.5)*1.2+(mxC.b-0.5)*0.8+(mxM.g-0.5)*0.7;
  outgoingLight+=(vec3(0.036,0.039,0.045)*(0.35+0.9*wGl)+uWxSc*0.20*wGb*smoothstep(0.20,0.55,wh))*smoothstep(0.10,0.50,wh)*(0.35+0.65*(1.0-wc))*(1.0-mxPud)*(0.25+0.75*wFar); }   /* (the shine on the flanks of the wet crumbs and ruts that look to the light) */
if(mxPud>0.01){
  float wr=sin(vWxz.x*2.9+1.7*sin(vWxz.y*1.9))*sin(vWxz.y*4.3+1.3*sin(vWxz.x*2.3))+0.6*sin(vWxz.y*11.0+vWxz.x*0.7+2.0*sin(vWxz.x*3.1));
  vec2 wt=(mxC.gb-0.5)*0.10+vec2(0.016,-0.012)*wr; vec3 wN2=normalize(wN+(viewMatrix*vec4(wt.x,0.0,wt.y,0.0)).xyz);   /* (rain and mud keep the water uneasy: the picture in it breaks up) */
  vec3 wD=normalize((vec4(reflect(-wV,wN2),0.0)*viewMatrix).xyz); wD.y=max(wD.y,0.02); wD=normalize(wD);
  float wF=0.05+0.95*pow(1.0-wc,3.0), wis=smoothstep(-0.05,0.45,mxPf);   /* (shallow at the edge: the mud shows through) */
  vec3 wsk=wxSky(wD,0.0)*uWxK.y*vec3(0.98,0.97,0.96), wmud=outgoingLight*0.30+vec3(0.034,0.0265,0.0195)*uWxK.y;   /* (looking down into it: the milky brown of stirred mud) */
  wsk+=uWxSc*uWxK.y*wGb*smoothstep(0.15,1.05,wr+(mxC.r-0.5)*1.6)*(0.55+0.9*(1.0-wc));
  outgoingLight=mix(outgoingLight,mix(wmud,wsk,clamp(wF*(0.45+0.55*wis),0.0,0.92)),smoothstep(0.0,0.75,mxPud)*(0.45+0.55*uWxK.x));
  { float wLm=dot(outgoingLight,vec3(0.3,0.6,0.1)), wLs=dot(wsk,vec3(0.3,0.6,0.1))*0.9; if(wLm>wLs&&wLs>1e-4) outgoingLight*=mix(1.0,wLs/wLm,smoothstep(0.0,0.75,mxPud)); } }   /* (N7: water is never brighter than 0.9 of the sky it mirrors: pale puddles like spilled milk) */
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
