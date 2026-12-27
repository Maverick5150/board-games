/* MOTOCROSS WAR 3D - THE CREW CLOSE TO THE LENS (package 9, the owner's art director: "nearer than 15 m a photo card, as for the spectators"). One sheet, art/crew-cards.webp (1024 x 1536: eight
   crew people x two poses x three views, cells of 128 x 256 px = 1.09 cm a pixel), drawn offline from the crew's own body (r3d-crew-body.js, twice the sides, a ring between every two) under a sky
   of 48 lamps with their shadows (the dark under the chin, in the armpits, between the legs comes from the light itself). Used by r3d-crew.js: one more instanced mesh of quads, one more draw call
   (only while somebody is near); the jointed figure stays for whoever does something (waves, runs, rakes) and for everybody further away, and leaves its shadow on the ground under the card.
   WHO: CARDS[i] = {k: the kind it stands in for, it: what he holds, c: the top's colour, lk: the look (r3d-crew-body.js dress()), b: his build, jk, poses: [two, each {a, b: [pitch, out, elbow, turn] of
   the right and the left arm, w: the weight (+ on the left leg, - on the right), kn: on one knee, fl: the flag or the camera up, t: [lean, twist, head yaw, head pitch], pv: which of the six ways to stand about of r3d-crew.js it is, side: 2 when his flag's cloth hangs out to the side of the pole}]}. A crew man near the lens
   takes the look of one of his kind (r3d-crew.js posts()), so that the card and the figure are the same man. ES module, nothing allocated per frame.
   (2026-12-27: the sheet drawn again from the new body, the same eight men in the same poses, under 32 lamps of the sky and 8 of the ground with their shadows, as bright as the old sheet less 15 %:
   a man no longer turns into the old, square figure as he goes past 20 m, 25 m on the better screens) */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;
import {lambertPeople} from "./r3d-people-light.js";   /* (the people's own light, as the spectators have it: r3d-people-light.js) */

const L=(face,cap,capC,top,tr,slv,gl,bt,slC)=>[face+16*cap+64*capC,top+4*tr+16*slv+64*gl+128*bt+256*slC];
const ARM={rest:[0.08,0.10,0.30,0], restR:[0.10,0.12,0.34,0], hip:[-0.10,0.62,1.55,1.57], fold:[0.30,0.12,1.72,1.30], foldL:[0.22,0.10,1.98,1.38], back:[-0.10,0.14,1.40,2.20], pocket:[-0.04,0.16,0.40,0.5],
  flagUp:[0.16,0.08,2.45,0], flagOut:[0.92,0.84,1.10,0], flagUpB:[0.24,0.06,2.25,0], flagOutB:[0.92,1.04,0.75,0],   /* (held out, the pole up and out to his right: seen from the track it shows its cloth, its end only from beside his right shoulder) */ cam:[0.05,0.10,0.25,0], camL:[0.06,0.12,0.40,0], shootR:[0.95,0.28,2.0,0.5], shootL:[1.12,0.18,1.72,0.7], tool:[0.30,0.14,0.30,0]};
/* (package 9) the two vest dyes as they are worn: dusty, the yellow dull. The look target wants a vest at 0.35 at most in the finished picture, the floodlights on it: the named
   colours (#c9541c, #a89a2c; #9c9428 an older yellow) are darkened and greyed with dust here, every other colour is as THREE.Color makes it (linear, as r3d-util.js lin). r3d-crew.js dresses
   everybody with it, and the card sheet was baked with it */
export function crewLin(h){ const c=new THREE.Color(h); let k=1, m=0; if(h==="#c9541c"){ k=0.78; m=0.14; } else if(h==="#a89a2c"||h==="#9c9428") return [0.110,0.131,0.008];   /* (2026-12-27: the yellow as bright as before, 0.12 linear, but a fluorescent yellow, not olive khaki: it was greyed and turned orange) */
  else return [c.r,c.g,c.b];
  const L=0.2126*c.r+0.7152*c.g+0.0722*c.b; return [(c.r+(L-c.r)*m)*k,(c.g+(L-c.g)*m)*k,(c.b+(L-c.b)*m)*k]; }
