/* MOTOCROSS WAR 3D - THE PEOPLE OF THE INTERVIEW (E3, 2026-12-27): the game's own men (r3d-crew-body.js: faces, caps, clothes, hands with fingers, boots, the cloth sheet), a small instanced set of them on the interview stage.
   The same figure and the same shader as the crew beside the track (one draw call for all of them); here they stand, shift their weight, fold their arms, wave, walk by. Nothing is allocated in a frame. ES module (three.js r160).
   createIvCrew(lo, max) -> {mesh, add(o) -> p, frame(t), dispose()}; a person p: x, y, z, th (heading, atan2(z, x)), c (linear colour), lk (dress()), b (build 0..3), jk (jacket 1 / vest 0), wt (weight shift -1..1), ph, v (walking speed), gait,
   lean, tw (chest turn), hy (head yaw), hp (head pitch), aP aA aE aT (the right arm: forward pitch, out, elbow bend, elbow plane), bP bA bE bT (the left), item (0 nothing), on (false: not drawn). */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;
import {crewBody,crewMat,dress,HIP,bHS,shapeOf,fitLook} from "./r3d-crew-body.js";
import {lin} from "./r3d-util.js";
const PI=Math.PI, clamp=(x,a,b)=>x<a?a:x>b?b:x;
const REACH=h=>0.43*Math.cos(h)+0.5, LEG=(h,k)=>0.43*Math.cos(h)+0.41*Math.cos(k-h)+0.09, PLANT=(h,k,f)=>{ const v=(f-0.43*Math.cos(h)-0.09)/0.41; return v>=1?k:h+(k>=h?1:-1)*Math.acos(Math.max(-1,v)); };
const HS=[]; for(let b=0;b<64;b++) HS.push(bHS(b));   /* (the build = frame + 4 x shape: r3d-crew-body.js BUILDS) */
const PK=(e,t)=>Math.min(2.95,Math.max(0,e))+3*Math.round(Math.min(PI,Math.max(0,t||0))*40);
export const hex=n=>"#"+("000000"+(n>>>0).toString(16)).slice(-6);
export { dress, lin };
export function createIvCrew(lo,max){
  const U={uT:{value:0}}, geo=crewBody(!!lo), mat=crewMat(U,{lo:!!lo}), MAXN=max||24, AT=["iP","iL","iT","iR","iQ","iC","iD","iG"];
  const BUF=AT.map(k=>{ const a=new THREE.InstancedBufferAttribute(new Float32Array(MAXN*4),4); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(k,a); return a; });
  const RDY=mat.userData.RD, SHEET=mat.userData.sheet, mesh=new THREE.Mesh(geo,mat); mesh.name="mx-iv-crew"; mesh.frustumCulled=false; geo.instanceCount=0; mesh.renderOrder=2;
  const P=[];
  function add(o){ const p=Object.assign({x:0,y:0,z:0,th:0,c:lin("#3a3d46"),lk:[0,0],b:0,jk:1,wt:0.3,ph:0,v:0,gait:0,lean:0,tw:0,hy:0,hp:0,aP:0.1,aA:0.12,aE:0.25,aT:0,bP:0.1,bA:0.12,bE:0.25,bT:0,item:0,on:true,w:1},o||{});
    if(p.b<4){ const h=(p.lk[0]*31+p.lk[1]*7+P.length*13)>>>0, q=P.length?P[P.length-1]:null; p.b=(p.b&3)+4*shapeOf(p.sh||"team",h,q?q.b>>2:-1); let r=h; p.lk=fitLook(p.lk,p.b,()=>((r=(r*1103515245+12345)>>>0)%1000)/1000,q?[q.lk]:[]); }   /* (2026-12-27: a shape of his or her own, a woman's face and hair: r3d-crew-body.js) */
    if(P.length<MAXN) P.push(p); return p; }
  function legs(p,t,i,a,D){ const o=i*4; let hL,hR,kL,kR,H;
    if(p.v>0.15){ const run=clamp((p.v-1.2)/3.4,0,1), A1=0.42+0.42*run, g=p.gait, s=Math.sin(g), c=Math.cos(g), b=0.55+0.75*run; hL=s*A1+0.12*run; hR=-s*A1+0.12*run; kL=0.12+b*Math.max(0,c); kR=0.12+b*Math.max(0,-c); H=Math.max(LEG(hL,kL),LEG(hR,kR)); }
    else { const sh=0.03*Math.sin(p.ph+t*0.31*p.w), w=p.wt||0, aw=Math.abs(w), L=w>0, hS=0.03+sh, kS=0.05, hX=0.02+0.15*aw, kX=hX+0.08; hL=L?hS:hX; kL=L?kS:kX; hR=L?hX:hS; kR=L?kX:kS;
      H=Math.min(LEG(L?hL:hR,L?kL:kR),REACH(L?hR:hL)-0.01); kL=PLANT(hL,kL,H); kR=PLANT(hR,kR,H); }
    a[o]=hL; a[o+1]=hR; a[o+2]=kL; a[o+3]=kR; D[o]=HIP-H; D[o+1]=p.b|0; D[o+2]=H; D[o+3]=p.jk|0; return (H-HIP)*HS[p.b&63]; }
  function frame(t){ U.uT.value=t%600; RDY.value=SHEET.userData.ok?1:0; let n=0;
    for(const p of P){ const i=n, o=i*4; if(!p.on) continue; n++; const dy=legs(p,t,i,BUF[1].array,BUF[6].array); let a=BUF[0].array; a[o]=p.x; a[o+1]=p.y+dy; a[o+2]=p.z; a[o+3]=p.th;
      a=BUF[2].array; a[o]=p.lean; a[o+1]=p.tw; a[o+2]=p.hy; a[o+3]=p.hp; a=BUF[3].array; a[o]=p.aP; a[o+1]=p.aA; a[o+2]=PK(p.aE,p.aT); a[o+3]=0; a=BUF[4].array; a[o]=p.bP; a[o+1]=p.bA; a[o+2]=PK(p.bE,p.bT); a[o+3]=p.item;
      a=BUF[5].array; a[o]=p.c[0]; a[o+1]=p.c[1]; a[o+2]=p.c[2]; a[o+3]=0; a=BUF[7].array; a[o]=p.lk[0]; a[o+1]=p.lk[1]; a[o+2]=0; a[o+3]=0; }
    geo.instanceCount=n; mesh.visible=n>0; if(n) for(const a of BUF){ a.clearUpdateRanges(); a.addUpdateRange(0,n*4); a.needsUpdate=true; } }
  function dispose(){ geo.dispose(); mat.dispose(); P.length=0; }
  return {mesh,add,frame,dispose,P};
}
