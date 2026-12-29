/* MOTOCROSS WAR 3D - THE WET DAY (weather team). Rain you can see: wet soil, water that lies in the ruts and hollows of the dirt and on the trodden ground beside it and shows the sky upside down, and the rain itself.
   (1) PUDDLES: a patch for the dirt's pixel shader (r3d-track.js calls trackU / trackFs, three lines) and for the trodden ground of the meadow (r3d-out-meadow.js calls landU / landFs). Where the ground is low it
       holds water: an edge that wanders (the ground under it pushed about by up to 0.4 m: no edge runs straight), a dark wet rim 15 cm wide outside it, and inside it the SKY'S OWN PICTURE (the cloud panorama of the
       round's mood, r3d-sky.js) upside down, as bright as the dome draws it (the same correction for the film, r3d-look.js SKY_FILM): a third of it looking down (dark glass), still two fifths at 60 degrees from the zenith, two thirds at 17 over the ground, all of it at a flat
       angle; at its foot the dark far land (a stadium: the stands and the lamp banks); near the far edge of a pool its own bank. While it rains, rings. No extra mesh, no extra pass, no extra texture but the sky's.
   (2) WET SOIL: on a rain day the soil keeps 0.84 of a dry day's light, deeper and, under the rain's cold light, warmer (after a shower 0.91, a grey day 0.95; a stadium's wet clay 0.87). The old gain of 1.42 was made
       for the film before version 133: it made pale sand. (4) The tyre marks of r3d-fx.js are not drawn on the water (marksMat).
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
/* the phone's tiers: the sky's gain follows the view's exposure (r3d-look.js skyU.uK), so its picture in the water does too: every water's uWxF, set by skyGain() (r3d-track.js, each frame, only when it has changed) */
const GAINS=[]; let GAINE=1.42; const gainOf=e=>Math.pow(Math.max(0.5,e),-0.55);
/* (WXQ: the film's own answer for the sky, r3d-look.js skyU.uFilm. In the phone's chain the dome is drawn through it and the water was not: a grey sky lay in every pool as a white sheet, twice as bright as the sky above it) */
const WXQ=new THREE.Vector3(1,1,1);
export function skyGain(){ const L=typeof window!=="undefined"&&window.__mxLook; if(!L) return; const w=L._world, sk=w&&w.ctx&&w.ctx.skyMesh, u=sk&&sk.material&&sk.material.userData.skyU; if(u&&u.uFilm) WXQ.copy(u.uFilm.value); else WXQ.set(1,1,1);
  const e=L.flags&&L.flags.exposure; if(!(e>0)||e===GAINE) return; GAINE=e; for(const v of GAINS) v.x=gainOf(e); }
/* a wet day's soil, of a dry day's light: rain 0.84, after a shower 0.91, a grey day 0.95; deeper as it darkens (wet earth is #6c4222, not grey: its blue goes, its red stays). The red is lifted only under a cold
   light (the rain's grey sky): an evening's gold sun is warm enough, and lifted it made terracotta (#693b26 for #62442c). A stadium's watered clay: 0.87 and a little browner (it was the dry grey-taupe).
   (the art director asked 0.65: measured on the start straight of Washougal it put the soil at 0.17 and the whole picture at 0.21, under his own goals of 0.20 - 0.28 and 0.24 - 0.41) */
function soilK(M,stadium){ const w=Math.max(0,Math.min(1,(M.wet||0)/0.9));
  if(stadium){ const k=1-0.20*w; return [k*(1+0.10*w),k*(1-0.02*w),k*(1-0.30*w)]; }
  const s=lin(M.sunC||"#fff0d8"), cold=Math.max(0,Math.min(1,(1.25-s.r/Math.max(s.b,1e-3))/0.4)), k=1-0.16*w; return [k*(1+0.05*w*cold),k*(1-0.03*w),k*(1-(0.46-0.31*cold)*w)]; }   /* (verdict 6: under the grey sky of the rain grey-brown, as in the owner's pictures (colour 0.24, it was 0.50 to 0.65: orange); a warm evening after it keeps its red earth) */

