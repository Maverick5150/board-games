/* MOTOCROSS WAR 3D - THE DIRT AND ITS LIGHT, OUTDOORS (owner: dirt). Two things a photograph of a motocross track has and ours had not:
   (1) HOW BRIGHT THE GROUND IS. A venue's palette (venues.js) runs from the black loam of Millville to the pale sand of Southwick, 1 : 12; a camera brings them together (the ground of the owner's pictures lies at 0.26 to 0.32,
       whatever the soil), and since the film of version 133 answers a brightness with its power 1.55 the pale places had burnt out to white and the dark ones were a hole. So: soilTone() draws a row of the palette together
       (the soils keep their order and their hue; what is darkened grows a little richer in colour, as moist earth does), and groundLight() works out what is left, from the light that really falls on flat ground there and through
       the view's own film: whoever changes the light or the film later, the ground stays where it belongs. One uniform, set when the light of a place is set; nothing per frame.
   (2) EVERY LUMP HAS A LIT SIDE AND A SHADOW. The loose dirt is a heap of crumbs and clods with a sun's light BAKED in (r3d-dirt-soil.js). A place has one sun for the whole race, so the tile is simply TURNED until its baked sun stands
       where the round's sun stands (sunTurn): one tile for every hour and every direction, no read more in the shader. Under a grey sky the lumps' light is softer, by the sun's real share of the light (uGk.y).
   Pictures only: the race model never reads any of this. */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;
const lum=c=>c[0]*0.3+c[1]*0.59+c[2]*0.11, clamp=(x,a,b)=>x<a?a:x>b?b:x, sstep=(a,b,x)=>{ x=clamp((x-a)/(b-a),0,1); return x*x*(3-2*x); };
const linOf=h=>{ const c=new THREE.Color(h); return [c.r,c.g,c.b]; }, hexOf=c=>"#"+new THREE.Color().setRGB(clamp(c[0],0,1),clamp(c[1],0,1),clamp(c[2],0,1)).getHexString();

/* a row of the palette [dry, body, moist, wet] (hex) drawn together: the body's brightness goes to 0.085 (a dark loam) .. 0.120 (a pale sand); look.dirtY = how pale the soil really is */
export function soilTone(trk,look){
  if(!trk||typeof trk[1]!=="string"||trk[1][0]!=="#") return trk;
  const Y=Math.max(0.004,lum(linOf(trk[1]))), Y2=0.085*Math.pow(clamp(Y,0.02,0.32)/0.03,0.15), p=1+0.22*Math.log(Y/Y2)/Math.log(3); if(look) look.dirtY=Y;
  const pw=c=>c.map(x=>Math.pow(Math.max(1e-5,x),p)), Yb=lum(pw(linOf(trk[1]))); if(look) look.trk0=trk;
  return trk.map((h,i)=>{ if(typeof h!=="string"||h[0]!=="#") return h; const c=pw(linOf(h)), r=Math.max(1e-4,lum(c)/Yb), k=Y2/Yb*Math.pow(r,(i===0?0.62:0.82)-1); return hexOf(c.map(x=>x*k)); });   /* (the film doubles every step in brightness: the dry crust and the damp line stay nearer to the body) */
}
/* the ground's own gain (x) and how hard the light on its lumps is (y): a uniform a venue's materials share (track, start, lumps) */
export function groundU(look){ return look?look.dirtU||(look.dirtU={value:new THREE.Vector2(1,1)}):{value:new THREE.Vector2(1,1)}; }
/* r3d-track.js tells how the built ground is coloured (linear, its middle) */
export function groundRef(look,c){ if(look) look.dirtRef=[c[0],c[1],c[2]]; }
/* where the flat, sunlit ground of a soil belongs in the finished picture (0..1, as the eye sees it): the ruts and the shade pull the picture's middle a little under it */
/* (the PS5 look: the phone's tiers a step darker, the middle of his seven grounds lies at 0.20 to 0.32) */
const want=(look,full)=>(full?0.265:0.30)+0.09*sstep(0.05,0.28,look.dirtY!=null?look.dirtY:0.1)-0.02*clamp(look.wet||0,0,1);
/* r3d-look.js calls this whenever it has set the lights of a venue: S = {sun, hemi, amb, fill, SUN}, film(r, g, b, exposure, out) = the view's own curve, full = the lit tiers (their sky map adds light of its own) */
export function groundLight(look,S,film,e,full){
  if(!look||!look.dirtU||!look.dirtRef) return; const R=look.dirtRef, sy=Math.max(0.05,S.SUN.y), fy=Math.max(0,S.fill.position.y)/Math.max(1,S.fill.position.length()), C=["r","g","b"], o=[0,0,0], q=[0,0,0];
  const up=l=>l&&l.intensity>0?l.intensity*Math.max(0,l.position.y)/Math.max(1e-3,l.position.length()):0, ru=up(S.rim), ku=up(S.kick);   /* (part 8: the lit tiers' rim and kick light the flat ground too: counted, or the ground came out a third brighter there than on the TV) */
  for(let i=0;i<3;i++) q[i]=R[i]/Math.PI*(S.sun.intensity*sy*S.sun.color[C[i]]+S.hemi.intensity*S.hemi.color[C[i]]+S.amb.intensity*S.amb.color[C[i]]+S.fill.intensity*fy*S.fill.color[C[i]]+(ru?ru*S.rim.color[C[i]]:0)+(ku?ku*S.kick.color[C[i]]:0));
  const solve=(e1,T)=>{ let lo=0.02, hi=30; for(let n=0;n<40;n++){ const k=Math.sqrt(lo*hi); film(q[0]*k,q[1]*k,q[2]*k,e1,o); if(0.2126*o[0]+0.7152*o[1]+0.0722*o[2]<T) lo=k; else hi=k; } return Math.sqrt(lo*hi); }, K=solve(e,want(look,full));
  if(full&&S.flags) look.airK=clamp(K/solve(e*1.42/(S.flags.exposure||1.42),want(look,false)),0.4,3);   /* (the dirt in the air: r3d-fx.js was tuned beside the ground of exposure 1.42; this is how much more light it needs now to stay the ground's own soil) */
  if(full&&look.soilU) for(const s of look.soilU) s.u.value.set(s.c[0]*look.airK,s.c[1]*look.airK,s.c[2]*look.airK);
  const sl=S.sun.intensity*sy*(0.3*S.sun.color.r+0.6*S.sun.color.g+0.1*S.sun.color.b), hl=S.hemi.intensity*(0.3*S.hemi.color.r+0.6*S.hemi.color.g+0.1*S.hemi.color.b)+S.amb.intensity;
  look.dirtU.value.set(clamp(K*(full?FULL:1),0.35,2.8),clamp(sl/Math.max(1e-3,sl+hl)/0.64,0.45,1.1));
}
const FULL=1.0;   /* (measured at Southwick and Millville: the sky map of the lit tiers adds a little of its own. Part 8: since the outdoor ground takes 30 % of the sky map (r3d-track.js MXIBL) and the rim and kick are counted, the ground at "high" came out 12 % darker than on the TV at High Point: no cut) */

