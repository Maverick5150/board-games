/* MOTOCROSS WAR 3D - THE WET DAY (weather team). Rain you can see: wet soil, water that lies in the ruts and hollows of the dirt and on the trodden ground beside it and shows the sky upside down, and the rain itself.
   (1) PUDDLES: a patch for the dirt's pixel shader (r3d-track.js calls trackU / trackFs, three lines) and for the trodden ground of the meadow (r3d-out-meadow.js calls landU / landFs). Where the ground is low it
       holds water: an edge that wanders (the ground under it pushed about by up to 0.4 m: no edge runs straight), a dark wet rim 15 cm wide outside it, and inside it the SKY'S OWN PICTURE (the cloud panorama of the
       round's mood, r3d-sky.js) upside down, as bright as the dome draws it (the same correction for the film, r3d-look.js SKY_FILM): a third of it looking straight down, nine tenths at 30 degrees, all of it at a flat
       angle; at its foot the dark far land (a stadium: the stands and the lamp banks); near the far edge of a pool its own bank. While it rains, rings. No extra mesh, no extra pass, no extra texture but the sky's.
   (2) WET SOIL: on a rain day the soil keeps 0.65 of a dry day's light, warmer and deeper (after a shower 0.81, a grey day 0.89). The old gain of 1.42 was made for the film before version 133: it made pale sand.
   (3) RAIN: one draw call of slanted streaks, drawn in screen space (a vertex shader that moves them with the clock, nothing allocated per frame), near ones longer and fainter far ones shorter; r3d-fx.js adds the
       mesh to its group (two lines). Only on a round whose mood says it rains (M.rain).
   The model never reads any of this: pictures only. A dry round's materials are not touched (trackFs / landFs give their shader back as it came). */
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
/* the rain's clock, one for every wet material: x = seconds, y = 1 once the rain is drawn (makeRain's mesh sets it before it draws: nothing allocated) */
const WXR={value:new THREE.Vector2(0,0)};
/* a wet day's soil, of a dry day's light: rain 0.84, after a shower 0.91, a grey day 0.95; warmer and deeper as it darkens (wet earth is #6c4222, not grey: its blue goes, its red stays). A stadium's watered clay is the stadium's own.
   (the art director asked 0.65: measured on the start straight of Washougal it put the soil at 0.17 and the whole picture at 0.21, under his own goals of 0.20 - 0.28 and 0.24 - 0.41) */
function soilK(M,stadium){ if(stadium) return [1,1,1]; const w=Math.max(0,Math.min(1,(M.wet||0)/0.9)), k=1-0.16*w; return [k*(1+0.30*w),k*(1-0.03*w),k*(1-0.46*w)]; }