/* the uniforms of the dirt's material: the sky as the water sees it */
export function trackU(U,look,hi){
  let M; try{ M=moodOf(look); }catch(e){ return; } if(!M||!(look.puddles>0)) return;
  const stadium=!!M.stadium, dark=!!(M.night||M.dome), EMPTY=new THREE.DataTexture(new Uint8Array([0,0,0,0]),1,1); EMPTY.needsUpdate=true;
  const top=lin(M.skyTop||M.top||"#454f5c"), hor=lin(M.skyHor||M.hor||"#79828c"), sc=dark?new THREE.Color(0x000000):lin(M.sunC||"#fff0d8"), tint=M.tint||[1,1,1], S=soilK(M,stadium);
  /* uWxK: it rains, night, a stadium, how much of the sun the clouds let through (the mood's disc: none in the rain, so no sun in the water and no glitter); uWxS: the wet soil's gain; uWxF: the sky's own gain on this tier (r3d-look.js: the film's exposure 1.42 on the phone's tiers, 1 on the TV's), the height of a stadium's lamp
     banks (sine of their angle up); uWxL: the lamps' light; uWxSt: what stands at the foot of the sky (outdoors the far land, in the haze; a stadium's stands) */
  const V={uWxP:{value:EMPTY},uWxPo:{value:0},uWxSun:{value:sunDir(M,stadium)},uWxTop:{value:new THREE.Vector3(top.r,top.g,top.b)},uWxHor:{value:new THREE.Vector3(hor.r,hor.g,hor.b)},uWxSc:{value:new THREE.Vector3(sc.r,sc.g,sc.b)},uWxT:{value:new THREE.Vector3(tint[0],tint[1],tint[2])},
    uWxK:{value:new THREE.Vector4(M.rain?1:0,dark?1:0,stadium?1:0,stadium||dark?0:(M.disc==null?1:M.disc))},uWxS:{value:new THREE.Vector3(S[0],S[1],S[2])},uWxF:{value:new THREE.Vector4(hi?gainOf(GAINE):1.0,M.dome?0.62:0.50,hi?1:0,0)},
    uWxL:{value:stadium?(dark?new THREE.Vector4(2.4,2.25,1.95,0):new THREE.Vector4(1.1,1.05,0.95,0)):new THREE.Vector4(0,0,0,0)},
    uWxSt:{value:stadium?(dark?new THREE.Vector3(0.042,0.038,0.035):new THREE.Vector3(hor.r*0.35,hor.g*0.35,hor.b*0.35)):new THREE.Vector3(hor.r*0.36,hor.g*0.42,hor.b*0.38)},uWxR:WXR};
  if(M.pano&&(!stadium||M.dusk)){ const T=panoTex(M.pano,!!hi,()=>{}), set=()=>{ V.uWxP.value=T; V.uWxPo.value=1; }; if(T.userData.ok) set(); else T.userData.cb.push(set); }
  if(hi){ let w=0; if(!stadium) try{ const vl=window.MXWar.Venues.look(look.venue,look.city,look.state); w=Math.max(0,Math.min(1,+(vl&&vl.row&&vl.row.w)||0)); }catch(e){} if(!stadium) V.uWxF.value.y=w; V.uWxQ={value:WXQ};   /* (outdoors .y = how wooded the place is: the trees behind the track stand in its pools) */ GAINS.push(V.uWxF.value); if(GAINS.length>12) GAINS.shift(); }
  Object.assign(U,V); U.uWxOn={value:1};
}
const PARS=`uniform sampler2D uWxP; uniform float uWxPo; uniform vec3 uWxSun; uniform vec3 uWxTop; uniform vec3 uWxHor; uniform vec3 uWxSc; uniform vec3 uWxT; uniform vec4 uWxK; uniform vec3 uWxS; uniform vec4 uWxF; uniform vec4 uWxL; uniform vec3 uWxSt; uniform vec2 uWxR;
#ifdef WX_HI
uniform vec3 uWxQ;
#endif
vec3 wxSky(vec3 d,float sm){ float el=max(d.y,0.0), sd=max(dot(d,uWxSun),0.0);
  vec3 c=mix(uWxHor,uWxTop,pow(el,0.45));
  c+=uWxSc*uWxK.w*(0.05*pow(sd,4.0)+0.55*pow(sd,48.0)*(1.0+3.0*sm));
  if(uWxPo>0.5){ float u=fract((atan(d.x,d.z)-atan(uWxSun.x,uWxSun.z))*0.15915494+0.5), v=pow(min(el*0.63661977,1.0),0.6); vec4 pc=texture2D(uWxP,vec2(u,1.0-v)); c=mix(c,pc.rgb*uWxT,pc.a*(1.0-uWxK.x*(0.35+0.45*smoothstep(0.30,0.80,el)))); }   /* (while it rains the drops break the mirror: its clouds a third softer, over the zenith four fifths: from above the
     dome's white blocks of cloud made the pools snow) */
  if(uWxK.x>0.5) c=min(c,uWxHor*1.12);   /* (and no cloud in the water brighter than the low sky the eye sees beside it) */
  return c; }
/* what the water shows in the direction d: the sky as the dome draws it (r3d-sky.js: its gain uK, then SKY_FILM where the picture goes through the film; measured: 0.9 of the sky at the same angle); at its foot a ragged band of far land
   1 to 7 degrees high (a stadium: the stands to 25 degrees, and the lamp banks above them, which no film holds down) */
vec3 wxMirror(vec3 d){ vec3 c=wxSky(d,0.0); float el=d.y, az=atan(d.x,d.z+1e-6);
  if(uWxK.z<0.5){ float hz=0.060+0.035*sin(az*2.0+1.3)+0.018*sin(az*5.0+0.4)+0.007*sin(az*17.0+2.0); c=mix(c,uWxSt,smoothstep(hz+0.012,hz-0.006,el));
#ifdef WX_HI
    if(uWxF.y>0.0){ float ht=uWxF.y*(0.150+0.45*(hz-0.060)+0.050*abs(fract(az*9.0+0.3*sin(az*31.0))-0.5)); c=mix(c,uWxSt*vec3(0.40,0.44,0.38),0.88*smoothstep(ht+0.020,ht-0.020,el)); }   /* (the woods behind the track: dark in the water up to 9 degrees, with a ragged top; above them the grey sky: a pool is no white paper) */
#endif
    }
  else { float cr=fract(sin(floor(az*57.3)*12.9898+floor(el*90.0)*78.233)*43758.55); c=mix(c,uWxSt*(0.70+0.60*cr),smoothstep(0.46,0.36,el)); }   /* (a stadium: its stands, a crowd in the lamps' light, speckled) */
  c*=uWxF.x;
#ifdef WX_HI
  { float L=max(dot(c*uWxQ.z,vec3(0.3,0.6,0.1)),1e-5); c*=uWxQ.x*pow(L,uWxQ.y-1.0); }
#else
#ifdef TONE_MAPPING
  { float L=max(dot(c*toneMappingExposure,vec3(0.3,0.6,0.1)),1e-5); c*=0.37658*pow(L,-0.258065); }
#endif
#endif
  c*=vec3(0.99,0.985,0.98);
#ifdef WX_HI
  c*=0.66;   /* (measured beside the drawn sky at the low angle: the water was half as bright again as what it mirrors) */
  if(uWxK.z>0.5){ float a=fract(az*1.909859)-0.5, e=el-uWxF.y, lc=abs(cos(a*203.0)), lr=abs(cos(e*126.0)); lc*=lc; lc*=lc; lr*=lr; lr*=lr;
    c+=uWxL.rgb*(0.60*exp(-a*a*260.0-e*e*400.0)*(0.15+0.85*lc*lc*lr*lr)+0.025*exp(-e*e*20.0)); }   /* (the cloud team's third pass: a bank is eight lamps across and four rows high: a small pool that lay in it whole was a white sticker) */
#else
  if(uWxK.z>0.5){ float a=fract(az*1.909859)-0.5, e=el-uWxF.y; c+=uWxL.rgb*(0.70*exp(-a*a*260.0-e*e*400.0)+0.025*exp(-e*e*20.0)); }   /* (the lamp banks round the rim, 3 degrees high, which the ripples break into streaks (6 high, a small pool was a white plate), and their glow in the wet air: a faint one, the pools are black between the lamps) */
#endif
  return c; }
/* the sky without its clouds, as the film shows it: the sheen of wet soil (a film of water, its picture of the sky blurred) */
vec3 wxSkyC(vec3 d){ vec3 c=mix(uWxHor,uWxTop,pow(max(d.y,0.0),0.45))*uWxF.x;
#ifdef WX_HI
  { float L=max(dot(c*uWxQ.z,vec3(0.3,0.6,0.1)),1e-5); c*=0.66*uWxQ.x*pow(L,uWxQ.y-1.0); }
#else
#ifdef TONE_MAPPING
  { float L=max(dot(c*toneMappingExposure,vec3(0.3,0.6,0.1)),1e-5); c*=0.37658*pow(L,-0.258065); }
#endif
#endif
  return c; }
/* the push under a water's edge: up to 0.4 m, most of it slow (a rut drifts 0.3 m over 15 m), a little of it short (7 cm over 3 m, 3 cm over 1.5 m): no edge runs straight, none wriggles */
vec2 wxJit(vec2 p){ return vec2(sin(p.x*0.37+p.y*0.8+1.4*sin(p.y*0.21+1.0))*0.30+sin(p.x*1.7-p.y*1.3+2.1)*0.07+sin(p.x*4.3+p.y*3.1+0.7)*0.03,
  sin(p.x*0.41+p.y*0.9+1.6*sin(p.x*0.13+2.0))*0.30+sin(p.x*1.9-p.y*2.1+0.3)*0.07+sin(p.x*4.1+p.y*2.9+1.9)*0.03); }
/* soft lumps of noise, no sine's grid: a hash without sin (r3d-track.js mxHs) */
float wxH(vec2 p){ p=fract(p*vec2(443.897,441.423)); p+=dot(p,p.yx+19.19); return fract((p.x+p.y)*p.x); }
float wxN(vec2 p){ vec2 i=floor(p), f=p-i; f=f*f*(3.0-2.0*f); return mix(mix(wxH(i),wxH(i+vec2(1.0,0.0)),f.x),mix(wxH(i+vec2(0.0,1.0)),wxH(i+vec2(1.0,1.0)),f.x),f.y); }
/* the same noise with its slope (per unit of p): x = the noise, yz = its slope. The water's edge is measured with it: the screen's own slopes (dFdx) hold for four pixels at a time, and a distance
   made of them stepped every second pixel (the saw teeth along the long pools, review 2) */
vec3 wxNd(vec2 p){ vec2 i=floor(p), f=p-i, u=f*f*(3.0-2.0*f), du=6.0*f*(1.0-f); float a=wxH(i), b=wxH(i+vec2(1.0,0.0)), c=wxH(i+vec2(0.0,1.0)), d=wxH(i+vec2(1.0,1.0)), k=a-b-c+d;
  return vec3(a+(b-a)*u.x+(c-a)*u.y+k*u.x*u.y,du*vec2(b-a+k*u.y,c-a+k*u.x)); }
/* a slope on the screen (s: per pixel across, per pixel down) as one on the ground (per metre of world x, z); jx, jy = the pixel's footprint (straight lines of the mesh: they hold over the four) */
vec2 wxGw(vec2 s,vec2 jx,vec2 jy){ float D=jx.x*jy.y-jx.y*jy.x; D=D<0.0?min(D,-1e-12):max(D,1e-12); return vec2(s.x*jy.y-s.y*jx.y,s.y*jx.x-s.x*jy.x)/D; }
/* rain on the water: a drop a cell of 32 cm every second and a third, its ring spreading to 13 cm and flattening; only near the lens, where a pixel is under a centimetre (m = metres a pixel) */
vec2 wxRing(vec2 p,float m){ if(uWxR.y<0.5||uWxK.x<0.5||m>0.012) return vec2(0.0);
  vec2 q=p*3.1, i=floor(q), f=q-i-0.5; float h=wxH(i+vec2(17.0,5.0)), t=fract(uWxR.x*0.75+h*7.0);
  vec2 r=f-(vec2(fract(h*13.7),fract(h*29.3))-0.5)*0.30; float l=length(r), w=(l-0.04-t*0.40)*15.0;
  return r/max(l,1e-3)*w*exp(-w*w)*(1.0-t)*(1.0-t)*0.10*smoothstep(0.012,0.005,m); }
/* the water's light. lit = the mud under it as the light left it, V = to the eye, N = up (view space), t = the tilt of its face (world x, z), w = how deep (0 at the edge), bk = metres to its far edge along the look */
vec3 wxWater(vec3 lit,vec3 V,vec3 N,vec2 t,float w,float bk){
  vec3 N2=normalize(N+(viewMatrix*vec4(t.x,0.0,t.y,0.0)).xyz), D=(vec4(reflect(-V,N2),0.0)*viewMatrix).xyz; D.y=max(D.y,0.004); D=normalize(D);
  float c=clamp(dot(N2,V),0.0,1.0), q=1.0-smoothstep(0.05,0.75,c), F=mix(0.07+0.93*q*q,0.05+0.75*q*q*q,uWxF.z)*(0.55+0.45*w);   /* (uWxF.z = 1 on the phone's tiers: nearer to real water, dark until the look is flat: a bright sky made its pools white paper) */   /* (a third of the sky looking down, still two fifths at 60 degrees from the zenith (the least the art director allows:
     from above a puddle is dark glass, mud with the sky on it; at three quarters there it was snow), two thirds at 17 degrees over the ground, all of it at a flat look; at its very edge a film over the mud) */
  vec3 sk=mix(lit*0.45,wxMirror(D),smoothstep(0.05,0.11,bk*D.y/max(length(D.xz),1e-3)));   /* (a ray that leaves at a flat angle meets the bank, 8 cm high, before the sky: its face, in its own shade (lit it drew a pale ring)) */
#ifdef WX_HI
  return mix(lit*0.70+uWxHor*vec3(0.030,0.022,0.015),sk,F);   /* (the cloud team's third pass: the mud under it in the light that falls there, a little darker than the wet ground beside it: dark glass from the tower) */
#else
  return mix(lit*0.17+uWxHor*vec3(0.15,0.10,0.055),sk,F);
#endif
  }   /* (under it the mud, brown and thick: a track's water is not clear, and the prints of the tyres do not show through it) */
`;
/* the water on the dirt: coverage by the lowness of the ground (hollows of the relief, the crumbs' cavity, the floor of a rut, the foot of a face) and long pools in the ruts and wider ones laid by the riding
   line's own coordinates; its edge in metres (each field over its own slope: wxNd), a pixel soft; the rim outside it, 15 cm */
