/* MOTOCROSS WAR 3D - THE PEOPLE NEAR THE LENS (owner: people). Everybody nearer than about 19 m is drawn from a second, finer sheet (art/crowd4-near.webp, 1024 x 1280: ten people x two moments x two sides
   in cells of 128 x 256 px = 0.86 cm a pixel, made in our own people studio: modelled heads with eyes, nose, mouth and ears, hanging shoulders, hands with thumbs, folds in the cloth, shoes on the ground).
   Nobody is drawn bigger than 1.6 times his own pixels: nearer than about 3.8 m he is left out. The far sheet (crowd-atlas.js) carries on beyond; between 15 and 19 m one dissolves into the other.
   The cloth is grey in the sheet with a mark in its colour (jackets and shirts: violet, trousers: green-blue): the shader dresses it, so ten bodies come in eight shirts and five trousers.
   One instanced mesh, one draw call; the few people in range are copied into a small buffer when a picture is drawn (nothing is allocated). The places, who they are and when they move come from r3d-people.js. */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;
import {photo} from "./r3d-out-base.js";
const GL=typeof window!=="undefined"?window:globalThis, MXG=GL.MXWar;
export const CAP=900;
/* where the fine sheet works, by what the lens sees: nobody is drawn bigger than 1.6 times his own pixels (a man 1.8 m, 209 px of the sheet, card up to 1.2 times: nearer than k * 1.2 / 334 he is left out, k = 1.8 m * lens height / (2 tan(fov / 2)));
   the far sheet (79 px for a man) carries on from where he is smaller than 95 px, and further out than 19.5 m always; between the two they share the dither (the last 4 m) */
