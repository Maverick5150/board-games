/* MOTOCROSS WAR 3D - THE PEOPLE ALONG THE TRACK (owner: people). Used by r3d-outdoor.js: it hands over the places it found (refine) and the textures (set), and gets one instanced mesh back (peopleMesh).
   WHO: crowd-atlas.js, ninety people (and sets for the rain and for the old years) drawn in our own people studio: every one in four moments (standing, filming, a small reaction, cheering) seen from four sides.
   REFINE: the places are loosened up: nobody stands in his neighbour, no two neighbours are the same person, groups talk to each other, the tall ones are not all in front, a few gaps.
   LIFE: most stand and shift their weight; now and then one in ten raises a phone (a camera, a can in the old years) for a while; when the riders come the heads turn with them, phones go up, the ones who have
   their own level clap, point or cheer, and it runs along the fence like a wave; at night two or three flashes a second. Vertex shader only, nothing is allocated per frame. */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;
import {clamp,vnoise,rngf} from "./r3d-util.js";
import {photo} from "./r3d-outdoor.js";
import {nearMesh,nearAssign} from "./r3d-people-near.js";
import {nearMesh as fineMesh} from "./r3d-people-fine.js";   /* my own finer sheet (r3d-people-fine.js): used instead of the above when MXWar.fineCrowd is set */   /* (the sheet for everybody nearer than about 18 m: one more mesh, a child of this one) */
const GL=typeof window!=="undefined"?window:globalThis, MXG=GL.MXWar;
try{ if(GL.location&&/[?&]fine=1/.test(GL.location.search)) MXG.fineCrowd=1; }catch(e){}   /* (?fine=1: my finer sheet instead of the other team's near sheet) */

/* which set of people this race day has: rain (hoods, ponchos, umbrellas), the old years (no phones: cameras and cans), or today's */
export function setFor(look){
  const A=MXG.CrowdAtlas, yr=look&&look.year||2000; let ls=null; try{ ls=localStorage.getItem("mx_crowd"); }catch(e){}
  const wet=look&&(look.rain||(look.wet||0)>=0.6||look.weather==="rain"), era=yr<1985?"e70":yr<2000?"e90":yr<2010?"e00":"modern";   /* (the clothes and the hair of the time: the seventies, the eighties and nineties, the two thousands, today) */
  let name=ls?ls:look&&look.crowd||(wet&&A.sets.rain&&A.sets.rain.ok?"rain":A.sets[era]?era:"modern");
  if(!A.sets[name]) name="modern"; A.people=A.sets[name].people; A.setName=name; return name; }