/* the uniforms of the dirt's material: the sky as the water sees it */
export function trackU(U,look,hi){
  let M; try{ M=moodOf(look); }catch(e){ return; } if(!M||!(look.puddles>0)) return;
  const stadium=!!M.stadium, dark=!!(M.night||M.dome), EMPTY=new THREE.DataTexture(new Uint8Array([0,0,0,0]),1,1); EMPTY.needsUpdate=true;
  const top=lin(M.skyTop||M.top||"#454f5c"), hor=lin(M.skyHor||M.hor||"#79828c"), sc=dark?new THREE.Color(0x000000):lin(M.sunC||"#fff0d8"), tint=M.tint||[1,1,1], S=soilK(M,stadium);
  /* uWxK: it rains, night, a stadium, how much of the sun the clouds let through (the mood's disc: none in the rain, so no sun in the water and no glitter); uWxS: the wet soil's gain; uWxF: the sky's own gain on this tier (r3d-look.js: the film's exposure 1.42 on the phone's tiers, 1 on the TV's), the height of a stadium's lamp
     banks (sine of their angle up); uWxL: the lamps' light; uWxSt: what stands at the foot of the sky (outdoors the far land, in the haze; a stadium's stands) */
  const V={uWxP:{value:EMPTY},uWxPo:{value:0},uWxSun:{value:sunDir(M,stadium)},uWxTop:{value:new THREE.Vector3(top.r,top.g,top.b)},uWxHor:{value:new THREE.Vector3(hor.r,hor.g,hor.b)},uWxSc:{value:new THREE.Vector3(sc.r,sc.g,sc.b)},uWxT:{value:new THREE.Vector3(tint[0],tint[1],tint[2])},
    uWxK:{value:new THREE.Vector4(M.rain?1:0,dark?1:0,stadium?1:0,stadium||dark?0:(M.disc==null?1:M.disc))},uWxS:{value:new THREE.Vector3(S[0],S[1],S[2])},uWxF:{value:new THREE.Vector4(Math.pow(hi?1.42:1.0,-0.55),M.dome?0.62:0.50,0,0)},
    uWxL:{value:stadium?(dark?new THREE.Vector4(2.4,2.25,1.95,0):new THREE.Vector4(1.1,1.05,0.95,0)):new THREE.Vector4(0,0,0,0)},
    uWxSt:{value:stadium?(dark?new THREE.Vector3(0.055,0.050,0.045):new THREE.Vector3(hor.r*0.35,hor.g*0.35,hor.b*0.35)):new THREE.Vector3(hor.r*0.36,hor.g*0.42,hor.b*0.38)},uWxR:WXR};
  if(M.pano&&(!stadium||M.dusk)){ const T=panoTex(M.pano,!!hi,()=>{}), set=()=>{ V.uWxP.value=T; V.uWxPo.value=1; }; if(T.userData.ok) set(); else T.userData.cb.push(set); }
  Object.assign(U,V); U.uWxOn={value:1};
}
const PARS=`uniform sampler2D uWxP; uniform float uWxPo; uniform vec3 uWxSun; uniform vec3 uWxTop; uniform vec3 uWxHor; uniform vec3 uWxSc; uniform vec3 uWxT; uniform vec4 uWxK; uniform vec3 uWxS; uniform vec4 uWxF; uniform vec4 uWxL; uniform vec3 uWxSt; uniform vec2 uWxR;
vec3 wxSky(vec3 d,float sm){ float el=max(d.y,0.0), sd=max(dot(d,uWxSun),0.0);
  vec3 c=mix(uWxHor,uWxTop,pow(el,0.45));
  c+=uWxSc*uWxK.w*(0.05*pow(sd,4.0)+0.55*pow(sd,48.0)*(1.0+3.0*sm));
  if(uWxPo>0.5){ float u=fract((atan(d.x,d.z)-atan(uWxSun.x,uWxSun.z))*0.15915494+0.5), v=pow(min(el*0.63661977,1.0),0.6); vec4 pc=texture2D(uWxP,vec2(u,1.0-v)); c=mix(c,pc.rgb*uWxT,pc.a*(1.0-0.35*uWxK.x)); }   /* (while it rains the drops break the mirror: its clouds a third softer) */
  return c; }
/* what the water shows in the direction d: the sky as the dome draws it (r3d-sky.js: its gain uK, then SKY_FILM where the picture goes through the film; measured: 0.9 of the sky at the same angle); at its foot a ragged band of far land
   1 to 7 degrees high (a stadium: the stands to 25 degrees, and the lamp banks above them, which no film holds down) */
vec3 wxMirror(vec3 d){ vec3 c=wxSky(d,0.0); float el=d.y, az=atan(d.x,d.z+1e-6);
  if(uWxK.z<0.5){ float hz=0.060+0.035*sin(az*2.0+1.3)+0.018*sin(az*5.0+0.4)+0.007*sin(az*17.0+2.0); c=mix(c,uWxSt,smoothstep(hz+0.012,hz-0.006,el)); }
  else { float cr=fract(sin(floor(az*57.3)*12.9898+floor(el*90.0)*78.233)*43758.55); c=mix(c,uWxSt*(0.70+0.60*cr),smoothstep(0.46,0.36,el)); }   /* (a stadium: its stands, a crowd in the lamps' light, speckled) */
  c*=uWxF.x;
#ifdef TONE_MAPPING
  { float L=max(dot(c*toneMappingExposure,vec3(0.3,0.6,0.1)),1e-5); c*=0.37658*pow(L,-0.258065); }
#endif
  c*=vec3(0.99,0.985,0.98);
  if(uWxK.z>0.5){ float a=fract(az*1.909859)-0.5, e=el-uWxF.y; c+=uWxL.rgb*(exp(-a*a*200.0-e*e*160.0)+0.07*exp(-e*e*20.0)); }   /* (the lamp banks round the rim, and their glow in the wet air) */
  return c; }
/* the sky without its clouds, as the film shows it: the sheen of wet soil (a film of water, its picture of the sky blurred) */
vec3 wxSkyC(vec3 d){ vec3 c=mix(uWxHor,uWxTop,pow(max(d.y,0.0),0.45))*uWxF.x;
#ifdef TONE_MAPPING
  { float L=max(dot(c*toneMappingExposure,vec3(0.3,0.6,0.1)),1e-5); c*=0.37658*pow(L,-0.258065); }
#endif
  return c; }
/* the push under a water's edge: up to 0.4 m, most of it slow (a rut drifts 0.3 m over 15 m), a little of it short (7 cm over 3 m, 3 cm over 1.5 m): no edge runs straight, none wriggles */
vec2 wxJit(vec2 p){ return vec2(sin(p.x*0.37+p.y*0.8+1.4*sin(p.y*0.21+1.0))*0.30+sin(p.x*1.7-p.y*1.3+2.1)*0.07+sin(p.x*4.3+p.y*3.1+0.7)*0.03,
  sin(p.x*0.41+p.y*0.9+1.6*sin(p.x*0.13+2.0))*0.30+sin(p.x*1.9-p.y*2.1+0.3)*0.07+sin(p.x*4.1+p.y*2.9+1.9)*0.03); }
/* soft lumps of noise, no sine's grid: a hash without sin (r3d-track.js mxHs) */
float wxH(vec2 p){ p=fract(p*vec2(443.897,441.423)); p+=dot(p,p.yx+19.19); return fract((p.x+p.y)*p.x); }
float wxN(vec2 p){ vec2 i=floor(p), f=p-i; f=f*f*(3.0-2.0*f); return mix(mix(wxH(i),wxH(i+vec2(1.0,0.0)),f.x),mix(wxH(i+vec2(0.0,1.0)),wxH(i+vec2(1.0,1.0)),f.x),f.y); }
/* how far a pixel is from the water's edge, in metres on the ground (+ inside): the field f over the slope of g per metre (the pixel's own footprint jx, jy turns the slope on the screen into one on the ground);
   -> (metres, the way into the water, metres a pixel across the edge). Call it where every pixel of the four runs it (its slopes are the screen's). */
vec4 wxEdge(float f,float g,vec2 jx,vec2 jy){ float D=jx.x*jy.y-jx.y*jy.x; D=D<0.0?min(D,-1e-12):max(D,1e-12);
  vec2 s=vec2(dFdx(g),dFdy(g)), w=vec2(s.x*jy.y-s.y*jx.y,s.y*jx.x-s.x*jy.x)/D; float l=length(w); vec2 n=w/max(l,1e-6);
  return vec4(f/max(l,0.3),n,max(abs(dot(jx,n))+abs(dot(jy,n)),0.002)); }
/* rain on the water: a drop a cell of 32 cm every second and a third, its ring spreading to 13 cm and flattening; only near the lens, where a pixel is under a centimetre (m = metres a pixel) */
vec2 wxRing(vec2 p,float m){ if(uWxR.y<0.5||uWxK.x<0.5||m>0.012) return vec2(0.0);
  vec2 q=p*3.1, i=floor(q), f=q-i-0.5; float h=wxH(i+vec2(17.0,5.0)), t=fract(uWxR.x*0.75+h*7.0);
  vec2 r=f-(vec2(fract(h*13.7),fract(h*29.3))-0.5)*0.30; float l=length(r), w=(l-0.04-t*0.40)*15.0;
  return r/max(l,1e-3)*w*exp(-w*w)*(1.0-t)*(1.0-t)*0.10*smoothstep(0.012,0.005,m); }
/* the water's light. lit = the mud under it as the light left it, V = to the eye, N = up (view space), t = the tilt of its face (world x, z), w = how deep (0 at the edge), bk = metres to its far edge along the look */
vec3 wxWater(vec3 lit,vec3 V,vec3 N,vec2 t,float w,float bk){
  vec3 N2=normalize(N+(viewMatrix*vec4(t.x,0.0,t.y,0.0)).xyz), D=(vec4(reflect(-V,N2),0.0)*viewMatrix).xyz; D.y=max(D.y,0.004); D=normalize(D);
  float c=clamp(dot(N2,V),0.0,1.0), F=(0.35+0.65*(1.0-smoothstep(0.20,0.90,c)))*(0.55+0.45*w);   /* (looking down from 65 degrees or more a third of the sky (the least the art director allows: from above a puddle is mud with the sky on it), at 30 degrees three quarters, under 15 all of it; at its very edge a film over the mud) */
  vec3 sk=mix(lit*0.8,wxMirror(D),smoothstep(0.05,0.11,bk*D.y/max(length(D.xz),1e-3)));   /* (a ray that leaves at a flat angle meets the bank, 8 cm high, before the sky) */
  return mix(lit*0.22+uWxHor*vec3(0.20,0.14,0.08),sk,F); }   /* (under it the mud, brown and thick: a track's water is not clear, and the prints of the tyres do not show through it) */
`;
/* the water on the dirt: coverage by the lowness of the ground (hollows of the relief, the crumbs' cavity, the floor of a rut, the foot of a face) and long pools in the ruts and wider ones laid by the riding
   line's own coordinates; its edge in metres (wxEdge), a pixel soft; the rim outside it, 15 cm */
