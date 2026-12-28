/* MOTOCROSS WAR 3D - THE SHADOWS UNDER THE BIKES (number 30 C). For the tiers without a real shadow map (the Fire TV, a phone that has stepped down): the shadow is what tells the eye how high a man is and that he is there at all.
   THE IDEA. A bike and its rider are 17 simple bodies (two wheels, frame, engine, seat, fork; trunk, head, arms, legs) between 16 points. The points are where the bones and the bike REALLY are this picture (the bone rows, R.pb: also in
   an instant replay, in a whip, in a fall), slid along each lamp's direction onto a level plane; the pixel shader asks how far it is from the nearest body. So the shape is right for every lamp, lean and pose, there is no picture of a
   shadow to store and nothing pops. The further the light has to go to the ground, the softer the edge (a bank of floodlights is ten metres wide, the sun is a point) and the fainter a thin arm: that is what says "three metres up".
   THE GROUND. The quad is a small net of points and each one finds the ground itself: the vertex shader walks down the light's direction onto a height map of this course (made once a race from the very triangles that are drawn), so a
   shadow bends over a lip, slides down a landing and climbs a berm. Under a bridge the map holds the bridge: there the plane of the rider's own ground is used.
   Drawn after the ground and before the bikes, as a multiplication: never over a wheel, no sorting, one draw call, 32 triangles a shadow, nothing allocated per picture.
   createShade(n) -> {mesh, world(world, C, wear), lamps(list), update(R, cam, H), dispose()}; r3d-look.js owns it.   lamps: [{x, y, z (toward the lamp), s: how dark, w: how wide the lamp is as seen from the floor (0.01 the sun, 0.1 a bank), far: also for the small ones}]; {down: true} = what the sky does: a soft dark patch straight below;
   {down: true, patch: true} = what a ring of floodlights does: one soft patch the shape of the bike's footprint, not its silhouette (a stadium) */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;
import {clamp} from "./r3d-util.js";
import {REST,NB} from "./r3d-rider-model.js";
import {BIKE} from "./r3d-bike-model.js";

const NP=16, NV=8, SEG=4, BIG=12;   /* points a body, vec4s they take, the net's cells a side, how many bikes throw a full set */
/* the bike's own points (x forward, y up, z right, m): the hubs, the end of the seat, the head of the fork, the engine */
const WR=BIKE.WR||0.35, BP=[[BIKE.RA?BIKE.RA.x:-0.72,BIKE.RA?BIKE.RA.y:WR,0],[BIKE.FA?BIKE.FA.x:0.76,BIKE.FA?BIKE.FA.y:WR,0],[-0.78,0.93,0],[0.40,0.95,0],[-0.02,0.50,0]];
/* the rider's: which bone, and where on it from its joint: hips, neck, head, knee, ankle, knee, ankle, elbow, hand, elbow, hand */
const RP=[[0,0,0.02,0],[2,0,0.22,0],[4,0.02,0.14,0],[12,0,0,0],[13,0,0,0],[15,0,0,0],[16,0,0,0],[6,0,0,0],[7,0,-0.02,0],[9,0,0,0],[10,0,-0.02,0]];

