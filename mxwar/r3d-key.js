/* MOTOCROSS WAR 3D - THE KEY LIGHT (light and shadow team). One light per place, fixed for the whole race, and the same light on everything: ground, riders, bikes, blocks, people, trees, stands.
   The art director's numbers: outdoors the sun stands 20 to 35 degrees over the horizon (r3d-mood.js gives each round its hour); the shade is a cool blue-grey of its own, a fixed share of the key
   (dry day: key #fff0d8, shade #6b7c98 at 35 %; evening #ffc98a / #46536e at 25 %; rain: bright side #f2ead8, the rest #7d8590 at about 80 % of it; a stadium #eaf4ff). A stadium has lamps in its four corners,
   45 to 55 degrees high: the nearest at 100 %, the opposite one at 60 % (the back light), the other two 10 % each.
   THE RULE THAT KEEPS THE PICTURE WHERE IT IS: the light that lands on flat ground is kept exactly as r3d-look.js had it (the owner's middle brightness of the ground is right); only its make-up changes: how much of it
   is key (so a slope toward the sun is bright and a slope away from it is dark: lit side twice the shaded side) and how much is shade. Pure arithmetic over the view's own lights; nothing allocated per frame,
   nothing random, nothing in the race model.
   planOf(look, C, mood) -> the plan of the place; stadiumSun(plan) -> the key's direction; apply(S, plan, full) -> sets the light intensities and colours (S: {sun, hemi, fill, amb, rim, kick, bounce, SUN}) */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;

const LUM=(c)=>0.2126*c.r+0.7152*c.g+0.0722*c.b;
/* the plans by kind of light: key colour, the shade's colour, the shade's share of the key (on flat ground, in the units of the key's own contribution there) */
const PLANS={
  dry:  {key:"#fff0d8", sh:"#6b7c98", f:0.35},
  eve:  {key:"#ffc98a", sh:"#46536e", f:0.25},
  grey: {key:"#f2ead8", sh:"#7d8590", f:0.80},
  over: {key:"#f2ead8", sh:"#7d8590", f:0.60},
  stad: {key:"#eaf4ff", sh:"#46536e", f:0.10}
};
/* L9: THE PHONE'S LIGHT (every tier but the Fire TV's): ONE light makes the picture. A stadium: the nearest corner's lamps lower (36 degrees: a rider's shadow is as long as he and a third more), the opposite corner's a rim of
   light (18 % of the key; at 60 % it threw no shadow and lit away the key's own); by day a third less shade under the low sun. The light on flat ground stays what it was: the key takes what the others lose.
   The lights that throw no shadow (the rim, the cool fill behind the lens, the floor's bounce) are cut back the same way */
export const RACE={el:36,back:0.18,shade:0.66,rim:0.55,kick:0.80,bounce:0.70};
export function racePlan(p){ if(p.stadium){ p.el=RACE.el; p.back=RACE.back; } else p.f*=RACE.shade; p.race=true; return p; }
const BY_MOOD={noon:"dry",cu:"dry",hazy:"dry",gold:"eve",after:"eve",over:"over",rain:"grey",dusk:"eve",night:"stad",dome:"stad"};
const STAD_EL=45, BACK_EL=55;   /* the nearest corner lamp's height and the opposite one's, degrees (45 to 55): the lower key and the higher back light keep the lit side of a rider at twice the shaded side */

export function planOf(look,C,M){
  const k=BY_MOOD[M&&M.name]||(C&&C.kind==="stadium"?"stad":"dry"), P=PLANS[k], stadium=!!(C&&C.kind==="stadium");
  return {kind:k,key:P.key,sh:P.sh,f:P.f,stadium:stadium,el:stadium?STAD_EL:null,wet:+(M&&M.wet)||0};
}
/* the key's place in a stadium: the old fixed corner (its turn is the round's own), lifted to the lamps' height */
export function stadiumSun(plan,out,azDeg){
  const az=Math.atan2(36,-78)+(azDeg||0)*Math.PI/180*0, el=plan.el*Math.PI/180, h=Math.hypot(-78,36);
  return out.set(Math.cos(az)*h,Math.tan(el)*h,Math.sin(az)*h);
}
/* the opposite corner lamp's direction (toward it): across the floor from the key, at its own height */
export function backDir(SUN,out){ const h=Math.hypot(SUN.x,SUN.z)||1, c=Math.cos(BACK_EL*Math.PI/180); return out.set(-SUN.x/h*c,Math.sin(BACK_EL*Math.PI/180),-SUN.z/h*c); }
const C1=new THREE.Color(), C2=new THREE.Color(), D1=new THREE.Vector3(), D2=new THREE.Vector3();
export function apply(S,plan,full){
  if(!plan) return;
  const sun=S.sun, hemi=S.hemi, fill=S.fill, sy=Math.max(0.05,S.SUN.y);
  /* 1. what lands on flat ground now: the key, the sky (the hemisphere's top), the ambient, the fill's share (kept: the middle brightness is right) */
  const fy=Math.max(0,fill.position.y)/Math.max(1,fill.position.length());
  const E0=sun.intensity*sy*LUM(sun.color)+hemi.intensity*LUM(hemi.color)+S.amb.intensity+fill.intensity*fy*LUM(fill.color);
  /* 2. the new make-up. A stadium: the nearest corner is the key, the opposite one a directional fill at 60 % of it from the other side, the sky only what the other two lamps give (10 % each) */
  sun.color.set(plan.key);
  C1.set(plan.sh); const m=Math.max(C1.r,C1.g,C1.b)||1; C1.multiplyScalar(1/m);   /* the shade's colour, normalised: its strength is the share f */
  hemi.color.copy(C1); C2.set(plan.sh).lerp(C1.set("#6a5034"),0.5); hemi.groundColor.copy(C2);
  if(plan.stadium){
    const back=plan.back!=null?plan.back:0.6, ky=Math.sin(plan.el*Math.PI/180), kc=LUM(sun.color), fcL=kc;
    backDir(S.SUN,D2); fill.position.copy(D2).multiplyScalar(80); fill.color.set(plan.key);
    const by=D2.y, K=E0/(ky*kc+back*by*fcL+plan.f*LUM(hemi.color)); sun.intensity=K; fill.intensity=K*back; hemi.intensity=K*plan.f; S.amb.intensity=0;
  } else {
    const hy=LUM(hemi.color), K=E0/(sy*LUM(sun.color)+plan.f*hy);
    sun.intensity=K; hemi.intensity=K*plan.f; fill.intensity=0; S.amb.intensity=0;
  }
  if(plan.race){ S.kick.intensity*=RACE.kick; S.rim.intensity*=RACE.rim; S.bounce.intensity*=RACE.bounce; }
  if(full){ S.kick.intensity*=0.35; }   /* (the cool fill from behind the lens would fill the shade: a third of it) */
}