const PUD=`float mxHol=mxT.b*mix(1.0,mxC.a,0.024)+0.12*mxMc;
#ifdef MX_RUT
mxHol-=0.34*mxDp+0.10*mxPo;
#endif
vec2 mxJx=dFdx(vWxz), mxJy=dFdy(vWxz); float mxPm=max(length(mxJx),length(mxJy)), mxPc0=(mxC.r-0.5)*smoothstep(0.03,0.012,mxPm);   /* (metres a pixel; the crumbs only where a pixel is smaller than a crumb: further off they flicker) */
vec2 mxPj=wxJit(vTm);
float mxPw=(sin(vWxz.x*1.7+2.3*sin(vWxz.y*1.3+0.4))*sin(vWxz.y*1.9+2.0*sin(vWxz.x*1.1+1.1))+0.5*sin(vWxz.x*5.3+vWxz.y*3.7))*0.045;
float mxPth=mix(0.20,0.52,uWetK.y), mxPe=mxHol+mxPw+0.06*sin(vWxz.x*0.21+1.3*sin(vWxz.y*0.17))*sin(vWxz.y*0.19+0.9)+mxPc0*0.007;
#ifdef MX_START
mxPe+=0.09;
#endif
float mxPg0=(mxPth-mxPe)*4.0;   /* (> 0: under the water line of the hollows) */
/* (pools in the ruts, 20 to 40 cm wide, in pieces of 1.5 to 4 m, in six ruts of ten, each rut its own; vTm = metres along and across the track. No two ruts the same distance apart) */
float mxPA=vTm.x+mxPj.x, mxPS=vTm.y+mxPj.y+0.42*sin(vTm.y*1.7+0.9)+0.20*sin(vTm.y*3.9+2.0), mxPk0=floor(mxPS*4.6*0.15915494+0.5), mxPh=fract(sin(mxPk0*91.37+3.1)*43758.55);
mxPS+=0.10*sin(mxPA*0.55+mxPh*6.0)+0.05*sin(mxPA*1.6+mxPh*11.0);   /* (each rut wanders 15 cm to the sides over 5 to 10 m) */
float mxPi=mxPS*4.6;
float mxPf=cos(mxPi)-0.62+0.25*sin(mxPA*(1.7+0.6*mxPh)+mxPh*20.0)+0.12*sin(mxPA*4.3+mxPh*7.0)+(sin(mxPA*(0.42+0.45*mxPh)+mxPh*40.0+0.7*sin(mxPA*0.19+mxPh*9.0))-0.25)*0.55-step(mxPh,0.40)*2.0;   /* (beads that swell and pinch along the rut, round at their ends) */
mxPf-=smoothstep(0.03,0.08,mxPm)*1.6;   /* (further off than a pixel of 3 cm a rut's thread of water is gone: it broke into crawling bars) */
/* (wider pools where the ground lies flat: round lumps 2 to 8 m, few) */
vec2 mxPx=vWxz+mxPj.yx*0.6;
mxPf=max(mxPf,((wxN(mxPx*0.30)-0.5)*1.0+(wxN(mxPx*0.85+vec2(7.1,3.3))-0.5)*0.18-0.24)*2.2+mxPw*0.8);
#ifdef MX_START
mxPf-=0.10;
#endif
float mxPs=mxPf+(uWetK.y-0.85)*0.6;   /* (the smooth field: its slope turns it into metres) */
mxPf=mxPs+(0.88-mxT.b)*0.18-mxPc0*0.25;   /* (it gathers in the hollows; the crumbs show through its edge at a fifth of what they did: no zebra in it) */
#ifdef FLAT_SHADED
float mxPup=abs(dot(normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition))),normalize((viewMatrix*vec4(0.0,1.0,0.0,0.0)).xyz)));
#else
float mxPup=abs(dot(normalize(vNormal),normalize((viewMatrix*vec4(0.0,1.0,0.0,0.0)).xyz)));
#endif
float mxLev=smoothstep(0.950,0.990,mxPup);   /* (water lies on the level: all of it under 8 degrees, none past 18) */
mxPf-=(1.0-mxLev)*1.6; float mxPg=mxPg0-(1.0-mxLev)*1.6;   /* (the slope lowers the field, so the edge it makes wanders with the rest: a gate on the vertices' normals drew the mesh's straight rows) */
vec4 mxPE=wxEdge(mxPf,mxPs,mxJx,mxJy);
float mxPu1=clamp(0.5+mxPf/max(fwidth(mxPs)*1.4,1e-4),0.0,1.0), mxPu2=clamp(0.5+mxPg/max(fwidth(mxPg0)*1.4,1e-4),0.0,1.0);   /* (the edge where the field crosses, a pixel soft by the slope of its smooth part: a kink in it made steps of four pixels) */
float mxPd=mxPu1>=mxPu2?mxPE.x:mxPg*0.25; vec2 mxPn=mxPu1>=mxPu2?mxPE.yz:vec2(0.0);
float mxPud=uWetK.y>0.0?max(mxPu1,mxPu2):0.0;
float mxPr1=clamp(1.0+mxPE.x/0.15,0.0,1.0), mxPr2=clamp(1.0+mxPg/0.30,0.0,1.0), mxPrim=uWetK.y>0.0?max(mxPr1*mxPr1,0.6*mxPr2*mxPr2)*(1.0-mxPud)*(0.35+0.65*mxLev):0.0;   /* (the wet ring: darkest at the water, gone at 15 cm, no ink line) */`;
/* the soil: a wet day's gain (not under the water: GL_COLOR darkens that), the rim darker and warmer still (after r3d-track.js GL_COLOR, on the soil as it is drawn) */
const RIM=`diffuseColor.rgb*=mix(uWxS,vec3(1.0),mxPud)*mix(vec3(1.0),vec3(0.62,0.55,0.48),0.70*mxPrim);\n`;
/* the mirror: what the water shows is the sky above it, never brighter than that sky (a pool that is whiter than the clouds reads as snow), the mud under it showing through where it is shallow or looked into
   from above; toward the bright gap in the clouds a path of broken glitter runs over water and wet mud, and nowhere else */