const PUD=`float mxHol=mxT.b*mix(1.0,mxC.a,0.024)+0.12*mxMc;
#ifdef MX_RUT
mxHol-=0.34*mxDp+0.10*mxPo;
#endif
vec2 mxJx=dFdx(vWxz), mxJy=dFdy(vWxz), mxVtx=dFdx(vTm), mxVty=dFdy(vTm); float mxPm=max(length(mxJx),length(mxJy)), mxPc0=(mxC.r-0.5)*smoothstep(0.03,0.012,mxPm);   /* (metres a pixel; the crumbs only where a pixel is smaller than a crumb: further off they flicker) */
vec2 mxPj=wxJit(vTm);
float mxPw=(sin(vWxz.x*1.7+2.3*sin(vWxz.y*1.3+0.4))*sin(vWxz.y*1.9+2.0*sin(vWxz.x*1.1+1.1))+0.5*sin(vWxz.x*5.3+vWxz.y*3.7))*0.045;
float mxPth=mix(0.20,0.52,uWetK.y), mxPe=mxHol+mxPw+0.06*sin(vWxz.x*0.21+1.3*sin(vWxz.y*0.17))*sin(vWxz.y*0.19+0.9)+mxPc0*0.007;
#ifdef MX_START
mxPe+=0.09;
#endif
float mxPg0=(mxPth-mxPe)*4.0;   /* (> 0: under the water line of the hollows) */
/* (pools in the ruts, 35 to 50 cm wide, in pieces of 1.6 to 4.7 m with gaps between, in six ruts of ten, each rut its own; vTm = metres along and across the track. No two ruts the same distance apart, 0.85 to 3.5 m:
   the spacing may not fold back (it did, 1.5 times over: where it stood still a rut became a ribbon of one width, review 2)). mxVgc: its slope per metre along and across */
float mxPA=vTm.x+mxPj.x, mxPS=vTm.y+mxPj.y+0.16*sin(vTm.y*1.7+0.9)+0.06*sin(vTm.y*3.9+2.0), mxPk0=floor(mxPS*0.7321127+0.5), mxPh=fract(sin(mxPk0*91.37+3.1)*43758.55);
float mxVa1=mxPA*0.55+mxPh*6.0, mxVa2=mxPA*1.6+mxPh*11.0; mxPS+=0.10*sin(mxVa1)+0.05*sin(mxVa2);   /* (each rut wanders 15 cm to the sides over 5 to 10 m) */
float mxPi=mxPS*4.6, mxVn=-4.6*sin(mxPi), mxVb1=mxPA*(1.0+0.3*mxPh)+mxPh*20.0, mxVb2=mxPA*3.3+mxPh*7.0, mxVb3=mxPA*(0.35+0.4*mxPh)+mxPh*40.0+0.7*sin(mxPA*0.19+mxPh*9.0);
float mxVx=sin(mxVb1)+0.5*sin(mxVb3), mxVt=clamp((mxVx+0.35)/0.7,0.0,1.0);
float mxVc=cos(mxPi)-0.62+0.85*mxVt*mxVt*(3.0-2.0*mxVt)-0.80+0.12*sin(mxVb2)-step(mxPh,0.40)*2.0;   /* (pools like capsules, 1.6 to 4.7 m: one width along most of their length, round at their ends (a sine's
   slow swell drew teardrops with needle points, review 3), a gap as long again; mxVx: where along the rut they lie) */
vec2 mxVgc=vec2(mxVn*(0.055*cos(mxVa1)+0.08*cos(mxVa2))+0.85*6.0*mxVt*(1.0-mxVt)/0.7*((1.0+0.3*mxPh)*cos(mxVb1)+(0.175+0.2*mxPh)*cos(mxVb3))+0.396*cos(mxVb2),mxVn*(1.0+0.272*cos(vTm.y*1.7+0.9)+0.234*cos(vTm.y*3.9+2.0)));
float mxVfc=1.0-smoothstep(0.03,0.08,mxPm);   /* (further off than a pixel of 3 cm a rut's thread of water fades (it broke into crawling bars); faded, not cut: a cut there was a line across the screen in steps of two pixels) */
/* (wider pools where the ground lies flat: round lumps 2 to 8 m, few (a fifth of the straight was too many: snow from the tower); mxVgb: their slope per metre of world x, z) */
vec2 mxPx=vWxz+mxPj.yx*0.6; vec3 mxVn1=wxNd(mxPx*0.30), mxVn2=wxNd(mxPx*0.85+vec2(7.1,3.3)), mxVn3=wxNd(vWxz*3.1+vec2(2.3,8.1));
float mxVb=((mxVn1.x-0.5)+(mxVn2.x-0.5)*0.18-0.27)*2.2+mxPw*0.8; vec2 mxVgb=(mxVn1.yz*0.30+mxVn2.yz*0.153)*2.2;
float mxVr=(mxVn3.x-0.5)*0.30; vec2 mxVgr=mxVn3.yz*0.93; mxVc+=mxVr; mxVb+=mxVr; mxVgb+=mxVgr;   /* (both ragged at their edge in lumps of 25 cm, as the clods break it: a pool of one width with a clean edge read as a drain) */
float mxVk=(uWetK.y-0.85)*0.45;   /* (a day after the rain (puddles 0.3) keeps a pool here and there: at 0.6 a step it kept one in twenty) */
#ifdef MX_START
mxVk-=0.10;
#endif
#ifdef FLAT_SHADED
float mxPup=abs(dot(normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition))),normalize((viewMatrix*vec4(0.0,1.0,0.0,0.0)).xyz)));
#else
float mxPup=abs(dot(normalize(vNormal),normalize((viewMatrix*vec4(0.0,1.0,0.0,0.0)).xyz)));
#endif
#ifdef MX_HI
float mxLev=smoothstep(0.9945,0.9986,mxPup+(mxVn2.x-0.5)*0.004);   /* (the cloud team's third pass: all of it under 3 degrees, none past 6: it lay on the side of a hill, down a berm and on a roller's face; the pools' own noise bends the line where the slope begins) */
#else
float mxLev=smoothstep(0.958,0.991,mxPup);   /* (water lies on the level: all of it under 8 degrees, none past 17) */
#endif
#ifndef FLAT_SHADED
{ vec3 mxNw=normalize((vec4(vNormal,0.0)*viewMatrix).xyz); vec2 mxNa=dFdx(mxNw.xz), mxNb=dFdy(mxNw.xz); float mxDt=mxJx.x*mxJy.y-mxJx.y*mxJy.x;
  float mxDv=(mxNa.x*mxJy.y-mxNb.x*mxJx.y-mxNa.y*mxJy.x+mxNb.y*mxJx.x)/(abs(mxDt)>1e-9?mxDt:1e-9);   /* (L8: the divergence of the ground's tilt: over 0 where it is domed (a jump's crest, a berm's top), under 0 in a hollow) */
  mxLev*=1.0-smoothstep(0.012,0.045,mxDv); }   /* (a crest sheds its water: it runs off both ways) */
#endif
/* (it gathers in the hollows; the crumbs show through its edge at a fifth of what they did: no zebra in it; the slope lowers the field, so the edge it makes wanders with the rest) */
float mxVe=(0.88-mxT.b)*0.18-mxPc0*0.25-(1.0-mxLev)*1.6, mxVew=fwidth(mxVe)*0.6, mxVFc=mxVc+mxVk+mxVe, mxVFb=mxVb+mxVk+mxVe;
vec2 mxVsc=vec2(dot(mxVtx,mxVgc)+dot(mxJx,mxVgr),dot(mxVty,mxVgc)+dot(mxJy,mxVgr)), mxVsb=vec2(dot(mxJx,mxVgb),dot(mxJy,mxVgb));   /* (the fields' slopes on the screen, per pixel) */
float mxVuc=clamp(0.5+mxVFc/max((abs(mxVsc.x)+abs(mxVsc.y))*1.2+mxVew,1e-4),0.0,1.0)*mxVfc, mxVub=clamp(0.5+mxVFb/max((abs(mxVsb.x)+abs(mxVsb.y))*1.2+mxVew,1e-4),0.0,1.0);   /* (the edge where a field crosses, a pixel soft) */
float mxPg=mxPg0-(1.0-mxLev)*4.0;   /* (a rut is deep: its water only where the ground is level, never down a whoop's face or a berm) */
float mxPu1=max(mxVuc,mxVub), mxPu2=clamp(0.5+mxPg/max(fwidth(mxPg0)*1.4,1e-4),0.0,1.0);
vec2 mxVwc=wxGw(mxVsc,mxJx,mxJy); float mxVdc=mxVFc/max(length(mxVwc),0.3), mxVdb=mxVFb/max(length(mxVgb),0.3);   /* (metres to the edge, + inside: the field over its slope) */
float mxPd=mxPu1>=mxPu2?(mxVuc>=mxVub?mxVdc:mxVdb):mxPg*0.25; vec2 mxPn=mxPu1>=mxPu2?(mxVuc>=mxVub?mxVwc/max(length(mxVwc),1e-6):mxVgb/max(length(mxVgb),1e-6)):vec2(0.0);   /* (and the way into the water) */
float mxPud=uWetK.y>0.0?max(mxPu1,mxPu2):0.0;
float mxVrc=clamp(1.0+mxVdc/0.15,0.0,1.0), mxVrb=clamp(1.0+mxVdb/0.15,0.0,1.0), mxPr2=clamp(1.0+mxPg/0.30,0.0,1.0), mxPrim=uWetK.y>0.0?max(max(mxVrc*mxVrc*mxVfc,mxVrb*mxVrb),0.6*mxPr2*mxPr2)*(1.0-mxPud)*(0.35+0.65*mxLev):0.0;   /* (the wet ring: darkest at the water, gone at 15 cm, no ink line) */`;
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
#ifdef MX_HI
  wlow*=smoothstep(0.906,0.985,mxPup);   /* (the ruts shine more only where water stays in them: down a jump's face the riders' line was a grey waterfall) */