export const CARDS=[
  {k:"post",it:1,c:"#c9541c",lk:L(2,0,2,0,0,0,0,0,0),b:0,jk:0,poses:[{a:ARM.flagUp,b:ARM.rest,w:-0.7,t:[0.04,0,0.20,0],fl:0.62},{a:ARM.flagOut,b:ARM.hip,w:0.8,t:[0.03,0.10,-0.25,0],fl:0.62}]},
  {k:"post",it:1,c:"#a89a2c",lk:L(7,1,0,0,1,1,1,1,3),b:2,jk:0,poses:[{a:ARM.flagOutB,b:ARM.restR,w:0.6,t:[0.05,-0.08,-0.30,0],fl:0.62},{a:ARM.flagUpB,b:ARM.back,w:-0.8,t:[0.03,0,0.25,0],fl:0.62}]},
  {k:"photo",it:10,c:"#3a3d46",lk:L(5,0,0,1,2,0,0,1,2),b:1,jk:0,poses:[{a:ARM.cam,b:ARM.camL,w:0.7,t:[0.04,0,0.35,0],fl:0},{a:ARM.shootR,b:ARM.shootL,w:0,kn:1,t:[0.20,0,0,0],fl:1}]},
  {k:"crew",it:12,c:"#c9541c",lk:L(9,3,0,0,3,2,1,0,6),b:3,jk:0,poses:[{a:ARM.tool,b:ARM.rest,w:-0.7,t:[0.04,0,0.30,0],fl:0},{a:ARM.tool,b:ARM.hip,w:0.8,t:[0.03,0.12,-0.30,0],fl:0}]},
  {k:"sec",it:0,c:"#a89a2c",lk:L(0,1,0,0,2,0,0,1,0),b:2,jk:0,poses:[{a:ARM.fold,b:ARM.foldL,w:0.7,t:[0.0,0,0.32,0],fl:0,pv:0},{a:ARM.back,b:ARM.back,w:-0.6,t:[0.04,0,-0.28,0],fl:0,pv:3}]},
  {k:"sec",it:0,c:"#a89a2c",lk:L(11,2,1,0,0,3,0,0,1),b:1,jk:0,poses:[{a:ARM.back,b:ARM.back,w:0.6,t:[0.04,0,-0.35,0],fl:0,pv:3},{a:ARM.fold,b:ARM.foldL,w:-0.7,t:[0.0,0,0.30,0],fl:0,pv:0}]},
  {k:"med",it:0,c:"#8e2f27",lk:L(4,1,0,3,3,3,0,1,0),b:0,jk:1,poses:[{a:ARM.hip,b:ARM.hip,w:0.7,t:[0.0,0.08,0.30,0],fl:0,pv:1},{a:ARM.fold,b:ARM.restR,w:-0.7,t:[0.02,0,-0.30,0],fl:0,pv:5}]},
  {k:"usher",it:0,c:"#a89a2c",lk:L(8,0,5,0,1,0,0,0,4),b:3,jk:0,poses:[{a:ARM.pocket,b:ARM.pocket,w:-0.6,t:[0.02,0,-0.32,0],fl:0,pv:4},{a:ARM.restR,b:ARM.hip,w:0.7,t:[0.02,0.08,0.28,0],fl:0,pv:2}]}];
export const CARD_W=1.40, CARD_H=2.80, CARD_GRID=[8,6];   /* (a cell is 1.40 x 2.80 m of the world, his feet 0.10 m above its lower edge) */
export const CARD_FOOT=0.10;
/* the cell of person i, pose j, view v (0 his front, 1 his right side, 2 his back) */
export const cardCell=(i,j,v)=>i*6+j*3+v;

/* ---------------- the mesh: one quad a man, turned to the lens about the upright (leaning back a little when the lens looks down); r3d-crew.js picks the cell: his front, his side (mirrored for the other side) or his back ---------------- */
let TEX=null;
function cardTex(){ if(TEX) return TEX; const t=TEX=new THREE.Texture(); t.flipY=false; t.colorSpace=THREE.SRGBColorSpace; t.generateMipmaps=true; t.minFilter=THREE.LinearMipmapLinearFilter; t.magFilter=THREE.LinearFilter; t.userData={ok:false,n:0};
  const get=()=>{ const im=new Image(); im.onload=()=>{ t.image=im; t.needsUpdate=true; t.userData.ok=true; }; im.onerror=()=>{ if(t.userData.n<4) setTimeout(get,[1000,3000,8000,20000][t.userData.n++]); }; im.src=new URL("./art/crew-cards.webp",import.meta.url).href; };
  try{ get(); }catch(e){} return t; }
const GX=CARD_GRID[0].toFixed(1), GY=CARD_GRID[1].toFixed(1);
/* a far card of a flag marshal (beyond 25 m) carries his flag itself: r3d-crew.js gives the two ends of the pole (worked out from his arm as the figure's shader does), here the pole is a thin strip and the
   cloth (75 x 60 cm, eight columns) hangs from its lower part, square to it, with soft folds and a side in the shade, swaying, turned a third of the way toward the lens: as the figure's own cloth hangs */