const MIR=`vec3 wV=normalize(vViewPosition), wN=normalize((viewMatrix*vec4(0.0,1.0,0.0,0.0)).xyz); float wc=clamp(dot(wN,wV),0.0,1.0);
vec3 wG=(vec4(-wV,0.0)*viewMatrix).xyz; float wAz=max(dot(normalize(wG.xz+vec2(1e-5)),normalize(uWxSun.xz+vec2(1e-5))),0.0), wGl=wAz*wAz; wGl*=wGl; wGl*=wGl; float wGb=wGl*wGl*wGl;   /* (toward the light: wide ^8, narrow ^24) */
float wFar=smoothstep(60.0,8.0,length(vViewPosition));
if(uWetK.x>0.2&&mxPud<0.99){ float wh=(mxC.g-0.5)*1.2+(mxC.b-0.5)*0.8+(mxM.g-0.5)*0.7, wlow=clamp((0.92-mxT.b)*2.5,0.0,1.0);
#ifdef MX_RUT
  wlow=max(wlow,clamp(mxDp*2.0,0.0,1.0));
#endif
  float wf=(0.05+0.30*pow(1.0-wc,4.0))*(0.35+0.65*max(wlow,mxPrim))*smoothstep(0.2,0.5,uWetK.x)*(1.0-mxPud);
  outgoingLight=mix(outgoingLight,wxSkyC(reflect(wG,vec3(0.0,1.0,0.0))),wf);   /* (the sheen of a wet ground: a film of water that holds the sky, dull from above, bright toward a flat look, most in the bottoms of the ruts and the hollows) */
  if(uWxK.x>0.5&&uWxK.z<0.5) outgoingLight+=(vec3(0.016,0.017,0.019)*(0.25+1.1*wGl)+uWxSc*uWxK.w*0.12*wGb*smoothstep(0.20,0.55,wh))*smoothstep(0.10,0.50,wh)*(0.35+0.65*(1.0-wc))*(1.0-mxPud)*(0.25+0.75*wFar); }   /* (the shine on the flanks of the wet crumbs and ruts that look to the light) */
if(mxPud>0.01||mxPrim>0.01){
  float wr=sin(vWxz.x*2.9+1.7*sin(vWxz.y*1.9))*sin(vWxz.y*4.3+1.3*sin(vWxz.x*2.3))+0.6*sin(vWxz.y*11.0+vWxz.x*0.7+2.0*sin(vWxz.x*3.1));
  vec2 wt=(mxC.gb-0.5)*0.01*smoothstep(0.03,0.012,mxPm)+vec2(0.004,-0.003)*wr+wxRing(vWxz,mxPm);   /* (the water is never quite still; the crumbs under it tilt it a fifth of what they did) */
  float wq=-dot(mxPn,normalize(wG.xz+vec2(1e-5)));
  vec3 ww=wxWater(outgoingLight,wV,wN,wt,smoothstep(0.0,0.06,mxPd),mxPd>0.0&&wq>0.02&&mxPu1>=mxPu2?mxPd/wq:1e3);   /* (the far bank: only for the pools of the field, whose edge is in metres; the hollows' tread grooves drew their prints in the water) */
  ww+=uWxSc*uWxK.w*(1.0-uWxK.y)*wGb*smoothstep(0.15,1.05,wr+(mxC.r-0.5)*0.32)*(0.55+0.9*(1.0-wc))*0.5;
  outgoingLight=mix(outgoingLight,ww,clamp(mxPud+mxPrim*0.10*(1.0-wc),0.0,1.0)); }
`;
export function trackFs(f,look){
  if(!(look&&look.puddles>0)) return f;
  const a="float mxPud=uWetK.y*smoothstep(0.80,0.50,mxT.b*mix(1.0,mxC.a,0.5)+0.12*mxMc);";
  if(f.indexOf(a)<0||f.indexOf("#include <opaque_fragment>")<0||f.indexOf("#include <alphamap_fragment>")<0) return f;
  f=f.replace(/uSheen\*mxPud\*\(fr\*0\.30\+sp\*uTun\.w\*8\.0\+0\.\d+\)/,"uSheen*mxPud*(fr*0.02+sp*uTun.w*0.6)");   /* (the sky does the shining now: the old lamp glare in the water is a tenth of what it was) */
  return f.replace("#include <common>","#include <common>\n"+PARS).replace(a,PUD).replace("#include <alphamap_fragment>",RIM+"#include <alphamap_fragment>").replace("#include <opaque_fragment>",MIR+"#include <opaque_fragment>");
}