#endif
  float wf=(0.35+0.65*max(wlow,mxPrim))*smoothstep(0.2,0.5,uWetK.x)*(1.0-mxPud); vec3 wfS=wxSkyC(reflect(wG,vec3(0.0,1.0,0.0)));
#ifdef MX_HI
  wf*=0.05+0.27*pow(1.0-wc,3.0); wfS*=vec3(1.0,0.92,0.83);   /* (the PS5 look: mud stays mud: half the sky it held, seen through its own brown; it was pale violet from the side) */
#else
  wf*=0.10+0.66*pow(1.0-wc,3.0);
#endif
  outgoingLight=mix(outgoingLight,wfS,wf);   /* (the sheen of a wet ground: a film of water that holds the sky, dull from above, bright toward a flat look, most in the bottoms of the ruts and the hollows) */
  if(uWxK.x>0.5&&uWxK.z<0.5) outgoingLight+=(vec3(0.016,0.017,0.019)*(0.25+1.1*wGl)+uWxSc*uWxK.w*0.12*wGb*smoothstep(0.20,0.55,wh))*smoothstep(0.10,0.50,wh)*(0.35+0.65*(1.0-wc))*(1.0-mxPud)*(0.25+0.75*wFar); }   /* (the shine on the flanks of the wet crumbs and ruts that look to the light) */