/* how much of the light on flat ground is the key's own (0..1): a clear day about 0.66, a grey one a half of that: it sets how dark and how sharp every cast shadow is */
export function share(plan,sy){
  if(!plan||plan.stadium) return 1;
  C1.set(plan.sh); const m=Math.max(C1.r,C1.g,C1.b)||1; C1.multiplyScalar(1/m); const sh=plan.f*LUM(C1); C2.set(plan.key); const k=Math.max(0.05,sy)*LUM(C2);
  return k/(k+sh);
}
/* THE EDGE OF THE LIGHT: where a body turns away from the lens and still faces the key, its edge catches the light (helmet, shoulder, forearm, fender). Added to the colour a Lambert / Phong body has
   just worked out, before it is written: the first directional light is the key. A fifth of the key on a bright surface, gone on the side away from the key and in the middle of a face.
   THE FACE IN THE SHADE (the lead, 2026-12-27): a man seen from the front with the key across or behind him was black (middle brightness 12 of 255 on the phone at the gate): lamps stand all round a floor and the ground
   throws light back, so the side that looks at the lens and not at the key gets about a quarter of the key (0.08 of its colour = 25 % of what it gives a surface that faces it). */
const FRONT=0.08;
/* L9: THE GEAR AND THE BIKES OF THE PHONE'S PICTURE (every tier but the Fire TV's; one set of numbers for riders and bikes, r3d-riders.js, r3d-rider-apparel.js, r3d-bike.js):
   edge = (how much of the bright edge toward the key light is left, how much of its white, how much of the front's own light, the plastics' lit creases), dirt = (how much of it, how wet, how much of the sky painted plastic mirrors: the sky is drawn darker by day than the light it gives), dirtC = its colour, linear (r3d-look.js: the venue's own soil) */
export const GEAR={edge:{value:new THREE.Vector4(0.62,0.45,0.80,0.55)},dirt:{value:new THREE.Vector4(1,0,0.8,0)},dirtC:{value:new THREE.Vector3(0.080,0.047,0.026)}};
export function edgeOf(src,sh){ sh.uniforms.uMxEdge=GEAR.edge; return "uniform vec4 uMxEdge;\n"+src.replace("(mxE*mxL*0.11)","(mxE*mxL*0.11*uMxEdge.x)").replace("vec3(1.0),0.55","vec3(1.0),0.55*uMxEdge.y").replace("("+FRONT.toFixed(3)+"*mxC","("+FRONT.toFixed(3)+"*uMxEdge.z*mxC"); }
const RIM=`#if NUM_DIR_LIGHTS > 0
{ vec3 mxN=normalize(normal), mxV=normalize(vViewPosition); float mxC=clamp(dot(mxN,mxV),0.0,1.0), mxD=dot(mxN,directionalLights[0].direction), mxE=pow(1.0-mxC,2.6), mxL=smoothstep(0.05,0.6,mxD);
  outgoingLight+=directionalLights[0].color*((mxE*mxL*0.11)*mix(diffuseColor.rgb,vec3(1.0),0.55)+diffuseColor.rgb*(${FRONT.toFixed(3)}*mxC*(1.0-smoothstep(-0.1,0.55,mxD)))); }
#endif`;
export function rimFS(src){ return src.indexOf("#include <opaque_fragment>")<0?src:src.replace("#include <opaque_fragment>",RIM+"\n#include <opaque_fragment>"); }