const VS=`attribute vec4 aP0; attribute vec4 aP1; attribute vec4 aP2; attribute vec4 aP3; attribute vec4 aP4; attribute vec4 aP5; attribute vec4 aP6; attribute vec4 aP7;
attribute vec4 aW; attribute vec4 aO; attribute vec4 aL; attribute vec4 aG;
uniform sampler2D uH; uniform vec4 uHr;
flat varying vec4 v0; flat varying vec4 v1; flat varying vec4 v2; flat varying vec4 v3; flat varying vec4 v4; flat varying vec4 v5; flat varying vec4 v6; flat varying vec4 v7; flat varying vec4 vW; varying vec2 vQ; flat varying float vS; flat varying float vM; varying float vK;
/* aW: the wheels' ellipse (3 numbers) and the softness; aO: the middle of the plane (x, height, z) and the quad's half size; aL: how far the shadow slides per metre down (x, z), how dark, -; aG: the quad's middle on the plane (x, z), the ground's height the riders' model says, how much higher than that the map may be */
float groundAt(vec2 p){ vec2 u=(p-uHr.xy)*uHr.zw; if(u.x<0.0||u.y<0.0||u.x>1.0||u.y>1.0) return aG.z; float h=textureLod(uH,u,0.0).r; return h>aG.z+aG.w?aG.z:h; }
void main(){ v0=aP0; v1=aP1; v2=aP2; v3=aP3; v4=aP4; v5=aP5; v6=aP6; v7=aP7; vW=aW; vS=aL.z; vM=aL.w;
  vec2 q=aO.xz+aG.xy+position.xz*aO.w, p=q+aL.xy*(aO.y-aG.z); float h=aG.z;
  for(int i=0;i<4;i++){ h=groundAt(p); p=q+aL.xy*(aO.y-h); }
  /* (sky team) THE SLOPE UNDER IT: a shadow takes away the lamp's part of the light there and no more. Ground that turns away from the lamp has none of it to lose (no second shadow on a shaded face: the black
     holes of an evening); ground that turns toward it loses more. The ground's normal from the same height map, the lamp's share there from its share on level ground (its darkness s) */
  vK=1.0; if(dot(aL.xy,aL.xy)>1e-6){ float e=0.45; vec3 N=normalize(vec3(groundAt(p-vec2(e,0.0))-groundAt(p+vec2(e,0.0)),2.0*e,groundAt(p-vec2(0.0,e))-groundAt(p+vec2(0.0,e))));
    vec3 Ld=normalize(vec3(-aL.x,1.0,-aL.y)); float r=max(0.0,dot(N,Ld))/Ld.y, s=clamp(aL.z,0.0,0.95); vK=r/(s*r+1.0-s); }
  vQ=q-aO.xz; vec4 mv=viewMatrix*vec4(p.x,h+0.03,p.y,1.0); float d=length(mv.xyz); mv.xyz*=1.0-min(0.55/d,0.25);   /* (0.55 m nearer to the lens along the line of sight: the same place in the picture, in front of the dirt between two points of the net) */
  gl_Position=projectionMatrix*mv; }`;
const FS=`uniform vec3 uTint;
flat varying vec4 v0; flat varying vec4 v1; flat varying vec4 v2; flat varying vec4 v3; flat varying vec4 v4; flat varying vec4 v5; flat varying vec4 v6; flat varying vec4 v7; flat varying vec4 vW; varying vec2 vQ; flat varying float vS; flat varying float vM; varying float vK;
float cap(vec2 a,vec2 b,float r){ vec2 e=b-a, w=vQ-a; w-=e*clamp(dot(w,e)/(dot(e,e)+1e-4),0.0,1.0); return length(w)-r; }
float disc(vec2 c){ vec2 p=vQ-c; float q=sqrt(vW.x*p.x*p.x+2.0*vW.y*p.x*p.y+vW.z*p.y*p.y)+1e-3; return length(p)*(1.0-1.0/q); }
void main(){
  if(vM>0.5){ /* THE SOFT PATCH (a stadium, sky team): forty banks of light from all round leave one soft dark patch under a bike, a little wider than it: hub to hub, 0.40 m either side, 60 % dark in the middle, fading out over a quarter of a metre */
    float d=cap(v0.xy,v0.zw,0.40), a=smoothstep(0.25+vW.w,-0.34,d)*vS;
    /* (review 2: "the bikes seem to hover": under the tyres and the engine, where no lamp reaches, a narrow darker core, hub to hub, 0.10 m either side, soft over 0.15 m) */
    float c=smoothstep(0.15+0.5*vW.w,-0.06,cap(v0.xy,v0.zw,0.10))*min(0.62,vS*1.05); a=1.0-(1.0-a)*(1.0-c);
    if(a<0.004) discard; gl_FragColor=vec4(min(vec3(0.95),a*1.2*uTint),1.0); return; }
  float d=min(disc(v0.xy),disc(v0.zw));   /* the wheels */
  d=min(d,min(cap(v1.xy,v1.zw,0.12),cap(v2.xy,v1.zw,0.19))); d=min(d,cap(v2.xy,v1.xy,0.13));   /* seat and tank, engine, side panels */
  d=min(d,min(cap(v0.zw,v1.zw,0.07),cap(v0.xy,v2.xy,0.07)));   /* fork, swingarm */
  d=min(d,min(cap(v2.zw,v3.xy,0.19),length(vQ-v3.zw)-0.155)); d=min(d,cap(v3.xy,v3.zw,0.115));   /* trunk, helmet, and the neck between them (a low sun pulled the helmet's disc half a metre away from the shoulders) */
  d=min(d,min(cap(v2.zw,v4.xy,0.095),cap(v4.xy,v4.zw,0.08))); d=min(d,min(cap(v2.zw,v5.xy,0.095),cap(v5.xy,v5.zw,0.08)));   /* legs */
  if(vW.w<0.45){ d=min(d,min(cap(v3.xy,v6.xy,0.07),cap(v6.xy,v6.zw,0.06))); d=min(d,min(cap(v3.xy,v7.xy,0.07),cap(v7.xy,v7.zw,0.06))); }   /* arms: only where one could see them */
  float px=length(fwidth(vQ))*0.6, w=vW.w+px, a=clamp(0.5-d/(2.0*w),0.0,1.0); a*=a*(3.0-2.0*a)*min(0.92,vS*vK); if(a<0.004) discard;
  gl_FragColor=vec4(min(vec3(0.95),a*1.2*uTint),1.0); }`;