if(mxPud>0.01||mxPrim>0.01){
  float wr=sin(vWxz.x*2.9+1.7*sin(vWxz.y*1.9))*sin(vWxz.y*4.3+1.3*sin(vWxz.x*2.3))+0.6*sin(vWxz.y*11.0+vWxz.x*0.7+2.0*sin(vWxz.x*3.1));
  vec2 wt=(mxC.gb-0.5)*0.01*smoothstep(0.03,0.012,mxPm)+vec2(0.004,-0.003)*wr+wxRing(vWxz,mxPm);   /* (the water is never quite still; the crumbs under it tilt it a fifth of what they did) */
  if(uWxK.z>0.5){ vec2 wsd=normalize(wG.xz+vec2(1e-5)), wsp=vec2(dot(vWxz,vec2(-wsd.y,wsd.x))*16.0,dot(vWxz,wsd)*3.5); wt+=wsd*(wxN(wsp)-0.5)*0.045+vec2(-wsd.y,wsd.x)*(wxN(wsp+vec2(5.2,1.3))-0.5)*0.015; }   /* (a stadium: the rain on the pools draws the lamps out in streaks toward the eye, broken; still water held them as white or grey plates) */
  float wq=-dot(mxPn,normalize(wG.xz+vec2(1e-5)));
  vec3 ww=wxWater(outgoingLight,wV,wN,wt,smoothstep(0.0,
#ifdef MX_HI
0.15
#else
0.06
#endif
,mxPd),1e3);   /* (no far bank: reckoned from the edge's own field it tore a pool into brown stripes and drew a dark rim round every one: art director, verdict 6) */
  ww+=uWxSc*uWxK.w*(1.0-uWxK.y)*wGb*smoothstep(0.15,1.05,wr+(mxC.r-0.5)*0.32)*(0.55+0.9*(1.0-wc))*0.5;
  outgoingLight=mix(outgoingLight,ww,clamp(mxPud+mxPrim*0.10*(1.0-wc),0.0,1.0)); }