/* the turn that lays the tile's +u toward the sun: u = c x + s z, v = -s x + c z (metres) */
export function sunTurn(look){ const d=look&&look.sunDir||[-160,90,90], l=Math.hypot(d[0],d[2])||1; return new THREE.Vector2(d[0]/l,d[2]/l); }

/* SOIL IS NO SHEET OF PAPER: its crumbs shade each other, so a wall that looks into a low sun is brighter than the flat, but not three times as bright (the law of a rough surface, Oren and Nayar, as one power). Outdoors only, for the ground
   (r3d-track.js) and for every lump that lies on it */
export const ROUGH_SOIL="#ifndef MX_STAD\n#if NUM_DIR_LIGHTS > 0\n{ float fl=max(dot((viewMatrix*vec4(0.0,1.0,0.0,0.0)).xyz,directionalLights[0].direction),0.10), nl=max(dot(normal,directionalLights[0].direction),0.0); reflectedLight.directDiffuse*=pow((nl+0.05)/(fl+0.05),-0.34); }\n#endif\n#endif\n";
/* the lumps on the ground (r3d-dirt-pebbles.js, r3d-track.js clodsFor, r3d-phonegfx.js) are the ground's own soil: as dark as it is, damp inside (LUMP_DK), with its gain and its light. lumpTones: [dry, body, moist] or null (a stadium has its own) */
export const LUMP_DK=0.60;
/* (part 8: the phone's crumbs and clods (r3d-phonegfx.js) have a real shade, from a shadow map and their own sides: at LUMP_DK, the sky's light a tenth and their faces flat they were black glass shards.
   Now the soil's own tone at 0.86, a third of the sky in their shade (lumpSoil), and their normals two thirds those of a round lump: a lit shoulder and a dark side, as the look target asks) */
const LUMP_PH=0.86;
export function lumpTones(look){ return look&&look.trk?[0,1,2].map(i=>{ const c=mudOn(soilRich(linOf(look.trk[i]),i===0,LUMP_PH),look); return new THREE.Color(c[0],c[1],c[2]); }):look&&look.soilRGB?[0,1,2].map(i=>{ const c=look.soilRGB[i]; return new THREE.Color(c[0],c[1],c[2]); }):null; }   /* (a stadium of the lit tiers: r3d-track.js has set its soil) */
/* (part 8, the art director: "the outdoor track is too grey and pale", the middle of the ground at saturation 0.12 to 0.39 where his pictures have 0.45 and more. The palettes of venues.js are pale, greyish brown;
   the ground was even drawn 16 % toward grey. Now it keeps its venue's brightness and a part of its own hue, but its colour is drawn 60 % (the dry crust 48 %) toward a damp, rich brown, #603d24, the middle of
   #5d3b21 .. #6b4a30: Millville stays black, Southwick sandy, Budds Creek red; none of them grey. Linear rgb in and out, k = how dark (the ground 0.62, a lump 0.60)) */