/* (sky team) HOW IT LIES ON THE GROUND: the ground under it times (1 - m) plus m times the sky's own light (FLOOR, the material's blend colour): on lit dirt as dark as before (m is a fifth stronger
   for that), but a crumb that is dark already never sinks into black: the light of the sky still falls into every shadow (no pixel of a shadow under 0.045) */
const FLOOR=0.05;

/* THE FOOT OF A BLOCK: a foam block or a bale that stands on the dirt darkens it round its foot and throws one short shadow down the slope. A small net (3 by 2) a block; every point of it finds the ground on the same height map as the
   bikes' shadows, so it lies on the side of a jump instead of hanging in the air; where the ground falls away more than a metre it fades out. Only the blocks that are big enough in the picture (at most BN, nearest first by a sliding
   limit); a block that tumbles or lies on its side has none. o: {mesh (the blocks), size [long, high, wide], U {uH, uHr} (the height map)} */
const BN=80;
export function blockShade(o){
  const g=new THREE.InstancedBufferGeometry(), P=[], I=[], data=new Float32Array(BN*16), ib=new THREE.InstancedInterleavedBuffer(data,16,1); ib.setUsage(THREE.DynamicDrawUsage);
  for(let j=0;j<3;j++) for(let i=0;i<4;i++) P.push(i/3,0,j/2); for(let j=0;j<2;j++) for(let i=0;i<3;i++){ const a=j*4+i; I.push(a,a+4,a+1,a+1,a+4,a+5); }
  g.setAttribute("position",new THREE.Float32BufferAttribute(P,3)); g.setIndex(I); ["iX","iY","iZ","iF"].forEach((s,k)=>g.setAttribute(s,new THREE.InterleavedBufferAttribute(ib,4,k*4))); g.instanceCount=0;
  const U={uH:o.U.uH,uHr:o.U.uHr,uS:{value:new THREE.Vector3(o.size[0]/2,o.size[1],o.size[2]/2)},uL:{value:new THREE.Vector2(0,0)},uA:{value:new THREE.Vector2(0.5,0.4)}};
  const m=new THREE.ShaderMaterial({uniforms:U,side:THREE.DoubleSide,depthWrite:false,transparent:false,toneMapped:false,fog:false,blending:THREE.CustomBlending,blendSrc:THREE.ZeroFactor,blendDst:THREE.SrcColorFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor,
    vertexShader:`attribute vec4 iX; attribute vec4 iY; attribute vec4 iZ; attribute vec4 iF; uniform sampler2D uH; uniform vec4 uHr; uniform vec3 uS; uniform vec2 uL; varying vec2 vP; flat varying vec2 vL; varying float vK;
void main(){ mat3 R=mat3(iX.xyz,iY.xyz,iZ.xyz); vec3 l=vec3(uL.x,-1.0,uL.y)*R; vL=l.xz/max(0.4,-l.y)*uS.y;   /* (the lamp in the block's own frame: where its upper edge lands) */
  vP=mix(min(vL,0.0)-uS.xz-0.42,max(vL,0.0)+uS.xz+0.42,position.xz); vec3 w=vec3(iX.w,iY.w,iZ.w)+R*vec3(vP.x,-uS.y*0.5,vP.y);
  vec2 u=(w.xz-uHr.xy)*uHr.zw; float h=w.y; if(u.x>0.0&&u.y>0.0&&u.x<1.0&&u.y<1.0){ h=textureLod(uH,u,0.0).r; if(h>w.y+0.8) h=w.y; } vK=iF.x*(1.0-smoothstep(0.7,1.4,w.y-h)); h=max(h,w.y-1.5);
  vec4 mv=viewMatrix*vec4(w.x,h+0.03,w.z,1.0); float d=length(mv.xyz); mv.xyz*=1.0-min(0.40/d,0.2); gl_Position=projectionMatrix*mv; }`,
    fragmentShader:`uniform vec3 uS; uniform vec2 uA; varying vec2 vP; flat varying vec2 vL; varying float vK;
float bx(vec2 p){ vec2 q=abs(p)-uS.xz+0.05; return length(max(q,0.0))+min(max(q.x,q.y),0.0)-0.05; }
void main(){ float a=1.0-smoothstep(-0.02,0.34,bx(vP)); a*=a*uA.x; float t=clamp(dot(vP,vL)/(dot(vL,vL)+1e-4),0.0,1.0), b=(1.0-smoothstep(-0.05,0.06+0.12*t,bx(vP-vL*t)))*uA.y*(1.0-0.35*t); gl_FragColor=vec4(vec3((1.0-a*vK)*(1.0-b*vK)),1.0); }`});
  const me=new THREE.Mesh(g,m); me.frustumCulled=false; me.matrixAutoUpdate=false; me.renderOrder=0.5; me.name="mx-shade-blocks"; let lim=5;
  me.userData.lamp=(M,ao)=>{ U.uL.value.set(-M.x/M.y,-M.z/M.y); U.uA.value.set(ao,M.s*0.95); };
  me.userData.pick=(cp,fx,fy,fz,k,wide)=>{ const A=o.mesh.instanceMatrix.array, n=Math.min(o.mesh.count,A.length/16); let c=0, all=0;   /* k: how many points of the picture a metre is at a metre; wide: the tangent of the corner's angle */
    for(let i=0;i<n;i++){ const q=i*16; if(A[q+5]<0.75) continue; const x=A[q+12]-cp.x, y=A[q+13]-cp.y, z=A[q+14]-cp.z, dz=x*fx+y*fy+z*fz; if(dz<-1) continue; const px=o.size[1]*k/Math.max(1,dz); if(px<lim) continue; const off=x*x+y*y+z*z-dz*dz, w=dz*wide+3; if(w<0||off>w*w) continue; all++; if(c>=BN) continue;
      const d=c*16; data[d]=A[q]; data[d+1]=A[q+1]; data[d+2]=A[q+2]; data[d+3]=A[q+12]; data[d+4]=A[q+4]; data[d+5]=A[q+5]; data[d+6]=A[q+6]; data[d+7]=A[q+13]; data[d+8]=A[q+8]; data[d+9]=A[q+9]; data[d+10]=A[q+10]; data[d+11]=A[q+14]; data[d+12]=Math.min(1,(px-lim)/(lim*0.8))*Math.min(1,(A[q+5]-0.75)*7); c++; }
    if(all>BN) lim*=1.12; else if(all<BN*0.7&&lim>5) lim=Math.max(5,lim*0.94); g.instanceCount=c; me.visible=c>0; if(c){ ib.clearUpdateRanges(); ib.addUpdateRange(0,c*16); ib.needsUpdate=true; } };
  return me; }

