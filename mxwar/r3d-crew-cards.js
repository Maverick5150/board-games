/* MOTOCROSS WAR 3D - THE CREW CLOSE TO THE LENS (package 9, the owner's art director: "nearer than 15 m a photo card, as for the spectators"). One sheet, art/crew-cards.webp (1024 x 1536: eight
   crew people x two poses x three views, cells of 128 x 256 px = 1.09 cm a pixel), drawn offline from the crew's own body (r3d-crew-body.js, twice the sides, a ring between every two) under a sky
   of 48 lamps with their shadows (the dark under the chin, in the armpits, between the legs comes from the light itself). Used by r3d-crew.js: one more instanced mesh of quads, one more draw call
   (only while somebody is near); the jointed figure stays for whoever does something (waves, runs, rakes) and for everybody further away, and leaves its shadow on the ground under the card.
   WHO: CARDS[i] = {k: the kind it stands in for, it: what he holds, c: the top's colour, lk: the look (r3d-crew-body.js dress()), b: his build, jk, poses: [two, each {a, b: [pitch, out, elbow, turn] of
   the right and the left arm, w: the weight (+ on the left leg, - on the right), kn: on one knee, fl: the flag or the camera up, t: [lean, twist, head yaw, head pitch], pv: which of the six ways to stand about of r3d-crew.js it is, side: 2 when his flag's cloth hangs out to the side of the pole}]}. A crew man near the lens
   takes the look of one of his kind (r3d-crew.js posts()), so that the card and the figure are the same man. ES module, nothing allocated per frame. */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;

const L=(face,cap,capC,top,tr,slv,gl,bt,slC)=>[face+16*cap+64*capC,top+4*tr+16*slv+64*gl+128*bt+256*slC];
const ARM={rest:[0.08,0.10,0.30,0], restR:[0.10,0.12,0.34,0], hip:[-0.10,0.62,1.55,1.57], fold:[0.30,0.12,1.72,1.30], foldL:[0.22,0.10,1.98,1.38], back:[-0.10,0.14,1.40,2.20], pocket:[-0.04,0.16,0.40,0.5],
  flag:[0.55,0.25,2.55,0], flagLow:[0.35,0.30,0.90,0], flagB:[0.62,0.35,2.62,0.3], flagLowB:[0.40,0.40,1.05,0.2], cam:[0.05,0.10,0.25,0], camL:[0.06,0.12,0.40,0], shootR:[0.95,0.28,2.0,0.5], shootL:[1.12,0.18,1.72,0.7], tool:[0.30,0.14,0.30,0]};
export const CARDS=[
  {k:"post",it:1,c:"#c9541c",lk:L(2,0,2,0,0,0,0,0,0),b:0,jk:0,poses:[{a:ARM.flag,b:ARM.rest,w:-0.7,t:[0.03,0,0.20,0],fl:0.62},{a:ARM.flagLow,b:ARM.hip,w:0.8,t:[0.06,0.10,-0.25,0],fl:0.62}]},
  {k:"post",it:1,c:"#a89a2c",lk:L(7,1,0,0,1,1,1,1,3),b:2,jk:0,poses:[{a:ARM.flagLowB,b:ARM.restR,w:0.6,t:[0.07,-0.08,-0.30,0],fl:0.62},{a:ARM.flagB,b:ARM.back,w:-0.8,t:[0.03,0,0.25,0],fl:0.62}]},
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
const CVS=`attribute vec4 cP; attribute vec4 cI; varying vec2 vCuv;
vec3 cardPos(out vec3 nrm){ vec2 toC=cameraPosition.xz-cP.xz; float d=max(length(toC),0.01); vec2 n=toC/d; float col=mod(cI.x,${GX}), row=floor(cI.x/${GX}+0.01);
  float el=clamp((cameraPosition.y-cP.y-1.0)/d,0.0,1.2); vec3 up=normalize(vec3(-n.x*0.4*el,1.0,-n.y*0.4*el)), r=vec3(n.y,0.0,-n.x);
  float u=cI.z>0.5?1.0-uv.x:uv.x; vCuv=vec2((col+0.004+u*0.992)/${GX},(row+0.997-uv.y*0.993)/${GY}); nrm=normalize(vec3(n.x,0.35,n.y));
  vec3 w=cP.xyz+r*((uv.x-0.5)*${CARD_W.toFixed(2)}*cI.y)+up*((uv.y*${CARD_H.toFixed(2)}-${CARD_FOOT.toFixed(2)})*cI.y), e=w-cameraPosition; float l=length(e); return cameraPosition+e*(max(l-0.30,0.2)/max(l,0.2)); }`;   /* (each corner slides 0.3 m toward the lens along its own ray: the same place on the screen, but in front of the dirt's crumbs at his boots) */
/* createCards(max, gain): gain multiplies the sheet (it holds half of the light of a sky all round him: what lights him in the race is the race's own light) */
export function createCards(max,gain){ const g=new THREE.InstancedBufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(new Float32Array(12),3)); g.setAttribute("uv",new THREE.Float32BufferAttribute([0,0,1,0,1,1,0,1],2)); g.setAttribute("normal",new THREE.Float32BufferAttribute([0,0,1,0,0,1,0,0,1,0,0,1],3)); g.setIndex([0,1,2,0,2,3]);
  const aP=new THREE.InstancedBufferAttribute(new Float32Array(max*4),4), aI=new THREE.InstancedBufferAttribute(new Float32Array(max*4),4); aP.setUsage(THREE.DynamicDrawUsage); aI.setUsage(THREE.DynamicDrawUsage); g.setAttribute("cP",aP); g.setAttribute("cI",aI); g.instanceCount=0;
  const map=cardTex(), m=new THREE.MeshLambertMaterial({map,alphaTest:0.5,side:THREE.DoubleSide}); m.color.setScalar(gain||2.0);
  m.onBeforeCompile=sh=>{ sh.vertexShader=sh.vertexShader.replace("#include <common>","#include <common>\n"+CVS).replace("#include <beginnormal_vertex>","vec3 cN; vec3 cpos=cardPos(cN); vec3 objectNormal=cN;")
    .replace("#include <begin_vertex>","vec3 transformed=cpos;\n#ifdef USE_MAP\nvMapUv=vCuv;\n#endif"); };
  m.customProgramCacheKey=()=>"mx-crew-cards1";
  const mesh=new THREE.Mesh(g,m); mesh.name="mx-crew-cards"; mesh.frustumCulled=false; mesh.visible=false; let n=0;
  return {mesh, ok:()=>map.userData.ok, begin(){ n=0; }, add(x,y,z,th,cell,mir){ if(n>=max) return false; const o=n*4, a=aP.array, b=aI.array; a[o]=x; a[o+1]=y; a[o+2]=z; a[o+3]=th; b[o]=cell; b[o+1]=1; b[o+2]=mir; b[o+3]=0; n++; return true; },
    end(){ g.instanceCount=n; mesh.visible=n>0; if(n){ aP.clearUpdateRanges(); aP.addUpdateRange(0,n*4); aP.needsUpdate=true; aI.clearUpdateRanges(); aI.addUpdateRange(0,n*4); aI.needsUpdate=true; } return n; }}; }