const RICH=(()=>{ const c=linOf("#603d24"), l=lum(c); return c.map(x=>x/l); })();
export function soilRich(a,dry,k){ const l=lum(a), p=dry?0.48:0.6, r=a.map((x,i)=>{ const q=x/Math.max(1e-6,l); return Math.max(0.10,q+(RICH[i]-q)*p); }), m=l/lum(r)*(k==null?1:k); return r.map(x=>x*m); }
/* (the PS5 look) RAIN: his day in the rain is grey-brown mud (#584c4e, colour 0.27; ours 0.45): the soil of the place six tenths of the way to it, as bright as it was. The phone's tiers only: the ground's shader takes it as uHc, its lumps in their colours */
const MUD=(()=>{ const c=linOf("#5c5048"), l=lum(c); return c.map(x=>x/l); })();
export function mudTint(look){ const M=look&&look.mood; if(!(look&&look.trk&&M&&M.rain)) return [1,1,1]; const a=soilRich(linOf(look.trk[1]),false,1), l=lum(a), t=a.map((x,i)=>x+(MUD[i]*l-x)*0.60), m=l/lum(t); return t.map((x,i)=>x*m/a[i]); }
const mudOn=(c,look)=>{ const t=mudTint(look); return [c[0]*t[0],c[1]*t[1],c[2]*t[2]]; };
export {mudOn};
/* the bare soil beside the track (r3d-out-meadow.js: vec3 uniforms) belongs to the track: as bright beside it as it was painted, whatever the view's exposure (airK, groundLight), and the same mud on a wet day. The phone's tiers only */
export function soilAir(look,us){ const S=look.soilU||(look.soilU=[]), k=look.airK||1; for(const u of us){ const v=u.value, c=mudOn([v.x,v.y,v.z],look); S.push({u,c}); if(S.length>18) S.shift(); v.set(c[0]*k,c[1]*k,c[2]*k); } }
/* (the PS5 look) a STADIUM's lumps at the lit tiers lie in the light of the floor they came from: they were painted in the soil's raw colour, two to three times as bright as the ground: pale gravel on dark clay. One uniform for the
   clods, the pebbles and the phone's crumbs; r3d-track.js sets x (the ground's own gain, a little drier on top) when it builds the lanes */
/* and its colour: the clay of venues.js came out orange on the screen (#4c2a17, colour 0.68; his two stadiums #48372d and #654e40: 0.44 and 0.38). Red down, green and blue up, the brightness kept: a dark, dull brown.
   The ground's shader takes it as a uniform (uHc), everything that lies on it or flies off it takes it in its own colours (stadSoil) */
export const STAD_TINT=[0.92,1.16,1.46];   /* (2026-12-28: warmer again: on the page Anaheim's floor stood at red to blue 1.15, grey like gravel; the brown of the PS5 pictures is at 1.45 to 2.3) */
export function stadSoil(c){ return [c[0]*STAD_TINT[0],c[1]*STAD_TINT[1],c[2]*STAD_TINT[2]]; }
export function stadU(look){ return look?look.lumpU||(look.lumpU={value:new THREE.Vector2(1,1)}):{value:new THREE.Vector2(1,1)}; }
/* (the PS5 look) A LUMP IS NO CUT STONE: near the lens the twenty faces of a clod were to be seen. Two sizes of crumbs, drawn in the lump's own space, break its light and its colour; under a third of a pixel they fade away.
   One noise in the shader, only on the lumps' own pixels; the phone's tiers only */
/* one uniform for all the lumps of a place. x: the light that comes to a lump's dark side from the ground round it (and in a stadium from the other lamps), a share of what falls on level ground; y: how much of the main light its lit side takes;
   z: its own brightness. Measured against the ground right behind them (the same picture with and without them, HIGH): in a stadium the half of a clod that is turned away from the lamps had a twelfth of the ground's light, pieces of coal;
   outdoors on a dry day every clod was seven times as bright as the soil it came from, pale stones: the ground's gain (dirtU) makes up for its own dark relief, a clod has none */