`;
export function trackFs(f,look,hi){
  if(!(look&&look.puddles>0)) return f;
  const a="float mxPud=uWetK.y*smoothstep(0.80,0.50,mxT.b*mix(1.0,mxC.a,0.5)+0.12*mxMc);";
  if(f.indexOf(a)<0||f.indexOf("#include <opaque_fragment>")<0||f.indexOf("#include <alphamap_fragment>")<0) return f;
  f=f.replace(/uSheen\*mxPud\*\(fr\*0\.30\+sp\*uTun\.w\*8\.0\+0\.\d+\)/,"uSheen*(mxPud*0.0)");   /* (the sky does the shining now: the old lamp glare in the water is gone (a tenth of it still drew a pale ring where a pixel is half water)) */
  return f.replace("#include <common>","#include <common>\n"+(hi?"#define WX_HI\n":"")+PARS).replace(a,PUD).replace("#include <alphamap_fragment>",RIM+"#include <alphamap_fragment>").replace("#include <opaque_fragment>",MIR+"#include <opaque_fragment>");
}

/* ---------------- the meadow's trodden ground (r3d-out-meadow.js): its puddles, the same water ---------------- */
/* (they were grey-white patches with a soft edge over half the bare ground: a lit glow, not water. Now fewer, on the level only, an edge that wanders, a rim, and the sky in them) */
const LPUD=`vec2 wxQ=vGx+wxJit(vGx); vec3 wxA=wxNd(wxQ*0.42), wxB=wxNd(wxQ*1.2+vec2(4.0,9.0));
float wxW=smoothstep(0.3,0.9,uWet.x), wxS=(wxA.x-0.5)*1.0+(wxB.x-0.5)*0.30; vec2 wxG=wxA.yz*0.42+wxB.yz*0.36;   /* (the lumps and their slope per metre: the edge's distance from it, not from the screen's steps) */
float wxR=wr*0.40+n1*0.08-0.86-(1.0-smoothstep(0.62,0.92,wr))*1.0-(1.0-smoothstep(0.6,0.95,br))*1.0-fr*0.8-(1.0-wxW)*0.40-(1.0-smoothstep(0.970,0.992,vSl.y))*1.2-gzn*(1.0-gtr*smoothstep(0.60,0.80,mxvn(vGx*0.9+vec2(4.0,9.0))+n1*0.35))*0.8, wxF=wxS+wxR;
vec2 wxJx=dFdx(vGx), wxJy=dFdy(vGx), wxSs=vec2(dot(wxJx,wxG),dot(wxJy,wxG)); float wxGl=max(length(wxG),0.3);
wxLp=clamp(0.5+wxF/max((abs(wxSs.x)+abs(wxSs.y))*1.2+fwidth(wxR)*0.6,1e-4),0.0,1.0); wxLd=wxF/wxGl; wxLn=wxG/max(length(wxG),1e-6); wxLm=max(length(wxJx),length(wxJy));
float wxRm=clamp(1.0+wxLd/0.15,0.0,1.0); wxRm*=wxRm*(1.0-wxLp);
c=mix(c,c*vec3(0.62,0.55,0.48),0.70*wxRm); c=mix(c,c*0.40,wxLp);`;
const LMIR=`if(wxLp>0.01){ vec3 wV=normalize(vViewPosition), wN=normalize((viewMatrix*vec4(0.0,1.0,0.0,0.0)).xyz), wG=(vec4(-wV,0.0)*viewMatrix).xyz; float wq=-dot(wxLn,normalize(wG.xz+vec2(1e-5)));
  outgoingLight=mix(outgoingLight,wxWater(outgoingLight,wV,wN,wxRing(vGx,wxLm),smoothstep(0.0,0.06,wxLd),1e3),wxLp); }