const CVS=`attribute vec4 cP; attribute vec4 cI; attribute vec4 cA; attribute vec4 cB; attribute float cK; uniform float uT; varying vec2 vCuv; varying vec4 vFk;
vec3 flagRGB(float k){ return k<1.5?vec3(0.92,0.62,0.02):k<2.5?vec3(0.86,0.86,0.82):k<3.5?vec3(0.02,0.26,0.06):k<5.5?vec3(0.62,0.02,0.03):vec3(0.03,0.09,0.55); }
vec3 cardPos(out vec3 nrm){ vFk=vec4(0.0); vCuv=vec2(0.0);
  if(cK>0.5){ nrm=vec3(0.0,1.0,0.0); if(cI.w<0.5) return vec3(cP.x,-900.0,cP.z);
    vec3 P1=cA.xyz, ax=cB.xyz-cA.xyz, d=ax/max(length(ax),0.01);
    if(cK<1.5){ vec3 m=P1+ax*uv.y, c=normalize(cameraPosition-m), w=normalize(cross(d,c)+vec3(0.0,1e-4,0.0)); nrm=normalize(c-d*dot(c,d)+vec3(0.0,1e-4,0.0)); vFk=vec4(0.62,0.62,0.60,1.0); return m+w*((uv.x-0.5)*0.032); }   /* (pale, as the figure's pole) */
    float u=uv.x, v=uv.y; vec3 T=P1+ax*(0.0205+0.4932*u), g=vec3(0.0,-1.0,0.0), ep=g-d*dot(g,d); ep=dot(ep,ep)>0.0025?normalize(ep):normalize(cross(d,vec3(0.0,0.0,1.0))+vec3(1e-4,0.0,0.0));
    float sw=0.22*sin(uT*0.9+cP.x*1.1+cP.z*0.6); ep=normalize(ep*cos(sw)+cross(d,ep)*sin(sw));
    vec3 bw=normalize(cross(d,normalize(cameraPosition-T))+vec3(0.0,1e-4,0.0)), dn=normalize(bw+0.25*ep), sd=normalize(cross(d,dn)+vec3(0.0,0.0,1e-4));   /* (2026-12-27: far off the cloth always shows the lens its face, hanging a little toward the ground: turned by the breeze toward the side that faced the lens, it showed its edge only in a band, a yellow stick) */
    float fph=u*17.3+uT*1.1+cP.x*2.0+v*0.9, fa=(0.034+0.010*sin(uT*0.7+cP.z))*(0.30+0.70*v), f=sin(fph)*fa, df=cos(fph)*fa*17.3/0.72;
    nrm=normalize(sd-d*df); vFk=vec4(flagRGB(cA.w)*0.75*(0.52+0.48*clamp(0.5-0.75*df,0.0,1.0)),2.0); return T+dn*(v*0.58)+sd*f; }
  vec2 toC=cameraPosition.xz-cP.xz; float d=max(length(toC),0.01); vec2 n=toC/d; float col=mod(cI.x,${GX}), row=floor(cI.x/${GX}+0.01);
  float el=clamp((cameraPosition.y-cP.y-1.0)/d,0.0,1.2); vec3 up=normalize(vec3(-n.x*0.4*el,1.0,-n.y*0.4*el)), r=vec3(n.y,0.0,-n.x);
  float u=cI.z>0.5?1.0-uv.x:uv.x; vCuv=vec2((col+0.004+u*0.992)/${GX},(row+0.997-uv.y*0.993)/${GY}); nrm=normalize(vec3(n.x,0.35,n.y));
  vec3 w=cP.xyz+r*((uv.x-0.5)*${CARD_W.toFixed(2)}*cI.y)+up*((uv.y*${CARD_H.toFixed(2)}-${CARD_FOOT.toFixed(2)})*cI.y), e=w-cameraPosition; float l=length(e); return cameraPosition+e*(max(l-0.30,0.2)/max(l,0.2)); }`;   /* (each corner slides 0.3 m toward the lens along its own ray: the same place on the screen, but in front of the dirt's crumbs at his boots) */