export function lumpLight(look){ if(!look) return {value:new THREE.Vector3(0.5,1,1)}; if(look.lpU) return look.lpU; const w=clamp(+((look.mood&&look.mood.wet)||look.wet||0)/0.9,0,1); return look.lpU={value:look.trk?new THREE.Vector3(0.25,1,0.45+0.50*w):new THREE.Vector3(0.90,0.55,1.8)}; }
export function crumbly(sh,look){ sh.uniforms.uLp=lumpLight(look);
  sh.vertexShader=sh.vertexShader.replace("#include <common>","#include <common>\nvarying vec3 vLp;").replace("#include <begin_vertex>","#include <begin_vertex>\nvLp=position*2.7;\n#ifdef USE_INSTANCING_COLOR\nvLp+=fract(instanceColor*913.0)*9.0;\n#endif");
  sh.fragmentShader=sh.fragmentShader.replace("#include <common>","#include <common>\nvarying vec3 vLp;\nuniform vec3 uLp;\nfloat lpH(vec3 p){ p=fract(p*vec3(0.1031,0.1030,0.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }\nfloat lpN(vec3 p){ vec3 i=floor(p), f=p-i; f=f*f*(3.0-2.0*f); vec2 e=vec2(1.0,0.0); return mix(mix(mix(lpH(i),lpH(i+e.xyy),f.x),mix(lpH(i+e.yxy),lpH(i+e.xxy),f.x),f.y),mix(mix(lpH(i+e.yyx),lpH(i+e.xyx),f.x),mix(lpH(i+e.yxx),lpH(i+e.xxx),f.x),f.y),f.z); }")
    .replace("#include <aomap_fragment>","{ vec3 bu=normalize((viewMatrix*vec4(0.0,1.0,0.0,0.0)).xyz), bl=ambientLightColor*0.5;\n#if NUM_HEMI_LIGHTS > 0\n bl+=getHemisphereLightIrradiance(hemisphereLights[0],bu);\n#endif\n#if NUM_DIR_LIGHTS > 0\n bl+=directionalLights[0].color*max(0.0,dot(bu,directionalLights[0].direction));\n#endif\n reflectedLight.indirectDiffuse+=diffuseColor.rgb*RECIPROCAL_PI*bl*vec3(1.12,1.0,0.86)*uLp.x*(0.90-0.35*dot(normal,bu)); reflectedLight.directDiffuse*=uLp.y; reflectedLight.directDiffuse*=uLp.z; reflectedLight.indirectDiffuse*=uLp.z; }\n#include <aomap_fragment>")
    .replace("#include <normal_fragment_maps>","#include <normal_fragment_maps>\n{ float lpF=1.0-smoothstep(0.35,1.1,length(fwidth(vLp))); if(lpF>0.0){ float a=lpN(vLp), b=lpN(vLp+vec3(5.2,1.3,7.7)), c=lpN(vLp*2.3+vec3(9.1,3.7,2.2)); normal=normalize(normal+(vec3(a,b,c)-0.5)*1.05*lpF); diffuseColor.rgb*=mix(1.0,0.52+0.54*a+0.42*c,lpF); } }"); }
export function lumpSoil(m,look){ if(!(look&&look.trk)){ const V=stadU(look); m.userData.mx={uGk:V}; m.envMapIntensity=0.35;
    m.onBeforeCompile=sh=>{ sh.uniforms.uGk=V; sh.vertexShader=sh.vertexShader.replace("#include <beginnormal_vertex>","#include <beginnormal_vertex>\nobjectNormal=normalize(mix(objectNormal,normalize(position*vec3(1.0,1.6,1.0)+vec3(0.0,1e-4,0.0)),0.50));"); sh.fragmentShader=sh.fragmentShader.replace("#include <common>","#include <common>\nuniform vec2 uGk;").replace("#include <color_fragment>","#include <color_fragment>\ndiffuseColor.rgb*=uGk.x;"); crumbly(sh,look); };
    m.customProgramCacheKey=()=>"mx-lump-s2"; return m; }
  const U=groundU(look); if(m.envMapIntensity!=null&&m.envMapIntensity<0.3) m.envMapIntensity=0.3;
  m.onBeforeCompile=sh=>{ sh.uniforms.uGk=U; sh.vertexShader=sh.vertexShader.replace("#include <beginnormal_vertex>","#include <beginnormal_vertex>\nobjectNormal=normalize(mix(objectNormal,normalize(position*vec3(1.0,1.6,1.0)+vec3(0.0,1e-4,0.0)),0.62));"); sh.fragmentShader=sh.fragmentShader.replace("#include <common>","#include <common>\nuniform vec2 uGk;").replace("#include <color_fragment>","#include <color_fragment>\ndiffuseColor.rgb*=uGk.x;").replace("#include <aomap_fragment>",ROUGH_SOIL+"#include <aomap_fragment>"); crumbly(sh,look); };
  m.customProgramCacheKey=()=>"mx-lump-g3"; return m; }