/* ---------------- the meadow's trodden ground (r3d-out-meadow.js): its puddles, the same water ---------------- */
/* (they were grey-white patches with a soft edge over half the bare ground: a lit glow, not water. Now fewer, on the level only, an edge that wanders, a rim, and the sky in them) */
const LPUD=`vec2 wxQ=vGx+wxJit(vGx);
float wxW=smoothstep(0.3,0.9,uWet.x), wxS=(wxN(wxQ*0.42)-0.5)*1.0+(wxN(wxQ*1.2+vec2(4.0,9.0))-0.5)*0.30;
float wxF=wxS+wr*0.40+n1*0.08-0.86-(1.0-smoothstep(0.62,0.92,wr))*1.0-(1.0-smoothstep(0.6,0.95,br))*1.0-fr*0.8-(1.0-wxW)*0.40-(1.0-smoothstep(0.970,0.992,vSl.y))*1.2-gzn*(1.0-gtr*smoothstep(0.60,0.80,mxvn(vGx*0.9+vec2(4.0,9.0))+n1*0.35))*0.8;
vec2 wxJx=dFdx(vGx), wxJy=dFdy(vGx); vec4 wxE=wxEdge(wxF,wxS,wxJx,wxJy);
wxLp=clamp(0.5+wxF/max(fwidth(wxS+wr*0.40)*1.4,1e-4),0.0,1.0); wxLd=wxE.x; wxLn=wxE.yz; wxLm=max(length(wxJx),length(wxJy));
float wxRm=clamp(1.0+wxE.x/0.15,0.0,1.0); wxRm*=wxRm*(1.0-wxLp);
c=mix(c,c*vec3(0.62,0.55,0.48),0.70*wxRm); c=mix(c,c*0.40,wxLp);`;
const LMIR=`if(wxLp>0.01){ vec3 wV=normalize(vViewPosition), wN=normalize((viewMatrix*vec4(0.0,1.0,0.0,0.0)).xyz), wG=(vec4(-wV,0.0)*viewMatrix).xyz; float wq=-dot(wxLn,normalize(wG.xz+vec2(1e-5)));
  outgoingLight=mix(outgoingLight,wxWater(outgoingLight,wV,wN,wxRing(vGx,wxLm),smoothstep(0.0,0.06,wxLd),wq>0.02?wxLd/wq:1e3),wxLp); }
`;
export function landU(U,look,hi){ if(!look||!look.mood||!((look.mood.wet||0)>0.3)) return; trackU(U,look,hi); }
export function landFs(f,U){
  if(!U||!U.uWxOn) return f;
  const a="float pn=mxvn(vGx*0.62+vec2(4.0,9.0))", z="totalEmissiveRadiance+=uPud*fz*pd;", i=f.indexOf(a), j=i<0?-1:f.indexOf(z,i);
  if(j<0||f.indexOf("void main() {")<0||f.indexOf("void main() {")>i||f.indexOf("#include <opaque_fragment>",j)<0) return f;
  return f.slice(0,i).replace("#include <common>","#include <common>\n"+PARS).replace("void main() {","void main() {\n\tfloat wxLp=0.0, wxLd=-1.0, wxLm=1.0; vec2 wxLn=vec2(0.0,1.0);")+LPUD+f.slice(j+z.length).replace("#include <opaque_fragment>",LMIR+"#include <opaque_fragment>");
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
  mesh.onBeforeRender=function(r){ const sz=r.getDrawingBufferSize(TMP2); U.uPx.value.copy(sz); U.uT.value=(performance.now()*0.001)%1000; WXR.value.set(U.uT.value,1); };   /* (the rings on the water keep the rain's clock) */
  return mesh;
}
const TMP2=new THREE.Vector2();
