/* MOTOCROSS WAR 3D - THE PEOPLE CLOSE TO THE LENS (owner: people). A second small sheet (art/crowd4-*.webp, 1024 x 1280: ten people x two moments x two views, cells of 128 x 256 px = 0.86 cm a pixel) for everybody
   nearer than about 18 m. The sheet is made offline from smooth solid shapes (heads with brow, nose, cheeks, eyes and mouth, hanging shoulders, folds, hands with thumbs, shoes), lit by one low sun, the blue sky and the brown ground.
   Used by r3d-people.js (peopleMesh): one more instanced mesh that shares the places, looks and visibility of the far mesh, one more draw call. Nobody is drawn larger than 1.6 times his own pixels: the sheet is good down to about
   4 m, nearer people are left out (the far mesh leaves out whoever the near mesh draws; the seated and the pair on shoulders stay on the far sheet and go at 10 m).
   WHO: every far person is given one of the ten (the same sort: man, woman, child) and one of eight colourings (the cloth turns in hue and darkness, skin and hair stay), so that nobody within 8 m has a twin.
   Vertex shader only, nothing is allocated per frame. */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;
import {photo} from "./r3d-out-base.js";
import {NEAR_SETS} from "./r3d-near-sets.js";

/* who is near-capable and which of the ten: a spatial greedy colouring over (person, colouring) pairs, so that no pair is used twice within 8 m */
export function assignNear(P,D,n,pl,set){
  const out=new Float32Array(n*2).fill(-1); if(!set) return out;
  const ids={man:[],woman:[],child:[]}; set.sex.forEach((s,i)=>{ (s==="m"?ids.man:s==="w"?ids.woman:ids.child).push(i); });
  const cell=8, H=new Map(), key=(i,j)=>(i+4096)*8192+(j+4096), NC=8, used=new Uint8Array(set.sex.length*NC), cand=[];
  const cells=new Int32Array(n*2);
  for(let i=0;i<n;i++){ const ci=Math.floor(P[i*4]/cell), cj=Math.floor(P[i*4+2]/cell); cells[i*2]=ci; cells[i*2+1]=cj; const k=key(ci,cj); let L=H.get(k); if(!L) H.set(k,L=[]); L.push(i); }
  for(let i=0;i<n;i++){ const fp=pl[D[i*4]|0]; if(!fp||fp.sit||fp.pair) continue;
    const list=fp.child?ids.child:(fp.kind==="woman"?ids.woman:ids.man); if(!list.length) continue;
    used.fill(0); const px=P[i*4], pz=P[i*4+2];
    for(let a=-1;a<=1;a++) for(let b=-1;b<=1;b++){ const L=H.get(key(cells[i*2]+a,cells[i*2+1]+b)); if(!L) continue; for(const j of L){ if(j>=i||out[j*2]<0) continue; const dx=P[j*4]-px, dz=P[j*4+2]-pz; if(dx*dx+dz*dz<64) used[out[j*2]*NC+out[j*2+1]]=1; } }
    const r=D[i*4+1]; cand.length=0; const o=((r*9301.7)%1+1)%1;
    for(let c=0;c<NC;c++) for(let q=0;q<list.length;q++){ const id=list[q]; if(set.umb[id]&&((r*131.3)%1)>0.12) continue; if(!used[id*NC+c]) cand.push([id,c]); }
    if(cand.length){ const pick=cand[Math.floor(o*cand.length)%cand.length]; out[i*2]=pick[0]; out[i*2+1]=pick[1]; }
    else { const id=list[Math.floor(o*list.length)%list.length]; out[i*2]=id; out[i*2+1]=Math.floor(((r*77.7)%1)*NC); } }
  return out; }