/* places: [x, y, z, look, person, random, scale, light] as r3d-outdoor.js found them -> the same, loosened up */
export function refine(P,ctx){
  const A=MXG.CrowdAtlas, pl=A.sets[A.setName||"modern"].people, R=ctx.rnd, n=P.length, cell=2.2, H=new Map(), key=(i,j)=>(i+4096)*8192+(j+4096);
  const stand=[], sit=[], kids=[], pairs=[]; for(let i=0;i<pl.length;i++){ if(pl[i].pair){ pairs.push(i); continue; } (pl[i].sit?sit:stand).push(i); if(pl[i].child) kids.push(i); }
  const grown=stand.filter(i=>!pl[i].child);
  for(let i=0;i<n;i++){ const p=P[i], k=key(Math.floor(p[0]/cell),Math.floor(p[2]/cell)); let L=H.get(k); if(!L) H.set(k,L=[]); L.push(i); }
  const near=(p,r,f)=>{ const ci=Math.floor(p[0]/cell), cj=Math.floor(p[2]/cell), c=Math.ceil(r/cell); for(let a=-c;a<=c;a++) for(let b=-c;b<=c;b++){ const L=H.get(key(ci+a,cj+b)); if(L) for(const j of L) f(P[j],j); } };
  /* 1. nobody inside a neighbour: push two that are too close apart, drop what still sits in somebody */
  const drop=new Uint8Array(n);
  for(let it=0;it<2;it++) for(let i=0;i<n;i++){ if(drop[i]) continue; const p=P[i]; near(p,0.6,(q,j)=>{ if(j<=i||drop[j]) return; const dx=q[0]-p[0], dz=q[2]-p[2], d=Math.hypot(dx,dz), m=0.46+0.06*(p[5]+q[5]-1); if(d<m){ if(d<0.22){ drop[j]=1; return; } const s=(m-d)/2/d; p[0]-=dx*s; p[2]-=dz*s; q[0]+=dx*s; q[2]+=dz*s; } }); }
  /* 2. where they gather: most of the crowd stands in a few places (the start, the big jump, the hill over the best turn); long stretches of fence have nobody or two or three, and a few stand in a clump of their own */
  { const C=[], gs=14, cnt=new Map(); for(let i=0;i<n;i++){ if(drop[i]) continue; const k=key(Math.floor(P[i][0]/gs),Math.floor(P[i][2]/gs)); cnt.set(k,(cnt.get(k)||0)+1); }
    const cells=[]; cnt.forEach((c,k)=>cells.push([c,k])); cells.sort((a,b)=>b[0]-a[0]); const K=Math.max(3,Math.min(8,Math.round(n/220))), top=cells.slice(0,Math.max(K*4,12));
    for(let t=0;t<60&&C.length<K&&top.length;t++){ const e=top[(R()*R()*top.length)|0], ci=Math.floor(e[1]/8192)-4096, cj=e[1]-(ci+4096)*8192-4096, x=(ci+0.5)*gs, z=(cj+0.5)*gs; if(C.some(c=>Math.hypot(c[0]-x,c[1]-z)<70)) continue; C.push([x,z,26+R()*34,(C.length<2?1:0.8)+R()*0.2]); }
    for(let i=0;i<n;i++){ if(drop[i]) continue; const p=P[i]; let d=9; for(const c of C){ const e=Math.hypot(p[0]-c[0],p[2]-c[1])/c[2]; if(e<d) d=e; }
      const clump=vnoise(p[0]/7.1+3,p[2]/7.1+9), keep=d<0.55?1:d<1?1-0.55*(d-0.55)/0.45:0.45*Math.exp(-(d-1)*1.8)+0.09, k=Math.min(1,keep*(0.35+1.3*clump));
      if(R()>k) drop[i]=1; } }
  /* 3. who: the old pick is kept unless the same person stands near; seated ones stay seated; children now and then, one on a man's shoulders is a picture of its own (not here) */
  for(let i=0;i<n;i++){ if(drop[i]) continue; const p=P[i], sitting=!!(pl[p[4]]&&pl[p[4]].sit), used=new Set(), c=[0,0]; near(p,3.6,(q,j)=>{ if(j!==i&&!drop[j]&&j<i) used.add(q[4]); if(j!==i&&Math.hypot(q[0]-p[0],q[2]-p[2])<1.6&&j<i) c[0]++; });
    const L=sitting?sit:(R()<0.012&&pairs.length?pairs:R()<0.06&&kids.length?kids:grown); let id=p[4]; if(used.has(id)||!L.includes(id)||(pl[id]&&(pl[id].child&&R()<0.5||pl[id].pair&&R()<0.7))){ for(let t=0;t<8;t++){ id=L[(R()*L.length)|0]; if(!used.has(id)) break; } } p[4]=id; }
  /* 4. looks: a loose spread round the way they were turned, the ones in a group turn to each other now and then */
  for(let i=0;i<n;i++){ if(drop[i]) continue; const p=P[i]; p[3]+=(R()-0.5)*0.5; let best=null, bd=1.5; near(p,1.5,(q,j)=>{ if(j===i||drop[j]) return; const d=Math.hypot(q[0]-p[0],q[2]-p[2]); if(d<bd){ bd=d; best=q; } }); if(best&&R()<0.34) p[3]=Math.atan2(best[2]-p[2],best[0]-p[0])+(R()-0.5)*0.5; }
  /* 5. the finer sheet's ten people (the last NS of them sit in folding chairs, as the ones that sit in the far sheet do): the nearer two neighbours stand, the less likely they are the same man (the whole part before the point is who, the rest is his chance) */
  { const NR=MXG.fineCrowd&&A.sets[A.setName||"modern"].near; if(NR){ const NN=NR.n, NS=NR.sit||0, cost=new Float32Array(NN), asg=new Int16Array(n).fill(-1);
    for(let i=0;i<n;i++){ if(drop[i]) continue; const p=P[i], sits=!!(pl[p[4]]&&pl[p[4]].sit), lo=sits&&NS?NN-NS:0, hi=sits&&NS?NN:NN-NS; cost.fill(0); near(p,6.6,(q,j)=>{ if(j>=i||drop[j]||asg[j]<0) return; const dx=q[0]-p[0], dz=q[2]-p[2]; cost[asg[j]]+=1/(0.5+dx*dx+dz*dz); });
      let b=lo, bc=1e9; for(let k=lo;k<hi;k++){ const c=cost[k]+R()*0.02; if(c<bc){ bc=c; b=k; } } asg[i]=b; p[5]=b+Math.min(0.999,p[5]%1); } } }
  const O=[]; for(let i=0;i<n;i++) if(!drop[i]) O.push(P[i]); return O; }