/* createCards(max, gain, uT): gain multiplies the sheet (it holds half of the light of a sky all round him: what lights him in the race is the race's own light); uT the crew's clock (the cloth's sway) */
export function createCards(max,gain,uT){ const g=new THREE.InstancedBufferGeometry(), FX=8, FY=2, NV=8+(FX+1)*(FY+1), UV=[0,0,1,0,1,1,0,1,0,0,1,0,1,1,0,1], K=[0,0,0,0,1,1,1,1], I=[0,1,2,0,2,3,4,5,6,4,6,7];
  for(let a=0;a<=FX;a++) for(let q=0;q<=FY;q++){ UV.push(a/FX,q/FY); K.push(2); } for(let a=0;a<FX;a++) for(let q=0;q<FY;q++){ const e=8+a*(FY+1)+q; I.push(e,e+FY+1,e+1,e+1,e+FY+1,e+FY+2); }   /* (the card, the pole, the cloth) */
  g.setAttribute("position",new THREE.Float32BufferAttribute(new Float32Array(NV*3),3)); g.setAttribute("uv",new THREE.Float32BufferAttribute(UV,2)); g.setAttribute("normal",new THREE.Float32BufferAttribute(new Float32Array(NV*3),3)); g.setAttribute("cK",new THREE.Float32BufferAttribute(K,1)); g.setIndex(I);
  const aP=new THREE.InstancedBufferAttribute(new Float32Array(max*4),4), aI=new THREE.InstancedBufferAttribute(new Float32Array(max*4),4), aA=new THREE.InstancedBufferAttribute(new Float32Array(max*4),4), aB=new THREE.InstancedBufferAttribute(new Float32Array(max*4),4), BF=[aP,aI,aA,aB];
  for(const b of BF) b.setUsage(THREE.DynamicDrawUsage); g.setAttribute("cP",aP); g.setAttribute("cI",aI); g.setAttribute("cA",aA); g.setAttribute("cB",aB); g.instanceCount=0; const UT=uT||{value:0};
  const map=cardTex(), m=new THREE.MeshLambertMaterial({map,alphaTest:0.5,side:THREE.DoubleSide}); m.color.setScalar(gain||2.0);
  m.onBeforeCompile=sh=>{ sh.uniforms.uT=UT; sh.vertexShader=sh.vertexShader.replace("#include <common>","#include <common>\n"+CVS).replace("#include <beginnormal_vertex>","vec3 cN; vec3 cpos=cardPos(cN); vec3 objectNormal=cN;")
    .replace("#include <begin_vertex>","vec3 transformed=cpos;\n#ifdef USE_MAP\nvMapUv=vCuv;\n#endif");
    sh.fragmentShader=sh.fragmentShader.replace("#include <common>","#include <common>\nvarying vec4 vFk;").replace("#include <map_fragment>","#include <map_fragment>\nif(vFk.w>0.5) diffuseColor=vec4(vFk.rgb,1.0);")
      .replace("#include <normal_fragment_maps>","#include <normal_fragment_maps>\n#if NUM_DIR_LIGHTS > 0\nif(vFk.w>1.5){ float kl=dot(normal,directionalLights[0].direction); diffuseColor.rgb*=mix(0.36,1.0,smoothstep(-0.12,0.12,kl)); if(kl<0.0) normal-=2.0*kl*directionalLights[0].direction; }\n#endif"); lambertPeople(sh); };   /* (the cloth's side away from the sun as its lit side, 40 % darker in the picture: as the figure's own cloth, r3d-crew-body.js) */
  m.customProgramCacheKey=()=>"mx-crew-cards4";
  const mesh=new THREE.Mesh(g,m); mesh.name="mx-crew-cards"; mesh.frustumCulled=false; mesh.visible=false; let n=0;
  /* add(): one card; flag(): the card just added carries a flag (the pole's lower end, its upper end, the flag's colour: r3d-crew.js FLAGS) */
  return {mesh, ok:()=>map.userData.ok, begin(){ n=0; }, add(x,y,z,th,cell,mir){ if(n>=max) return false; const o=n*4, a=aP.array, b=aI.array; a[o]=x; a[o+1]=y; a[o+2]=z; a[o+3]=th; b[o]=cell; b[o+1]=1; b[o+2]=mir; b[o+3]=0; n++; return true; },
    flag(x0,y0,z0,x1,y1,z1,col){ if(!n) return; const o=(n-1)*4, a=aA.array, b=aB.array; aI.array[o+3]=1; a[o]=x0; a[o+1]=y0; a[o+2]=z0; a[o+3]=col; b[o]=x1; b[o+1]=y1; b[o+2]=z1; b[o+3]=0; },
    end(){ g.instanceCount=n; mesh.visible=n>0; if(n) for(const b of BF){ b.clearUpdateRanges(); b.addUpdateRange(0,n*4); b.needsUpdate=true; } return n; }}; }