export function createShade(cap){
  const N=Math.max(8,cap|0), g=new THREE.InstancedBufferGeometry(), P=[], I=[];
  for(let j=0;j<=SEG;j++) for(let i=0;i<=SEG;i++) P.push(i/SEG*2-1,0,j/SEG*2-1);
  for(let j=0;j<SEG;j++) for(let i=0;i<SEG;i++){ const a=j*(SEG+1)+i, b=a+1, c=a+SEG+1, d=c+1; I.push(a,c,b,b,c,d); }
  g.setAttribute("position",new THREE.Float32BufferAttribute(P,3)); g.setIndex(I);
  /* one interleaved buffer: 12 vec4 a shadow */
  const ST=(NV+4)*4, data=new Float32Array(N*ST), ib=new THREE.InstancedInterleavedBuffer(data,ST,1); ib.setUsage(THREE.DynamicDrawUsage);
  for(let k=0;k<NV;k++) g.setAttribute("aP"+k,new THREE.InterleavedBufferAttribute(ib,4,k*4)); ["aW","aO","aL","aG"].forEach((s,k)=>g.setAttribute(s,new THREE.InterleavedBufferAttribute(ib,4,(NV+k)*4)));
  g.instanceCount=0; g.boundingSphere=new THREE.Sphere(new THREE.Vector3(),1e6);
  const flat=new THREE.DataTexture(new Uint16Array([0]),1,1,THREE.RedFormat,THREE.HalfFloatType); flat.needsUpdate=true;
  const U={uH:{value:flat},uHr:{value:new THREE.Vector4(1e6,1e6,1,1)},uTint:{value:new THREE.Vector3(1,1,1)}};
  const mat=new THREE.ShaderMaterial({uniforms:U,vertexShader:VS,fragmentShader:FS,side:THREE.DoubleSide,depthWrite:false,transparent:false,toneMapped:false,fog:false,
    blending:THREE.CustomBlending,blendEquation:THREE.AddEquation,blendSrc:THREE.ConstantColorFactor,blendDst:THREE.OneMinusSrcColorFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor});
  mat.blendColor=new THREE.Color(FLOOR*0.92,FLOOR*0.97,FLOOR*1.12); mat.blendAlpha=1;   /* (the floor of a shadow: a little bluer, it is the sky's light) */
  let flWas=FLOOR; const setFloor=f=>{ if(f!==flWas){ flWas=f; mat.blendColor.setRGB(f*0.92,f*0.97,f*1.12,THREE.LinearSRGBColorSpace); } };   /* (in the post chain's own picture the light has not been through the film yet: there 0.009 becomes 0.045 on the screen) */   /* (not "transparent": it belongs between the ground and the bikes, in the list of the solid things) */
  const mesh=new THREE.Mesh(g,mat); mesh.name="mx-shade"; mesh.frustumCulled=false; mesh.matrixAutoUpdate=false; mesh.renderOrder=0.5;
  let hMap=null, hw=0, hh=0, hx=0, hz=0, hs=1, tex=null, wd=null, L=[{down:true,s:0.5}], nOut=0;
  const S={mesh:mesh,stats:{n:0,ms:0},get height(){ return heightAt; }};
  S.lamps=(list,tint)=>{ L=list; if(BS) lampB(); if(tint) U.uTint.value.set(tint[0],tint[1],tint[2]); };
  S.floor=hdr=>setFloor(hdr?FLOOR*0.18/Math.max(0.5,hdr):FLOOR);   /* hdr: the exposure of a picture that goes through the post chain's film, or 0 for the plain picture */

  /* the blocks and the marshals of this world */
  let BS=null, CW=null; const lampB=()=>{ const M=L.filter(q=>!q.down)[0], d=L.filter(q=>q.down)[0]; if(M) BS.userData.lamp(M,d?Math.min(0.62,d.s+0.04):0.45); };
  S.things=world=>{ if(CW===world) return null; CW=world; const was=BS; BS=null; if(was){ if(was.parent) was.parent.remove(was); was.geometry.dispose(); was.material.dispose(); } const p=world.props; if(p&&p.n&&p.mesh&&p.size){ BS=blockShade({mesh:p.mesh,size:p.size,U:U}); lampB(); p.mesh.renderOrder=0.55;   /* (after the shadows: they never lie on a block) */ } return BS; };
  S.show=on=>{ if(!on){ if(BS) BS.visible=false; mesh.visible=false; } };
  /* the course's height map, from the triangles that are drawn (the lanes and the start, outdoors the land), the highest one of each place */
  S.world=function(world,C,wear){
    if(wd===world) return; const t0=typeof performance!=="undefined"?performance.now():0; wd=world;
    let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9; for(let i=0;i<C.N;i+=4){ const w=C.hw[i]+9; x0=Math.min(x0,C.x[i]-w); x1=Math.max(x1,C.x[i]+w); z0=Math.min(z0,C.z[i]-w); z1=Math.max(z1,C.z[i]+w); } if(C.S&&C.S.n) for(let i=0;i<C.S.n;i+=4){ x0=Math.min(x0,C.S.x[i]-9); x1=Math.max(x1,C.S.x[i]+9); z0=Math.min(z0,C.S.z[i]-9); z1=Math.max(z1,C.S.z[i]+9); }
    hs=Math.max(0.3,Math.sqrt((x1-x0)*(z1-z0)/420000)); hw=Math.ceil((x1-x0)/hs)+1; hh=Math.ceil((z1-z0)/hs)+1; hx=x0; hz=z0; const stad=C.kind==="stadium", base=stad?-0.16:-999, A=hMap&&hMap.length===hw*hh?hMap:new Float32Array(hw*hh); A.fill(base); hMap=A;
    const seen=new Set(), tri=(ax,ay,az,bx,by,bz,cx,cy,cz)=>{ const u0=Math.min(ax,bx,cx), u1=Math.max(ax,bx,cx), w0=Math.min(az,bz,cz), w1=Math.max(az,bz,cz); if(u1<0||w1<0||u0>hw-1||w0>hh-1) return; const D=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz); if(Math.abs(D)<1e-9) return; const iD=1/D;
      const i0=Math.max(0,Math.ceil(u0)), i1=Math.min(hw-1,Math.floor(u1)), j0=Math.max(0,Math.ceil(w0)), j1=Math.min(hh-1,Math.floor(w1));
      for(let j=j0;j<=j1;j++) for(let i=i0;i<=i1;i++){ const a=((bz-cz)*(i-cx)+(cx-bx)*(j-cz))*iD, b=((cz-az)*(i-cx)+(ax-cx)*(j-cz))*iD, c=1-a-b; if(a<-0.001||b<-0.001||c<-0.001) continue; const y=a*ay+b*by+c*cy, k=j*hw+i; if(y>A[k]) A[k]=y; } };
    const put=o=>{ const ge=o.geometry, id=ge.index, p=ge.attributes.position, rt=ge.attributes.aRut, dr=ge.drawRange; if(!id||!p||seen.has(id)) return; seen.add(id); o.updateWorldMatrix(true,false); const e=o.matrixWorld.elements, n=p.count, X=new Float32Array(n), Y=new Float32Array(n), Z=new Float32Array(n), ia=id.array;
      for(let v=0;v<n;v++){ const x=p.getX(v), y=p.getY(v)+(rt?rt.getX(v)*0.5*wear:0), z=p.getZ(v); X[v]=(e[0]*x+e[4]*y+e[8]*z+e[12]-hx)/hs; Y[v]=e[1]*x+e[5]*y+e[9]*z+e[13]; Z[v]=(e[2]*x+e[6]*y+e[10]*z+e[14]-hz)/hs; }
      for(let t=0,m=ia.length;t+2<m;t+=3){ const a=ia[t], b=ia[t+1], c=ia[t+2]; if(a===b||b===c||a===c) continue; tri(X[a],Y[a],Z[a],X[b],Y[b],Z[b],X[c],Y[c],Z[c]); } };
    const idx=new Set(); world.root.traverse(o=>{ if(!o.isMesh||o.isInstancedMesh||!o.geometry||!o.geometry.index) return; if(o.name==="land"||o.material===world.matTrack||world.dirt&&world.dirt.startMat&&o.material===world.dirt.startMat){   /* (the start straight has a material of its own: without it the shadows at the gate were laid 10 - 18 cm too low, beside the wheels: every bike hovered) */
      if(o.parent&&o.parent.isLOD&&o.parent.levels.length&&o.parent.levels[0].object!==o) return; const ix=o.geometry.index; if(idx.has(ix)) return; idx.add(ix); put(o); } });
    /* a place nothing covers takes its neighbour's height */
    if(!stad){ for(let q=0;q<2;q++) for(let j=0;j<hh;j++){ let l=-999; for(let i=0;i<hw;i++){ const k=j*hw+(q?hw-1-i:i); if(A[k]>-900) l=A[k]; else if(l>-900) A[k]=l; } } for(let k=0;k<A.length;k++) if(A[k]<-900) A[k]=0; }
    const H=new Uint16Array(A.length), hf=THREE.DataUtils.toHalfFloat; for(let k=0;k<A.length;k++) H[k]=hf(A[k]);
    if(tex) tex.dispose(); tex=new THREE.DataTexture(H,hw,hh,THREE.RedFormat,THREE.HalfFloatType); tex.magFilter=tex.minFilter=THREE.LinearFilter; tex.wrapS=tex.wrapT=THREE.ClampToEdgeWrapping; tex.generateMipmaps=false; tex.unpackAlignment=2; tex.needsUpdate=true;
    U.uH.value=tex; U.uHr.value.set(hx-hs*0.5,hz-hs*0.5,1/(hw*hs),1/(hh*hs)); S.stats.ms=typeof performance!=="undefined"?+(performance.now()-t0).toFixed(1):0; S.stats.map=[hw,hh,+hs.toFixed(2)]; };
  function heightAt(x,z){ if(!hMap) return NaN; const u=(x-hx)/hs, v=(z-hz)/hs, i=Math.floor(u), j=Math.floor(v); if(i<0||j<0||i>=hw-1||j>=hh-1) return NaN; const a=u-i, b=v-j, k=j*hw+i; return (hMap[k]*(1-a)+hMap[k+1]*a)*(1-b)+(hMap[k+hw]*(1-a)+hMap[k+hw+1]*a)*b; }

  const X=new Float32Array(NP), Y=new Float32Array(NP), Z=new Float32Array(NP), OFF=[0,2,4,6,8], who=[], big=new Float32Array(256);
  /* one body under every lamp. from..to = the points that count for its size (a fallen bike and its rider are two bodies: the others lie on a hub) */
  function put(bx,by,bz,e,gy,full){
    const H=Math.max(0,by-gy);
    for(let l=0;l<L.length&&nOut<N;l++){ const M=L[l]; if(!full&&!M.down&&!M.far) continue; const dn=!!M.down, sx=dn?0:-M.x/M.y, sz=dn?0:-M.z/M.y, o=nOut*ST;
      let a0=1e9,a1=-1e9,b0=1e9,b1=-1e9; for(let k=0;k<NP;k++){ const h=Y[k]-by, u=X[k]-bx+sx*h, v=Z[k]-bz+sz*h; data[o+k*2]=u; data[o+k*2+1]=v; if(u<a0) a0=u; if(u>a1) a1=u; if(v<b0) b0=v; if(v>b1) b1=v; }
      const run=dn?0:Math.sqrt(1+sx*sx+sz*sz)*(H+0.65), soft=dn?0.13+0.09*Math.min(H,5)*1.0:Math.min(0.8,0.022+M.w*run), dark=dn?M.s*(1-0.5*Math.min(1,H/3)):M.s*(1-0.25*Math.min(1,H*M.w/0.4));
      /* the wheels: two discs in the bike's plane, their shadow an ellipse (its inverse form) */
      const ax=(e[0]+sx*e[1])*WR, az=(e[2]+sz*e[1])*WR, cx=(e[4]+sx*e[5])*WR, cz=(e[6]+sz*e[5])*WR, t2=0.0045, p=ax*ax+cx*cx+t2, q=ax*az+cx*cz, r=az*az+cz*cz+t2, D=1/Math.max(1e-6,p*r-q*q), w=o+NV*4;
      data[w]=r*D; data[w+1]=-q*D; data[w+2]=p*D; data[w+3]=soft; const half=Math.max(a1-a0,b1-b0)*0.5+0.36+soft+(M.patch?0.32:0);
      data[w+4]=bx; data[w+5]=by; data[w+6]=bz; data[w+7]=half; data[w+8]=sx; data[w+9]=sz; data[w+10]=dark; data[w+11]=M.patch?1:0; data[w+12]=(a0+a1)*0.5; data[w+13]=(b0+b1)*0.5; data[w+14]=gy; data[w+15]=over?0.25:2.3; nOut++; } }
  const BE=new Float32Array(16); let over=false;   /* (something lies over him: a bridge, or dirt of another lane) */
  /* somebody on his feet: the same bodies, standing; the wheels lie on his hips */
  const MAN=[0,0.95,0, 0,1.44,0, 0,1.66,0, 0.02,0.5,-0.1, 0,0.06,-0.11, 0.02,0.5,0.1, 0,0.06,0.11, 0,1.18,-0.27, 0.12,0.95,-0.27, 0,1.18,0.27, 0.12,0.95,0.27];
  function people(crew,cp,fx,fy,fz){ const a=crew&&crew.mesh&&crew.mesh.geometry.attributes.iP; if(!a||crew.mesh.visible===false) return; const A=a.array, n=Math.min(a.count,crew.mesh.geometry.instanceCount|0); BE.fill(0);
    for(let i=0;i<n&&nOut<N;i++){ const x=A[i*4], y=A[i*4+1], z=A[i*4+2], dx=x-cp.x, dy=y-cp.y, dz=z-cp.z; if(y<-50||dx*dx+dy*dy+dz*dz>1600||dx*fx+dy*fy+dz*fz<-2) continue; const c=Math.cos(A[i*4+3]), s=Math.sin(A[i*4+3]);
      for(let k=0;k<11;k++){ const u=MAN[k*3], v=MAN[k*3+2]; X[5+k]=x+c*u-s*v; Y[5+k]=y+MAN[k*3+1]; Z[5+k]=z+s*u+c*v; } for(let k=0;k<5;k++){ X[k]=X[5]; Y[k]=Y[5]; Z[k]=Z[5]; } put(x,y,z,BE,ground(x,y,z,y),dx*dx+dz*dz<260); } }
  /* the interview's stage (S.guests, null when it is off): its crew (a mesh with iP), and people who give their own joints: {on, P: 11 points in the world, the order of MAN}: a hub at each foot, so the soft patch lies from boot to boot */
  S.guests=null;
  function guest(G,cp,fx,fy,fz){ if(G.mesh){ people(G,cp,fx,fy,fz); return; } const P=G.P; if(!G.on||!P||nOut>=N) return; for(let k=0;k<11;k++){ X[5+k]=P[k*3]; Y[5+k]=P[k*3+1]; Z[5+k]=P[k*3+2]; } for(let k=2;k<5;k++){ X[k]=X[5]; Y[k]=Y[5]; Z[k]=Z[5]; }
    X[0]=X[9]; Y[0]=Y[9]; Z[0]=Z[9]; X[1]=X[11]; Y[1]=Y[11]; Z[1]=Z[11]; const y=Math.min(Y[9],Y[11])-0.08; BE.fill(0); put(X[5],y,Z[5],BE,ground(X[5],y,Z[5],y),true); }
  /* once a drawn picture, the lens final */
  S.update=function(R,cam,H,crew){
    nOut=0; const n=R.n, th=Math.tan(cam.fov*Math.PI/360), cp=cam.position, ce=cam.matrixWorld.elements, fx=-ce[8], fy=-ce[9], fz=-ce[10], sm=R.M.shadow.instanceMatrix.array; who.length=0;
    for(let i=0;i<n;i++){ big[i]=0; if(!R.vis[i]) continue; const x=R.pos[i*3]-cp.x, y=R.pos[i*3+1]-cp.y, z=R.pos[i*3+2]-cp.z, dz=x*fx+y*fy+z*fz, d=Math.sqrt(x*x+y*y+z*z); if(dz<-6||d>8&&Math.sqrt(Math.max(0,d*d-dz*dz))>dz*th*Math.hypot(1,cam.aspect)+9) continue; big[i]=0.9*(H||720)/(th*Math.max(2,dz)); if(big[i]<11) continue; let k=who.length; who.push(i); while(k>0&&big[who[k-1]]<big[i]){ who[k]=who[k-1]; k--; } who[k]=i; }
    for(let w=0;w<who.length&&nOut<N;w++){ const i=who[w], pb=R.pb, o=i*24, bo=i*NB*12, bn=R.bones; for(let k=0;k<16;k++) BE[k]=pb[o+k]; const e=BE, bx=e[12], by=e[13], bz=e[14];
      for(let k=0;k<5;k++){ const q=BP[k]; X[k]=e[0]*q[0]+e[4]*q[1]+e[8]*q[2]+bx; Y[k]=e[1]*q[0]+e[5]*q[1]+e[9]*q[2]+by; Z[k]=e[2]*q[0]+e[6]*q[1]+e[10]*q[2]+bz; }
      for(let k=0;k<11;k++){ const q=RP[k], m=bo+q[0]*12, r=REST[q[0]], a=r[0]+q[1], b=r[1]+q[2], c=r[2]+q[3]; X[5+k]=bn[m]*a+bn[m+1]*b+bn[m+2]*c+bn[m+3]; Y[5+k]=bn[m+4]*a+bn[m+5]*b+bn[m+6]*c+bn[m+7]; Z[5+k]=bn[m+8]*a+bn[m+9]*b+bn[m+10]*c+bn[m+11]; }
      const mb=sm[i*32+13], gB=ground(bx,by,bz,mb), full=w<BIG&&big[i]>32, px=X[5]-bx, py=Y[5]-by, pz=Z[5]-bz, apart=px*px+pz*pz>1.7*1.7||py>2.4||py<-1.2;
      if(!apart||!(Math.abs(px)<60)){ if(!(Math.abs(px)<60)) for(let k=5;k<NP;k++){ X[k]=X[3]; Y[k]=Y[3]; Z[k]=Z[3]; } put(bx,by,bz,e,gB,full); continue; }
      /* apart: the bike with the rider's points on its engine, then the rider with the bike's on his hips */
      for(let k=5;k<NP;k++){ TX[k]=X[k]; TY[k]=Y[k]; TZ[k]=Z[k]; X[k]=X[4]; Y[k]=Y[4]; Z[k]=Z[4]; } put(bx,by,bz,e,gB,full);
      for(let k=5;k<NP;k++){ X[k]=TX[k]; Y[k]=TY[k]; Z[k]=TZ[k]; } for(let k=0;k<5;k++){ X[k]=X[5]; Y[k]=Y[5]; Z[k]=Z[5]; } let lo=1e9; for(let k=5;k<NP;k++) if(Y[k]<lo) lo=Y[k]; lo-=0.08; const gR=ground(X[5],lo,Z[5],gB); e[0]=e[2]=e[1]=e[4]=e[5]=e[6]=0; put(X[5],Math.max(lo,gR),Z[5],e,gR,full); }
    people(crew,cp,fx,fy,fz); if(S.guests) for(let q=0;q<S.guests.length;q++) guest(S.guests[q],cp,fx,fy,fz); if(BS) BS.userData.pick(cp,fx,fy,fz,(H||720)/(2*th),th*Math.hypot(1,cam.aspect));
    g.instanceCount=nOut; mesh.visible=nOut>0; if(nOut){ ib.clearUpdateRanges(); ib.addUpdateRange(0,nOut*ST); ib.needsUpdate=true; } S.stats.n=nOut; };
  const TX=new Float32Array(NP), TY=new Float32Array(NP), TZ=new Float32Array(NP);
  /* the ground under (x, z) for somebody at height y: the map, but never a bridge over his head (then what the model said) */
  function ground(x,y,z,m){ const h=heightAt(x,z); over=h===h&&h>=y+0.9; return h===h&&!over?h:(m>-900&&m<y+0.5?m-0.05:y); }
  S.dispose=()=>{ if(BS){ BS.geometry.dispose(); BS.material.dispose(); } g.dispose(); mat.dispose(); if(tex) tex.dispose(); flat.dispose(); };
  return S;
}