/* ---------------- the mesh ---------------- */
const FS=`uniform sampler2D map; uniform vec3 uGain; uniform vec3 uSh; uniform vec3 uSn; uniform vec3 uK; uniform float uMs; uniform float uNear; uniform vec2 uFd; varying vec2 vUv; varying vec3 vT; varying float vCut; varying float vL; varying vec2 vQ; varying vec4 vFl; varying vec3 vS; varying float vD;
#include <common>
#include <fog_pars_fragment>
void main(){
  if(vS.z>0.5){ /* the soft contact shadow on the ground, stretched away from the sun: one dark blot, thinned by the picture's own dither */
    float al=(1.0-smoothstep(0.08,1.0,length(vS.xy)))*vS.z*0.62; float dz=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))));
    if(uMs<0.5&&al<dz) discard; if(uMs>0.5&&al<0.03) discard;
    gl_FragColor=vec4(vec3(0.028,0.024,0.020),uMs>0.5?al:1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
    return; }
  if(uNear>0.5&&smoothstep(uFd.x,uFd.y,vD)<=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))))) discard;   /* (nearer than 15 m the fine sheet draws him; up to 19 m the two sheets share the dither) */
  vec4 t=texture2D(map,vUv); float a=t.a;
  float fl=vFl.z*(1.0-smoothstep(0.35,1.0,length((vQ-vFl.xy)*vec2(1.1,2.2)/vFl.w)));
  if(uMs>0.5){ a=clamp((a-vCut)/max(fwidth(a),0.002)+0.5,0.0,1.0); if(a<0.03&&fl<0.02) discard; } else { if(a<vCut&&fl<0.05) discard; a=1.0; }
  vec3 c=min(t.rgb/max(t.a,0.02),vec3(1.0)); c=c*(c*(c*0.305306011+0.682171111)+0.012522878);
  float lm=dot(c,vec3(0.3,0.59,0.11)); c=mix(vec3(lm),c,uK.x)*mix(uSh,uSn,smoothstep(0.12,0.88,vL+(sqrt(lm)-uK.z)*uK.y));
  c*=vT*uGain; float k=clamp(fl,0.0,1.0); c=mix(c,vec3(5.0,4.6,3.6),k); a=max(a,k);
  gl_FragColor=vec4(c,a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;
const VS=`uniform vec2 uSd; uniform vec4 uSpot[6]; uniform vec4 uLead; uniform float uT; uniform float uMir; uniform vec4 uAt; uniform float uFlash; uniform float uHd[96]; uniform float uNr; uniform float uFn; uniform vec2 uFd;
attribute vec4 aP; attribute vec4 aD; attribute float aV; attribute vec2 aN; varying float vL; varying vec2 vUv; varying vec3 vT; varying float vCut; varying vec2 vQ; varying vec4 vFl; varying vec3 vS;
#include <common>
#include <fog_pars_vertex>
void main(){
  vS=vec3(0.0); vD=0.0;
  if(position.z>0.5){ /* the shadow: a flat card on the ground, long away from the sun, as wide as the shoulders */
    vec2 dir=-normalize(uSd+vec2(0.0001,0.0)); float dd=length(cameraPosition.xz-aP.xz), kk=aV*aD.z*step(1.7,dd), sl=0.95+0.5*fract(aD.y*3.1), sw=0.36+0.10*fract(aD.y*5.3);
    vec3 pg=aP.xyz+vec3(dir.x*(0.30+position.y*sl*0.5)-dir.y*position.x*sw, 0.05, dir.y*(0.30+position.y*sl*0.5)+dir.x*position.x*sw);
    vec4 mvg=viewMatrix*vec4(pg,1.0); gl_Position=projectionMatrix*mvg; if(kk<0.5) gl_Position=vec4(2.0,2.0,2.0,1.0);
    vL=0.5; vUv=vec2(0.0); vCut=0.5; vQ=vec2(0.0); vFl=vec4(0.0); vT=vec3(aD.w); vS=vec3(position.x,position.y,clamp(aD.w*0.9,0.0,1.0)*step(0.3,aD.w));
    vec4 mvPosition=mvg;
    #include <fog_vertex>
    return; }
  vec2 n=cameraPosition.xz-aP.xz; float d=max(length(n),0.01); n/=d; vD=d;
  float id=aD.x, r=fract(aD.y), r1=fract(r*7.31), r2=fract(r*5.37+0.17), r3=fract(r*13.7+0.41), r4=fract(r*29.3+0.07), r5=fract(r*3.9+0.6);
  vec2 lk=vec2(cos(aP.w),sin(aP.w));
  /* the noise here (the leader, whoever is in the air, a crash, the flag): how strong, and where it is */
  float ex=0.0, bw=0.0; vec2 bt=vec2(0.0);
  for(int i=0;i<6;i++){ float dd=distance(uSpot[i].xy,aP.xz), w=uSpot[i].w*(1.0-smoothstep(uSpot[i].z*0.4,uSpot[i].z,dd)); if(w>bw){ bw=w; bt=uSpot[i].xy-aP.xz; } ex=max(ex,w); }
  vec2 tl=uLead.xy-aP.xz; float dl=max(length(tl),0.01); tl/=dl;
  float fo=uLead.w*(1.0-smoothstep(uLead.z*0.7,uLead.z,dl))*step(0.18,r2)*step(-0.3,dot(tl,lk));
  lk=normalize(mix(lk,tl,fo*(0.55+0.4*r1))+vec2(0.0001,0.0));
  if(bw>0.3&&r3>0.25){ vec2 tb=normalize(bt+vec2(0.0001,0.0)); lk=normalize(mix(lk,tb,bw*0.6)); }
  float ca=dot(lk,n), sa=dot(lk,vec2(n.y,-n.x)), an=atan(abs(sa),ca)/0.7853982;
  float vw=an<0.5?0.0:an<1.5?1.0:an<2.5?2.0:3.0;
  /* which moment: the ones who have their own level go up when the noise is higher, the rest of the time most stand; one in ten films for a while, one in twelve reacts */
  float th=0.10+0.80*r1, up=step(th,ex), cyc=fract(uT*(0.040+0.030*r2)+r3*7.0), calm=0.0;
  float pose=0.0;
  if(cyc<0.085&&r<0.62) pose=1.0; else if(cyc>0.50&&cyc<0.56&&r>0.62) pose=2.0;
  if(up>0.5){ pose=(r4<0.55)?1.0:2.0; if(ex>th+0.30&&r5<0.72) pose=3.0; if(ex>th+0.5) pose=(r5<0.5)?3.0:pose; }
  if(vw>2.5&&pose==3.0&&r5>0.4) pose=2.0;
  float flip=(vw>0.5&&vw<2.5)?(sa>0.0?uMir:1.0-uMir):step(0.5,r4);
  float col=mod(id,3.0)*16.0+pose*4.0+vw, row=floor(id/3.0);
  float el=clamp((cameraPosition.y-aP.y-1.0)/d,0.0,1.2), k=aV*aD.z*step(max(1.7,min(projectionMatrix[1][1]*uFd.x*1.1/uFd.y,12.0)),d)*step(uFn,d)*(uNr>0.5?(aN.x<-0.5?step(10.0,d):step(uNr*(0.86+0.28*fract(r*17.7)),d)):1.0);   /* (whoever the near sheet draws is not drawn here) */
  float hop=(pose==3.0)?abs(sin(uT*(5.8+r2*1.6)+r3*40.0))*0.05:(pose==1.0?0.0:0.0), sway=sin(uT*(0.35+0.5*r2)+r3*30.0)*0.014*(1.0-0.6*step(1.0,pose));
  vec3 upv=normalize(vec3(-n.x*0.4*el,1.0,-n.y*0.4*el));
  vec3 p=aP.xyz+(vec3(n.y,0.0,-n.x)*(position.x*1.1+sway)+upv*(position.y*2.2*(0.93+0.13*r5)+hop))*k;
  vL=0.48+0.34*dot(n,uSd)+dot(vec2(n.y,-n.x),uSd)*position.x*2.6+(position.y-0.4)*0.42;
  vec4 mvPosition=viewMatrix*vec4(p,1.0); gl_Position=projectionMatrix*mvPosition;
  float u=mix(0.5+position.x,0.5-position.x,flip);
  vUv=vec2((col+0.03+u*0.94)/uAt.x,(row+1.0-0.006-position.y*0.988)/uAt.y);
  vT=vec3(aD.w)*vec3(1.0+0.10*(fract(aD.y*9.7)-0.5),1.0,1.0-0.10*(fract(aD.y*9.7)-0.5)); vCut=mix(0.5,0.22,smoothstep(14.0,110.0,d));
  /* a camera flash at a phone: now and then, the ones who film; at night two or three a second in the whole picture, by day hardly one */
  float fk=fract(uT*0.045+r3*17.0), fon=(pose==1.0&&vw<2.5)?step(fk,0.006)*step(r4,uFlash):0.0;
  vQ=vec2(position.x+0.5,position.y); vFl=vec4(0.5+(flip>0.5?-1.0:1.0)*(0.03+0.04*r1)*step(0.5,vw),clamp(uHd[int(id)]+0.015,0.0,0.99),fon,0.09+0.0045*d+0.03*r2);
  #include <fog_vertex>
}`;
const CARDM={fog:true,side:THREE.DoubleSide,alphaToCoverage:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.ZeroFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor};
const MSC=new WeakMap(), V2=new THREE.Vector2();
function msOf(r){ let v=MSC.get(r); if(v===undefined){ v=0; try{ const a=r.getContext().getContextAttributes(); v=a&&a.antialias&&r.getContext().getParameter(0x80A9)>1?1:0; }catch(e){} MSC.set(r,v); } return v; }

/* tier: "lo" | "hi"; attrs: {aP, aD, aV}; extra: uniforms of r3d-outdoor (uSpot, uLead, uT, uSd, uSh, uSn, uK); flash: 0..1 (the night) */
export function peopleMesh(tier,attrs,n,extra,flash){
  const A=MXG.CrowdAtlas, S=A.sets[A.setName||"modern"], T=S[tier], pl=S.people, rows=Math.ceil(pl.length/A.per), hd=new Float32Array(96);
  for(let i=0;i<pl.length&&i<96;i++) hd[i]=pl[i].h*0.945/2.2;
  const g=new THREE.InstancedBufferGeometry(); g.setAttribute("position",new THREE.BufferAttribute(new Float32Array([-0.5,0,0,0.5,0,0,0.5,1,0,-0.5,1,0, -1,-1,1,1,-1,1,1,1,1,-1,1,1]),3)); g.setIndex([0,1,2,0,2,3,4,5,6,4,6,7]);
  /* what the lens sees is packed every picture (nobody behind the lens or far to the side, nobody hidden): fewer triangles than one card for each of the thousands along the track; nothing is allocated */
  const sP=attrs.aP.array, sD=attrs.aD.array, sV=attrs.aV.array, an=MXG.fineCrowd?null:nearAssign(attrs,n,pl,A.setName);
  const kP=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4), kD=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4), kV=new THREE.InstancedBufferAttribute(new Uint8Array(n),1), kN=an?new THREE.InstancedBufferAttribute(new Float32Array(n*2),2):null;
  [kP,kD,kV].forEach(b=>b.setUsage(THREE.DynamicDrawUsage)); if(kN) kN.setUsage(THREE.DynamicDrawUsage); const kN2=kN?kN.array:null;
  g.setAttribute("aP",kP); g.setAttribute("aD",kD); g.setAttribute("aV",kV); if(kN) g.setAttribute("aN",kN); g.instanceCount=n; g.boundingSphere=new THREE.Sphere(new THREE.Vector3(),1e6);
  const upd=(b,c)=>{ b.clearUpdateRanges(); b.addUpdateRange(0,c*b.itemSize); b.needsUpdate=true; };
  const U=Object.assign(THREE.UniformsUtils.clone(THREE.UniformsLib.fog),{map:{value:photo(T.src)},uGain:{value:new THREE.Vector3(1,1,1)},uMs:{value:0},uSd:{value:new THREE.Vector2(1,0)},uSh:{value:new THREE.Vector3(1,1,1)},uSn:{value:new THREE.Vector3(1,1,1)},uK:{value:new THREE.Vector3(1,0,0.4)},
    uAt:{value:new THREE.Vector4(A.cols,rows,0,0)},uFlash:{value:flash},uHd:{value:hd},uNr:{value:0},uFn:{value:0},uFd:{value:new THREE.Vector2(540,1.6*T.ch)}},extra||{});
  const m=new THREE.ShaderMaterial(Object.assign({uniforms:U,vertexShader:VS,fragmentShader:FS},CARDM)), me=new THREE.Mesh(g,m); me.name="people"; me.frustumCulled=false; me.matrixAutoUpdate=false;
  me.onBeforeRender=(r,sc,cam)=>{ U.uMs.value=r.getRenderTarget()===null?msOf(r):0; r.getDrawingBufferSize(V2); U.uFd.value.x=V2.y;
    const e=cam.matrixWorld.elements, cx=e[12], cy=e[13], cz=e[14], fx=-e[8], fy=-e[9], fz=-e[10], rx=e[0], ry=e[1], rz=e[2], xs=1.12/Math.max(0.2,cam.projectionMatrix.elements[0]), pP=kP.array, pD=kD.array, pV=kV.array; let c=0;
    for(let i=0;i<n;i++){ if(sV[i]<1) continue; const o=i*4, dx=sP[o]-cx, dy=sP[o+1]-cy, dz=sP[o+2]-cz, dep=dx*fx+dy*fy+dz*fz; if(dep<-3) continue; const lat=dx*rx+dy*ry+dz*rz; if((lat<0?-lat:lat)>(dep+4)*xs+2.5) continue;
      const q=c*4; pP[q]=sP[o]; pP[q+1]=sP[o+1]; pP[q+2]=sP[o+2]; pP[q+3]=sP[o+3]; pD[q]=sD[o]; pD[q+1]=sD[o+1]; pD[q+2]=sD[o+2]; pD[q+3]=sD[o+3]; pV[c]=1; if(an){ kN2[c*2]=an[i*2]; kN2[c*2+1]=an[i*2+1]; } c++; }
    g.instanceCount=c; if(c){ upd(kP,c); upd(kD,c); upd(kV,c); if(an) upd(kN,c); } };   /* (nobody is drawn larger than 1.6 times his own pixels: nearer than that the card is left out) */   /* (nobody is drawn larger than 1.6 times his own pixels: nearer than that the card is left out) */
  const nm=MXG.fineCrowd?(S.near&&attrs.aV&&attrs.aV.array?fineMesh(me,attrs,S.near):null):nearMesh(me,attrs,n,pl,A.setName,an); if(nm) me.add(nm);   /* (MXWar.fineCrowd: my finer sheet instead of the other one; one near mesh either way) */
  me.userData.crowd={n:n,places:sP,near:an};   /* (for the tests) */
  return me; }