const VS=`uniform vec2 uSd; uniform vec4 uSpot[6]; uniform vec4 uLead; uniform float uT; uniform float uMir; uniform float uFlash; uniform float uNr; uniform vec2 uRes; uniform vec2 uAt; uniform float uKind[10]; uniform vec2 uPh[40];
attribute vec4 aP; attribute vec4 aD; attribute vec2 aN; varying float vL; varying vec2 vUv; varying vec3 vT; varying float vCut; varying vec2 vQ; varying vec4 vFl; varying vec2 vH;
#include <common>
#include <fog_pars_vertex>
void main(){
  vec2 n=cameraPosition.xz-aP.xz; float d=max(length(n),0.01); n/=d;
  float r=aD.y, r1=fract(r*7.31), r2=fract(r*5.37+0.17), r3=fract(r*13.7+0.41), r4=fract(r*29.3+0.07), r5=fract(r*3.9+0.6);
  float rN=uNr*(0.86+0.28*fract(r*17.7)), dmin=max(3.2,projectionMatrix[1][1]*uRes.y*0.00269);
  float k=aD.z*step(dmin,d)*step(d,rN)*step(-0.5,aN.x);
  if(k<0.5){ gl_Position=vec4(2.0,2.0,2.0,1.0); vUv=vec2(0.0); vL=0.0; vT=vec3(0.0); vCut=0.5; vQ=vec2(0.0); vFl=vec4(0.0); vH=vec2(0.0); vec4 mvPosition=viewMatrix*vec4(aP.xyz,1.0); 
    #include <fog_vertex>
    return; }
  vec2 lk=vec2(cos(aP.w),sin(aP.w));
  float ex=0.0, bw=0.0; vec2 bt=vec2(0.0);
  for(int i=0;i<6;i++){ float dd=distance(uSpot[i].xy,aP.xz), w=uSpot[i].w*(1.0-smoothstep(uSpot[i].z*0.4,uSpot[i].z,dd)); if(w>bw){ bw=w; bt=uSpot[i].xy-aP.xz; } ex=max(ex,w); }
  vec2 tl=uLead.xy-aP.xz; float dl=max(length(tl),0.01); tl/=dl;
  float fo=uLead.w*(1.0-smoothstep(uLead.z*0.7,uLead.z,dl))*step(0.18,r2)*step(-0.3,dot(tl,lk));
  lk=normalize(mix(lk,tl,fo*(0.55+0.4*r1))+vec2(0.0001,0.0));
  if(bw>0.3&&r3>0.25){ vec2 tb=normalize(bt+vec2(0.0001,0.0)); lk=normalize(mix(lk,tb,bw*0.6)); }
  float ca=dot(lk,n), sa=dot(lk,vec2(n.y,-n.x)), an=atan(abs(sa),ca)/0.7853982;
  float vw=an<1.5?0.0:1.0;
  float th=0.10+0.80*r1, up=step(th,ex), cyc=fract(uT*(0.040+0.030*r2)+r3*7.0);
  float pose=0.0;
  if(cyc<0.085&&r<0.62) pose=1.0; else if(cyc>0.50&&cyc<0.56&&r>0.62) pose=2.0;
  if(up>0.5){ pose=(r4<0.55)?1.0:2.0; if(ex>th+0.30&&r5<0.72) pose=3.0; if(ex>th+0.5) pose=(r5<0.5)?3.0:pose; }
  float kd=uKind[int(aN.x)], B=0.0;
  if(kd<0.5){ if(pose==1.0||pose==3.0||(fract(cyc*3.3+r3)<0.30&&r<0.8)) B=1.0; }
  else if(kd<1.5){ if(pose==2.0||pose==3.0||fract(cyc*2.1+r2)<(0.12+0.25*step(0.5,r4))) B=1.0; }
  else { if(pose==3.0) B=1.0; }
  float flip=(an>0.5)?(sa>0.0?uMir:1.0-uMir):step(0.5,r4);
  float cell=aN.x*4.0+B*2.0+vw, col=mod(cell,8.0), row=floor(cell/8.0);
  float el=clamp((cameraPosition.y-aP.y-1.0)/d,0.0,1.2);
  float hop=(pose==3.0&&kd>1.5)?abs(sin(uT*(5.8+r2*1.6)+r3*40.0))*0.05:0.0, sway=sin(uT*(0.35+0.5*r2)+r3*30.0)*0.012*(1.0-0.6*B);
  vec3 upv=normalize(vec3(-n.x*0.4*el,1.0,-n.y*0.4*el));
  vec3 p=aP.xyz+(vec3(n.y,0.0,-n.x)*(position.x*1.1+sway)+upv*(position.y*2.2*(0.93+0.13*r5)+hop));
  vL=0.48+0.34*dot(n,uSd)+dot(vec2(n.y,-n.x),uSd)*position.x*2.6+(position.y-0.4)*0.42;
  vec4 mvPosition=viewMatrix*vec4(p,1.0); gl_Position=projectionMatrix*mvPosition;
  float u=mix(0.5+position.x,0.5-position.x,flip);
  vUv=vec2((col+0.03+u*0.94)/uAt.x,(row+1.0-0.006-position.y*0.988)/uAt.y);
  float cls=aN.y, br=cls<2.5?1.0:(cls<3.5?0.80:(cls<4.5?1.10:(cls<5.5?0.90:(cls<6.5?0.86:1.06))));
  vT=vec3(aD.w*br)*vec3(1.0+0.06*(fract(aD.y*9.7)-0.5),1.0,1.0-0.06*(fract(aD.y*9.7)-0.5)); vCut=0.5;
  vH=vec2(cls<0.5?0.0:cls<1.5?1.05:cls<2.5?-1.15:cls<3.5?0.55:cls<4.5?-0.6:cls<5.5?2.3:cls<6.5?1.6:-1.9,1.0);
  float fk=fract(uT*0.045+r3*17.0), fon=(B>0.5&&kd<0.5)?step(fk,0.006)*step(r4,uFlash):0.0;
  vec2 ph=uPh[int(cell)]; vQ=vec2(position.x+0.5,position.y); vFl=vec4(flip>0.5?1.0-ph.x:ph.x,ph.y,fon,0.07+0.004*d);
  #include <fog_vertex>
}`;
const FS=`uniform sampler2D map; uniform vec3 uGain; uniform vec3 uSh; uniform vec3 uSn; uniform vec3 uK; uniform float uMs; varying vec2 vUv; varying vec3 vT; varying float vCut; varying float vL; varying vec2 vQ; varying vec4 vFl; varying vec2 vH;
#include <common>
#include <fog_pars_fragment>
void main(){
  vec4 t=texture2D(map,vUv); float a=t.a;
  float fl=vFl.z*(1.0-smoothstep(0.35,1.0,length((vQ-vFl.xy)*vec2(1.1,2.2)/vFl.w)));
  if(uMs>0.5){ a=clamp((a-vCut)/max(fwidth(a),0.002)+0.5,0.0,1.0); if(a<0.03&&fl<0.02) discard; } else { if(a<vCut&&fl<0.05) discard; a=1.0; }
  vec3 c=min(t.rgb/max(t.a,0.02),vec3(1.0)); c=c*(c*(c*0.305306011+0.682171111)+0.012522878);
  if(abs(vH.x)>0.01){ float mx=max(c.r,max(c.g,c.b)), mn=min(c.r,min(c.g,c.b)); float sk=smoothstep(0.03,0.12,(c.g-c.b)/max(mx,0.02))*step(c.g,c.r)*(1.0-smoothstep(0.55,0.85,(mx-mn)/max(mx,0.02)));
    const vec3 kk=vec3(0.57735); float ca=cos(vH.x), sa=sin(vH.x); vec3 rc=c*ca+cross(kk,c)*sa+kk*dot(kk,c)*(1.0-ca); rc=mix(vec3(dot(rc,vec3(0.3,0.59,0.11))),rc,0.72)*0.9; c=mix(rc,c,sk); }
  float lm=dot(c,vec3(0.3,0.59,0.11)); c=mix(vec3(lm),c,uK.x)*mix(uSh,uSn,smoothstep(0.12,0.88,vL+(sqrt(lm)-uK.z)*uK.y));
  c*=vT*uGain; float k=clamp(fl,0.0,1.0); c=mix(c,vec3(5.0,4.6,3.6),k); a=max(a,k);
  gl_FragColor=vec4(c,a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;
const CARDM={fog:true,side:THREE.DoubleSide,alphaToCoverage:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.ZeroFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor};
const MSC=new WeakMap(), V2=new THREE.Vector2();
function msOf(r){ let v=MSC.get(r); if(v===undefined){ v=0; try{ const a=r.getContext().getContextAttributes(); v=a&&a.antialias&&r.getContext().getParameter(0x80A9)>1?1:0; }catch(e){} MSC.set(r,v); } return v; }
/* the packing before the picture (the folk, the old years' crowd and this near sheet): three.js r160 sends an instanced mesh's attributes to the graphics chip while it sorts the scene, BEFORE the mesh's
   onBeforeRender, so what onBeforeRender packed was drawn one picture late: the first picture after every cut showed the crowd as the last lens saw it (half of it missing for a frame), and a picture
   for another lens in between took the main lens' people. The scene's onBeforeRender comes before the sorting: the people pack there (the hook goes on the scene once, after whatever hook it had; a mesh
   that has left the scene leaves the list). The mesh's own onBeforeRender packs only what the hook did not (a scene without it, the first picture). prePack(mesh, pack(cam)) -> call(r, scene, cam). */
const PRE=new WeakMap();
function upTo(o,s){ let v=true; for(let p=o;p;p=p.parent){ if(!p.visible) v=false; if(p===s) return v?1:2; } return 0; }   /* (1: in the scene and drawn, 2: in it but hidden, 0: not in it) */
export function prePack(me,pack){ const E={me:me,pack:pack,cam:null,fresh:false,sc:null};
  return (r,sc,cam)=>{ if(E.sc!==sc&&sc&&sc.isScene){ let L=PRE.get(sc); if(!L){ const Q=[], b0=sc.onBeforeRender; L=Q; PRE.set(sc,Q);
        sc.onBeforeRender=function(r2,s,c2,rt){ if(b0) b0.call(this,r2,s,c2,rt); for(let i=Q.length-1;i>=0;i--){ const e=Q[i], u=upTo(e.me,s); if(u===0){ Q.splice(i,1); e.sc=null; continue; } if(u===1&&c2){ e.pack(c2); e.cam=c2; e.fresh=true; } } }; }
      E.sc=sc; if(L.indexOf(E)<0) L.push(E); }
    if(!(E.fresh&&E.cam===cam)) pack(cam); E.fresh=false; }; }

/* far: the far mesh (its uniforms are shared); attrs: its instanced attributes; returns the near mesh (a child of the far one) or null.
   Every picture the people within 21 m of the lens are packed into small buffers of its own (nothing allocated), so that the near mesh costs a few hundred triangles, not two for each of the thousands along the track. */
export function nearAssign(attrs,n,pl,setName){ const set=NEAR_SETS[setName]; return set&&n?assignNear(attrs.aP.array,attrs.aD.array,n,pl,set):null; }
export function nearMesh(far,attrs,n,pl,setName,an){
  const set=NEAR_SETS[setName]; if(!set||!n||!an) return null;
  const P=attrs.aP.array, D=attrs.aD.array, V=attrs.aV.array;
  const CAP=Math.min(n,1600), pP=new Float32Array(CAP*4), pD=new Float32Array(CAP*4), pN=new Float32Array(CAP*2);
  const bP=new THREE.InstancedBufferAttribute(pP,4), bD=new THREE.InstancedBufferAttribute(pD,4), bN=new THREE.InstancedBufferAttribute(pN,2); [bP,bD,bN].forEach(b=>b.setUsage(THREE.DynamicDrawUsage));
  const g=new THREE.InstancedBufferGeometry(); g.setAttribute("position",new THREE.BufferAttribute(new Float32Array([-0.5,0,0,0.5,0,0,0.5,1,0,-0.5,1,0]),3)); g.setIndex([0,1,2,0,2,3]);
  g.setAttribute("aP",bP); g.setAttribute("aD",bD); g.setAttribute("aN",bN); g.instanceCount=0; g.boundingSphere=new THREE.Sphere(new THREE.Vector3(),1e6);
  const FU=far.material.uniforms, ph=[]; for(let c=0;c<40;c++){ const m=set.marks[c]; ph.push(new THREE.Vector2(m?m[0]:0.5,m?m[1]:0.8)); }
  const U=Object.assign({},FU,{map:{value:photo(set.src)},uNr:{value:18},uRes:{value:new THREE.Vector2(960,540)},uAt:{value:new THREE.Vector2(8,5)},uKind:{value:set.kind.slice()},uPh:{value:ph}});
  far.material.uniforms.uNr=U.uNr;
  const m=new THREE.ShaderMaterial(Object.assign({uniforms:U,vertexShader:VS,fragmentShader:FS},CARDM)), me=new THREE.Mesh(g,m); me.name="people-near"; me.frustumCulled=false; me.matrixAutoUpdate=false; me.renderOrder=1;
  const up=(b,c)=>{ b.clearUpdateRanges(); b.addUpdateRange(0,c*b.itemSize); b.needsUpdate=true; };
  const pack=prePack(me,cam=>{ const cp=cam.position, cx=cp.x, cz=cp.z, R2=21*21; let c=0;
    for(let i=0;i<n&&c<CAP;i++){ const o=i*4, x=P[o]-cx, z=P[o+2]-cz; if(x*x+z*z>R2||V[i]<1||an[i*2]<0) continue; const q=c*4; pP[q]=P[o]; pP[q+1]=P[o+1]; pP[q+2]=P[o+2]; pP[q+3]=P[o+3]; pD[q]=D[o]; pD[q+1]=D[o+1]; pD[q+2]=D[o+2]; pD[q+3]=D[o+3]; pN[c*2]=an[i*2]; pN[c*2+1]=an[i*2+1]; c++; }
    g.instanceCount=c; if(c){ up(bP,c); up(bD,c); up(bN,c); } });   /* (packed before the picture: prePack) */
  me.onBeforeRender=(r,sc,cam)=>{ U.uMs.value=r.getRenderTarget()===null?msOf(r):0; r.getDrawingBufferSize(V2); U.uRes.value.y=V2.y; pack(r,sc,cam); };
  return me; }