`;
export function landU(U,look,hi){ if(!look||!look.mood||!((look.mood.wet||0)>0.3)) return; trackU(U,look,hi); }
export function landFs(f,U){
  if(!U||!U.uWxOn) return f;
  const a="float pn=mxvn(vGx*0.62+vec2(4.0,9.0))", z="totalEmissiveRadiance+=uPud*fz*pd;", i=f.indexOf(a), j=i<0?-1:f.indexOf(z,i);
  if(j<0||f.indexOf("void main() {")<0||f.indexOf("void main() {")>i||f.indexOf("#include <opaque_fragment>",j)<0) return f;
  return f.slice(0,i).replace("#include <common>","#include <common>\n"+(U.uWxF.value.z>0.5?"#define WX_HI\n":"")+PARS).replace("void main() {","void main() {\n\tfloat wxLp=0.0, wxLd=-1.0, wxLm=1.0; vec2 wxLn=vec2(0.0,1.0);")+LPUD+f.slice(j+z.length).replace("#include <opaque_fragment>",LMIR+"#include <opaque_fragment>");
}

/* ---------------- the tyre marks (r3d-fx.js): no print on the water ---------------- */
/* (a wheel through a pool leaves no print on it: the scuffs lay their chevrons over the water, review 2). The mark's own pixel works out the pools' field where it lies, with the same noise
   (the round lumps and their ragged edge, the day's water, the level: the mark's face): over water it fades. The ruts' pools need the track's own metres, which a mark has not: there it stays */
const MKVS=`#include <project_vertex>
{ vec4 wxP=vec4(transformed,1.0);
#ifdef USE_INSTANCING
  wxP=instanceMatrix*wxP;
#endif
  vWxzM=(modelMatrix*wxP).xz; }`;
const MKFS=`#include <alphamap_fragment>
{ vec2 wxP=vWxzM; vec3 wxA=wxNd(wxP*0.30), wxB=wxNd(wxP*0.85+vec2(7.1,3.3)), wxC=wxNd(wxP*3.1+vec2(2.3,8.1));
  float wxU=abs(dot(normalize(vNormal),normalize((viewMatrix*vec4(0.0,1.0,0.0,0.0)).xyz))), wxF=((wxA.x-0.5)+(wxB.x-0.5)*0.18-0.27)*2.2+(wxC.x-0.5)*0.30+uWxMk.x-0.02-(1.0-WXLEV)*1.6;
  diffuseColor.a*=1.0-smoothstep(-0.05,0.30,wxF); }`;
export function marksMat(m,look,hi){
  if(!m||!look||!(look.puddles>0)) return;
  const k=(0.85*Math.max(0,Math.min(1,+look.puddles||0))-0.85)*0.45, U={value:new THREE.Vector2(k,1)};
  m.onBeforeCompile=function(sh){
    if(sh.vertexShader.indexOf("#include <project_vertex>")<0||sh.fragmentShader.indexOf("#include <alphamap_fragment>")<0||sh.fragmentShader.indexOf("vNormal")<0) return;
    sh.uniforms.uWxMk=U;
    sh.vertexShader=sh.vertexShader.replace("#include <common>","#include <common>\nvarying vec2 vWxzM;").replace("#include <project_vertex>",MKVS);
    sh.fragmentShader=sh.fragmentShader.replace("#include <common>","#include <common>\nuniform vec2 uWxMk; varying vec2 vWxzM;\nfloat wxH(vec2 p){ p=fract(p*vec2(443.897,441.423)); p+=dot(p,p.yx+19.19); return fract((p.x+p.y)*p.x); }\n"+
      "vec3 wxNd(vec2 p){ vec2 i=floor(p), f=p-i, u=f*f*(3.0-2.0*f), du=6.0*f*(1.0-f); float a=wxH(i), b=wxH(i+vec2(1.0,0.0)), c=wxH(i+vec2(0.0,1.0)), d=wxH(i+vec2(1.0,1.0)), k=a-b-c+d;\n"+
      "  return vec3(a+(b-a)*u.x+(c-a)*u.y+k*u.x*u.y,du*vec2(b-a+k*u.y,c-a+k*u.x)); }").replace("#include <alphamap_fragment>",MKFS.replace("WXLEV",hi?"smoothstep(0.9945,0.9986,wxU+(wxB.x-0.5)*0.004)":"smoothstep(0.958,0.991,wxU)"));
  };
  m.customProgramCacheKey=()=>"mx-marks-wx"+(hi?"2":""); m.needsUpdate=true;
}

/* ---------------- the rain: one draw call ---------------- */
export function makeRain(look,tier){
  let M; try{ M=moodOf(look); }catch(e){ return null; } if(!M||!(M.rain>0)) return null;
  const HI=tier!=="lo", N=HI?1500:300, g=new THREE.BufferGeometry(), P=new Float32Array(N*4*3), I=new Uint16Array(N*6), Sd=new Float32Array(N*4*2);
  let s=2166136261>>>0; const rnd=()=>{ s=Math.imul(s^(s>>>15),2246822519)>>>0; s^=s>>>13; s=Math.imul(s,3266489917)>>>0; s^=s>>>16; return (s>>>0)/4294967296; };
  for(let i=0;i<N;i++){ const a=rnd(), b=rnd(), c=rnd(); for(let k=0;k<4;k++){ P[(i*4+k)*3]=a; P[(i*4+k)*3+1]=b; P[(i*4+k)*3+2]=c; Sd[(i*4+k)*2]=k&1; Sd[(i*4+k)*2+1]=k>>1; }
    const o=i*4; I.set([o,o+1,o+2,o+1,o+3,o+2],i*6); }
  g.setAttribute("position",new THREE.BufferAttribute(P,3)); g.setAttribute("aC",new THREE.BufferAttribute(Sd,2)); g.setIndex(new THREE.BufferAttribute(I,1));
  const U={uT:{value:0},uPx:{value:new THREE.Vector2(960,540)},uK:{value:M.rain},uC:{value:HI?(M.stadium?new THREE.Color(0.36,0.39,0.46):new THREE.Color(0.40,0.43,0.47)):new THREE.Color(M.stadium?0xb8c4dc:0xe6ebf2)}};
  const m=new THREE.ShaderMaterial({uniforms:U,transparent:true,depthTest:false,depthWrite:false,fog:false,side:THREE.DoubleSide,
    vertexShader:HI?`attribute vec2 aC; uniform float uT; uniform vec2 uPx; varying float vA; varying vec2 vC;
