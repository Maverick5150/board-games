/* MOTOCROSS WAR 3D - THE PEOPLE OF THE INTERVIEW (E3, 2026-12-27): the game's own men (r3d-crew-body.js: faces, caps, clothes, hands with fingers, boots, the cloth sheet), a small instanced set of them on the interview stage.
   The same figure and the same shader as the crew beside the track (one draw call for all of them); here they stand, shift their weight, fold their arms, wave, walk by. Nothing is allocated in a frame. ES module (three.js r160).
   createIvCrew(lo, max) -> {mesh, add(o) -> p, far(x, z), frame(t), dispose()}; a person p: x, y, z, th (heading, atan2(z, x)), c (linear colour), lk (dress()), b (build 0..3), jk (jacket 1 / vest 0), wt (weight shift -1..1), ph, v (walking speed), gait,
   lean, tw (chest turn), hy (head yaw), hp (head pitch), aP aA aE aT (the right arm: forward pitch, out, elbow bend, elbow plane), bP bA bE bT (the left), item (0 nothing), on (false: not drawn). */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;
import {crewBody,crewMat,dress,HIP,SKIN} from "./r3d-crew-body.js";
import {lin} from "./r3d-util.js";
import {crewHands,GRIP} from "./r3d-crew-hands.js";
const PI=Math.PI, clamp=(x,a,b)=>x<a?a:x>b?b:x;
const REACH=h=>0.43*Math.cos(h)+0.5, LEG=(h,k)=>0.43*Math.cos(h)+0.41*Math.cos(k-h)+0.09, PLANT=(h,k,f)=>{ const v=(f-0.43*Math.cos(h)-0.09)/0.41; return v>=1?k:h+(k>=h?1:-1)*Math.acos(Math.max(-1,v)); };
const HS=[1,1.04,0.97,1];
const PK=(e,t)=>Math.min(2.95,Math.max(0,e))+3*Math.round(Math.min(PI,Math.max(0,t||0))*40);
export const hex=n=>"#"+("000000"+(n>>>0).toString(16)).slice(-6);
export { dress, lin };
/* (2026-12-28) his jacket (one of the list, from number i on) never in the colour of his own skin: a dark man in a rust-red jacket was one lump of clay */
export function jacket(L,i,lk){ const k=SKIN[lk[0]&15], q=Math.sqrt; for(let n=0;n<L.length;n++){ const c=lin(L[(i+n)%L.length]); if(Math.hypot(q(c[0])-q(k[0]),q(c[1])-q(k[1]),q(c[2])-q(k[2]))>0.16) return c; } return lin(L[i%L.length]); }
/* (2026-12-28) hands: true on the better screens (high, ultra): everybody here has real hands (r3d-crew-hands.js; one more draw call), the figure's mitts are left out */
export function createIvCrew(lo,max,hands){
  hands=!!hands&&!lo; const U={uT:{value:0}}, geo=crewBody(!!lo), mat=crewMat(U,{lo:!!lo},hands?GRIP.defs:null), MAXN=max||24, AT=["iP","iL","iT","iR","iQ","iC","iD","iG"];
  const BUF=AT.map(k=>{ const a=new THREE.InstancedBufferAttribute(new Float32Array(MAXN*4),4); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(k,a); return a; });
  const RDY=mat.userData.RD, SHEET=mat.userData.sheet, mesh=new THREE.Mesh(geo,mat); mesh.name="mx-iv-crew"; geo.boundingSphere=new THREE.Sphere(new THREE.Vector3(),1); mesh.frustumCulled=true; geo.instanceCount=0; mesh.renderOrder=2;   /* (the join, 2026-12-27: a sphere round the people on, made new each frame(): off the picture they cost nothing; at the stadium gate they were 46,000 triangles nobody saw) */
  /* (2026-12-28) who stands behind the two (2 m and more from the middle of the stage: far()) is out of the lens' focus and out of the interview's light: his face comes from a softer picture of the sheet, and he is
     darker than the two who talk. Before, pale faces with drawn-on eyes, brighter than the rider, drew the look away from him. uFar: the middle (x, z), how soft (levels of the picture), how much darker */
  const uFar={value:new THREE.Vector4(0,0,0,0)}, make=mat.onBeforeCompile; mat.customProgramCacheKey=()=>hands?"mx-crew20h-iv":"mx-crew19-iv"; if(hands) mat.defines.MX_SOFT="vFar";   /* (the faces behind the two, out of the lens' focus: their eyes and lips as soft as the painting, r3d-crew-face.js) */
  mat.onBeforeCompile=sh=>{ make(sh); sh.uniforms.uFar=uFar; const V="#include <common>\nuniform vec4 uFar; varying float vFar;";
    sh.vertexShader=sh.vertexShader.replace("#include <common>",V).replace("vec3 transformed=cwP;","vec3 transformed=cwP; vFar=smoothstep(2.0,2.9,distance(iP.xz,uFar.xy));");
    sh.fragmentShader=sh.fragmentShader.replace("#include <common>",V).replace("texture2D(uCrewMap,vCU.xy)","texture2D(uCrewMap,vCU.xy,vFar*uFar.z)").replace("#include <opaque_fragment>","outgoingLight*=1.0-vFar*uFar.w;\n#include <opaque_fragment>"); };
  function far(x,z,soft,dark){ uFar.value.set(x,z,soft==null?(lo?0.8:1.6):soft,dark==null?0.34:dark); }
  const HN=hands?crewHands(BUF,MAXN,mat.userData.NH,mat.userData.EY):null; if(HN) mesh.add(HN.mesh); let turn=0, t0=-1;
  const P=[];
  function add(o){ const p=Object.assign({x:0,y:0,z:0,th:0,c:lin("#3a3d46"),lk:[0,0],b:0,jk:1,wt:0.3,ph:0,v:0,gait:0,lean:0,tw:0,hy:0,hp:0,aP:0.1,aA:0.12,aE:0.25,aT:0,bP:0.1,bA:0.12,bE:0.25,bT:0,item:0,on:true,w:1},o||{}); if(P.length<MAXN) P.push(p); return p; }
  function legs(p,t,i,a,D){ const o=i*4; let hL,hR,kL,kR,H;
    if(p.v>0.15){ const run=clamp((p.v-1.2)/3.4,0,1), A1=0.42+0.42*run, g=p.gait, s=Math.sin(g), c=Math.cos(g), b=0.55+0.75*run; hL=s*A1+0.12*run; hR=-s*A1+0.12*run; kL=0.12+b*Math.max(0,c); kR=0.12+b*Math.max(0,-c); H=Math.max(LEG(hL,kL),LEG(hR,kR)); }
    else { const sh=0.03*Math.sin(p.ph+t*0.31*p.w), w=p.wt||0, aw=Math.abs(w), L=w>0, hS=0.03+sh, kS=0.05, hX=0.02+0.15*aw, kX=hX+0.08; hL=L?hS:hX; kL=L?kS:kX; hR=L?hX:hS; kR=L?kX:kS;
      H=Math.min(LEG(L?hL:hR,L?kL:kR),REACH(L?hR:hL)-0.01); kL=PLANT(hL,kL,H); kR=PLANT(hR,kR,H); }
    a[o]=hL; a[o+1]=hR; a[o+2]=kL; a[o+3]=kR; D[o]=HIP-H; D[o+1]=p.b|0; D[o+2]=H; D[o+3]=p.jk|0; return (H-HIP)*HS[p.b&3]; }
  function frame(t){ U.uT.value=t%600; RDY.value=SHEET.userData.ok?1:0; const dt=t0<0?0:Math.min(0.12,Math.max(0,t-t0)); t0=t; turn++; let n=0, x0=1e9, x1=-1e9, y0=1e9, y1=-1e9, z0=1e9, z1=-1e9;
    for(const p of P){ const i=n, o=i*4; if(!p.on) continue; n++; if(p.x<x0) x0=p.x; if(p.x>x1) x1=p.x; if(p.y<y0) y0=p.y; if(p.y>y1) y1=p.y; if(p.z<z0) z0=p.z; if(p.z>z1) z1=p.z; const dy=legs(p,t,i,BUF[1].array,BUF[6].array); let a=BUF[0].array; a[o]=p.x; a[o+1]=p.y+dy; a[o+2]=p.z; a[o+3]=p.th;
      a=BUF[2].array; a[o]=p.lean; a[o+1]=p.tw; a[o+2]=p.hy; a[o+3]=p.hp; a=BUF[3].array; a[o]=p.aP; a[o+1]=p.aA; a[o+2]=PK(p.aE,p.aT); a[o+3]=p.fl||0; a=BUF[4].array; a[o]=p.bP; a[o+1]=p.bA; a[o+2]=PK(p.bE,p.bT); a[o+3]=p.item;
      a=BUF[5].array; a[o]=p.c[0]; a[o+1]=p.c[1]; a[o+2]=p.c[2]; a[o+3]=0; a=BUF[7].array; a[o]=p.lk[0]; a[o+1]=p.lk[1]; a[o+2]=0; a[o+3]=0; if(HN) HN.pose(i,p,dt,turn); }
    geo.instanceCount=n; mesh.visible=n>0; if(HN) HN.commit(n); if(n){ const S=geo.boundingSphere; S.center.set((x0+x1)/2,(y0+y1)/2+0.95,(z0+z1)/2); S.radius=0.5*Math.sqrt((x1-x0)*(x1-x0)+(y1-y0+1.9)*(y1-y0+1.9)+(z1-z0)*(z1-z0))+1.6; }   /* (a man is 1.9 m high, his arms and a step 1.6 m round him) */
    if(n) for(const a of BUF){ a.clearUpdateRanges(); a.addUpdateRange(0,n*4); a.needsUpdate=true; } }
  function dispose(){ geo.dispose(); mat.dispose(); P.length=0; }
  return {mesh,add,far,frame,dispose,P};
}