export function rangeOf(cam,H,o){ const k=1.8*H/(2*Math.tan(Math.max(0.12,cam.fov*0.00872665))), far=Math.min(Math.max(19.5,k/95),90); o[0]=Math.max(2.4,k*1.2/334); o[1]=far-4; o[2]=far-0.5; return o; }
/* the cloth: linear colours, dull, as people wear on a race day (jackets, shirts / trousers) */
const TOPS=[[0.100,0.100,0.110],[0.050,0.070,0.150],[0.140,0.160,0.070],[0.330,0.130,0.060],[0.250,0.060,0.050],[0.340,0.250,0.070],[0.220,0.220,0.230],[0.060,0.140,0.090]];
const BOTS=[[0.025,0.040,0.090],[0.110,0.180,0.300],[0.015,0.015,0.017],[0.220,0.200,0.110],[0.140,0.140,0.150]];
const RTOPS=[[0.040,0.060,0.140],[0.120,0.140,0.060],[0.020,0.020,0.025],[0.400,0.300,0.050],[0.200,0.040,0.040],[0.140,0.150,0.160],[0.040,0.110,0.070],[0.100,0.180,0.300]];
const RBOTS=[[0.020,0.030,0.070],[0.070,0.100,0.170],[0.012,0.012,0.014],[0.150,0.140,0.080],[0.100,0.100,0.110]];
const VS=`uniform vec2 uSd; uniform vec4 uSpot[6]; uniform vec4 uLead; uniform float uT; uniform float uMir; uniform float uFlash; uniform vec4 uPh[10]; uniform vec3 uTop[8]; uniform vec3 uBot[5]; uniform vec3 uRng; uniform vec2 uAt;
attribute vec4 aP; attribute vec4 aD; attribute float aV; varying float vL; varying vec2 vUv; varying vec3 vT; varying float vCut; varying vec2 vQ; varying vec4 vFl; varying vec3 vTc; varying vec3 vBc; varying float vD;
#include <common>
#include <fog_pars_vertex>
void main(){
  vec2 n=cameraPosition.xz-aP.xz; float d=max(length(n),0.01); n/=d; vD=d;
  float nid=floor(aD.y), r=aD.y-nid, r1=fract(r*7.31), r2=fract(r*5.37+0.17), r3=fract(r*13.7+0.41), r4=fract(r*29.3+0.07), r5=fract(r*3.9+0.6);
  vec2 lk=vec2(cos(aP.w),sin(aP.w));
  float ex=0.0, bw=0.0; vec2 bt=vec2(0.0);
  for(int i=0;i<6;i++){ float dd=distance(uSpot[i].xy,aP.xz), w=uSpot[i].w*(1.0-smoothstep(uSpot[i].z*0.4,uSpot[i].z,dd)); if(w>bw){ bw=w; bt=uSpot[i].xy-aP.xz; } ex=max(ex,w); }
  vec2 tl=uLead.xy-aP.xz; float dl=max(length(tl),0.01); tl/=dl;
  float fo=uLead.w*(1.0-smoothstep(uLead.z*0.7,uLead.z,dl))*step(0.18,r2)*step(-0.3,dot(tl,lk));
  lk=normalize(mix(lk,tl,fo*(0.55+0.4*r1))+vec2(0.0001,0.0));
  if(bw>0.3&&r3>0.25){ vec2 tb=normalize(bt+vec2(0.0001,0.0)); lk=normalize(mix(lk,tb,bw*0.6)); }
  float ca=dot(lk,n), sa=dot(lk,vec2(n.y,-n.x)), an=atan(abs(sa),ca)/0.7853982;
  float vw=an<0.5?0.0:an<1.5?1.0:an<2.5?2.0:3.0;
  /* the same moments as far away: most stand; one in ten films for a while, one in twelve reacts; up go the ones who have their own level when the noise is high */
  float th=0.10+0.80*r1, up=step(th,ex), cyc=fract(uT*(0.040+0.030*r2)+r3*7.0), pose=0.0;
  if(cyc<0.085&&r<0.62) pose=1.0; else if(cyc>0.50&&cyc<0.56&&r>0.62) pose=2.0;
  if(up>0.5){ pose=(r4<0.55)?1.0:2.0; if(ex>th+0.30&&r5<0.72) pose=3.0; if(ex>th+0.5) pose=(r5<0.5)?3.0:pose; }
  vec4 ph=uPh[int(nid)];
  float sp=pose<0.5?0.0:(pose<1.5?ph.z:1.0);   /* (the ones with no phone stand on while the others film) */
  float flip=(vw>0.5&&vw<2.5)?(sa>0.0?uMir:1.0-uMir):step(0.5,r4);
  float view=vw>2.5?1.0:0.0, col=mod(nid,2.0)*4.0+sp*2.0+view, row=floor(nid*0.5);
  float el=clamp((cameraPosition.y-aP.y-1.0)/d,0.0,1.2), k=aV*aD.z*step(uRng.x,d)*(1.0-step(uRng.z+0.5,d));
  float hop=(pose==3.0)?abs(sin(uT*(5.8+r2*1.6)+r3*40.0))*0.05:0.0, sway=sin(uT*(0.35+0.5*r2)+r3*30.0)*0.010*(1.0-0.7*step(1.0,pose));
  vec3 upv=normalize(vec3(-n.x*0.4*el,1.0,-n.y*0.4*el));
  vec3 p=aP.xyz+(vec3(n.y,0.0,-n.x)*(position.x*1.1+sway)+upv*(position.y*2.2*(0.93+0.13*r5)+hop))*k;
  vL=0.48+0.34*dot(n,uSd)+dot(vec2(n.y,-n.x),uSd)*position.x*2.6+(position.y-0.4)*0.42;
  vec4 mvPosition=viewMatrix*vec4(p,1.0); gl_Position=projectionMatrix*mvPosition;
  float u=mix(0.5+position.x,0.5-position.x,flip);
  vUv=vec2((col+0.012+u*0.976)/uAt.x,(row+1.0-0.006-position.y*0.988)/uAt.y);
  vT=vec3(aD.w)*vec3(1.0+0.10*(fract(aD.y*9.7)-0.5),1.0,1.0-0.10*(fract(aD.y*9.7)-0.5)); vCut=mix(0.5,0.3,smoothstep(8.0,19.0,d));
  vTc=uTop[int(floor(fract(r*17.31+0.13)*7.999))]; vBc=uBot[int(floor(fract(r*11.73+0.51)*4.999))];
  float fk=fract(uT*0.045+r3*17.0), fon=(pose==1.0&&ph.z>0.5&&vw<2.5)?step(fk,0.006)*step(r4,uFlash):0.0;
  vQ=vec2(position.x+0.5,position.y); vFl=vec4(flip>0.5?1.0-ph.x:ph.x,ph.y,fon,0.07+0.0035*d+0.02*r2);
  #include <fog_vertex>
}`;
const FS=`uniform sampler2D map; uniform vec3 uGain; uniform vec3 uSh; uniform vec3 uSn; uniform vec3 uK; uniform float uMs; uniform vec3 uRng; varying vec2 vUv; varying vec3 vT; varying float vCut; varying float vL; varying vec2 vQ; varying vec4 vFl; varying vec3 vTc; varying vec3 vBc; varying float vD;
#include <common>
#include <fog_pars_fragment>
void main(){
  float dz=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715)))), fd=smoothstep(uRng.y,uRng.z,vD);
  if(fd>dz) discard;   /* (far away the old sheet's people stand in the dither that is left) */
  vec4 t=texture2D(map,vUv); float a=t.a;
  float fl=vFl.z*(1.0-smoothstep(0.35,1.0,length((vQ-vFl.xy)*vec2(1.1,2.2)/vFl.w)));
  if(uMs>0.5){ a=clamp((a-vCut)/max(fwidth(a),0.002)+0.5,0.0,1.0); if(a<0.03&&fl<0.02) discard; } else { if(a<vCut&&fl<0.05) discard; a=1.0; }
  vec3 raw=min(t.rgb/max(t.a,0.02),vec3(1.0)); float Lg=raw.b, kw=max(Lg,0.05);
  float kk=clamp((raw.b-0.5*(raw.r+raw.g))/kw/0.275,0.0,1.0), fr=clamp((raw.r-raw.g)/kw/0.55,-1.0,1.0);   /* (the mark: blue is as high as the cloth's own light; red over green is a jacket, green over red trousers, level is the seam between) */
  vec3 c=raw*(raw*(raw*0.305306011+0.682171111)+0.012522878);
  float Ll=Lg*(Lg*(Lg*0.305306011+0.682171111)+0.012522878)*1.5625;   /* (the cloth's own light, as the studio drew it) */
  c=mix(c,mix(vBc,vTc,0.5+0.5*fr)*Ll,kk);
  float lm=dot(c,vec3(0.3,0.59,0.11)); c=mix(vec3(lm),c,uK.x)*mix(uSh,uSn,smoothstep(0.12,0.88,vL+(sqrt(lm)-uK.z)*uK.y));
  c*=vT*uGain; float k=clamp(fl,0.0,1.0); c=mix(c,vec3(5.0,4.6,3.6),k); a=max(a,k);
  gl_FragColor=vec4(c,a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;
const CARDM={fog:true,side:THREE.DoubleSide,alphaToCoverage:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.ZeroFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor};
const SYNC=["uSpot","uLead","uT","uMir","uSd","uSh","uSn","uK","uGain","uFlash"];
/* parent: the far mesh (its attributes are the places of everybody; its uniforms are shared); NR: the near sheet's entry of the atlas. Returns the near mesh (a child of the far one) */
export function nearMesh(parent,attrs,NR){
  const cap=CAP, ga=new Float32Array(cap*4), gd=new Float32Array(cap*4), gv=new Float32Array(cap).fill(1);
  const ia=new THREE.InstancedBufferAttribute(ga,4), id=new THREE.InstancedBufferAttribute(gd,4), iv=new THREE.InstancedBufferAttribute(gv,1); ia.setUsage(THREE.DynamicDrawUsage); id.setUsage(THREE.DynamicDrawUsage);
  const g=new THREE.InstancedBufferGeometry(); g.setAttribute("position",new THREE.BufferAttribute(new Float32Array([-0.5,0,0,0.5,0,0,0.5,1,0,-0.5,1,0]),3)); g.setIndex([0,1,2,0,2,3]); g.setAttribute("aP",ia); g.setAttribute("aD",id); g.setAttribute("aV",iv); g.instanceCount=0;
  const ph=[]; for(let i=0;i<10;i++){ const p=NR.ph&&NR.ph[i]; ph.push(new THREE.Vector4(p?p[0]:0.5,p?p[1]:0.8,p?1:0,0)); }
  const oU=parent.material.uniforms, U=Object.assign(THREE.UniformsUtils.clone(THREE.UniformsLib.fog),{map:{value:photo(NR.src)},uMs:{value:0},uAt:{value:new THREE.Vector2(NR.cols,NR.rows)},uRng:{value:new THREE.Vector3(3.8,15.5,19.0)},uPh:{value:ph},
    uTop:{value:(NR.rain?RTOPS:TOPS).map(c=>new THREE.Vector3(c[0],c[1],c[2]))},uBot:{value:(NR.rain?RBOTS:BOTS).map(c=>new THREE.Vector3(c[0],c[1],c[2]))}});
  for(const k of SYNC) U[k]=oU[k];
  const m=new THREE.ShaderMaterial(Object.assign({uniforms:U,vertexShader:VS,fragmentShader:FS},CARDM)), me=new THREE.Mesh(g,m); me.name="people-near"; me.frustumCulled=false; me.matrixAutoUpdate=false; me.renderOrder=1;
  const sP=attrs.aP.array, sD=attrs.aD.array, sV=attrs.aV.array, n=sV.length, tex=U.map.value, RG=U.uRng.value, SZ=new THREE.Vector2(); me.userData.range=(r,cam,o)=>rangeOf(cam,r.getSize(SZ).y,o);
  let cnt=0; GL.__mxPeopleDbg={aP:attrs.aP.array,aD:attrs.aD.array,aV:attrs.aV.array,mesh:me};   /*DBG*/
  me.onBeforeRender=(r,sc,cam)=>{
    for(const k of SYNC) if(oU[k]&&U[k]!==oU[k]) U[k]=oU[k]; U.uMs.value=oU.uMs.value;
    const on=!!(tex.userData&&tex.userData.ok); if(!on){ g.instanceCount=0; return; }
    me.userData.range(r,cam,RG); parent.material.uniforms.uNear.value=RG.y-0.5; parent.material.uniforms.uFd.value.set(RG.y,RG.z);
    const cp=cam.position, e=cam.matrixWorld.elements, fx=-e[8], fz=-e[10], R2=(RG.z+0.5)*(RG.z+0.5); let c=0;
    for(let i=0;i<n&&c<cap;i++){ if(!sV[i]) continue; const o=i*4, dx=sP[o]-cp.x, dz=sP[o+2]-cp.z, d2=dx*dx+dz*dz; if(d2>R2||d2<9||dx*fx+dz*fz<-3) continue;   /* (behind the lens: not drawn) */
      ga[c*4]=sP[o]; ga[c*4+1]=sP[o+1]; ga[c*4+2]=sP[o+2]; ga[c*4+3]=sP[o+3]; gd[c*4]=sD[o]; gd[c*4+1]=sD[o+1]; gd[c*4+2]=sD[o+2]; gd[c*4+3]=sD[o+3]; c++; }
    g.instanceCount=c; if(c){ ia.clearUpdateRanges(); ia.addUpdateRange(0,c*4); ia.needsUpdate=true; id.clearUpdateRanges(); id.addUpdateRange(0,c*4); id.needsUpdate=true; } cnt=c; };
  me.userData.count=()=>cnt; return me; }