void main(){ float W=uPx.x, H=uPx.y, d=position.z, k=H/1080.0, r=fract(position.x*91.7), nr=step(0.965,d), md=smoothstep(0.45,0.96,d);   /* (three sorts: most of it far off, short, thin and faint; some nearer; one in thirty close to the lens, long and out of focus) */
  float len=mix(mix(16.0,58.0,md)*(0.7+0.6*r),170.0,nr)*k, wd=max(2.0,mix(mix(2.0,2.9,md),7.0,nr)*k), sp=mix(mix(0.85,1.7,md),2.6,nr)*(0.93+0.14*r);
  float sl=0.2126+(fract(position.y*57.3)-0.5)*0.075, s=fract(position.y+uT*sp), cy=H*(1.1-1.2*s), cx=(position.x*1.2-0.2)*W+(1.1*H-cy)*sl;
  vec2 dir=normalize(vec2(sl,-1.0)), nrm=vec2(-dir.y,dir.x), p=vec2(cx,cy)+dir*(aC.y-0.5)*len+nrm*(aC.x-0.5)*wd;
  vA=mix(mix(0.15,0.27,md)*(0.55+0.9*r),0.07,nr); vC=aC; gl_Position=vec4(p.x/W*2.0-1.0,p.y/H*2.0-1.0,0.0,1.0); }`:`attribute vec2 aC; uniform float uT; uniform vec2 uPx; varying float vA; varying vec2 vC;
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
