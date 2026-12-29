/* MOTOCROSS WAR 3D — THE STADIUM BOWL (owner: stadium): the enormous lit stadium of the cover. A deep three-tier bowl lofted round the floor
   (lower seats, a cross aisle, upper lower-seats, the concourse and its LED ribbon, the suites' windows, the cantilever, the upper deck, the rim
   with its ribbon and a roof edge of lights), a crowd of tens of thousands (r3d-crowd.js: our own studio people, one card a seat on the lower tier, rows of
   them on the slopes above; they follow the leader and get up), the ad boards round the floor, light towers with banks of floodlights and
   their glow and flares, big video boards (lap, leader, race clock), haze cones from the banks. ES module on three.js r160 (vendored at
   ui/vendor). Original art only: every texture but the people is drawn in code (r3d-stadium-art.js).
   stadium(C, look, q, root, ctx) -> {cx, cz, frame(dt, tw, cam, T, lap, len, leaderNum, RST, leader, done), board}. q = quality options (q.lo = Reduce effects / the Stick;
   optional tier fields, all with defaults from q.lo: q.segs, q.fancy, q.towers, q.haze). The bowl's footprint is a superellipse (e = 6) round the floor:
   r3d-cams.js keeps cameras inside a smaller one (e = 4), so every camera stays inside. */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
import {place} from "./r3d-olddays.js";   /* the old seasons: no video boards in the bowl before 1998 */
const THREE=THREE_NS;
import {lin,mixc,clamp,sstep,canvas,tex,rngf,merge,paint,xf,clear,softMap} from "./r3d-util.js";
import {SOIL,dirtMaps,floorMaterial} from "./r3d-track.js";
import {floorBake} from "./r3d-floor.js";
import {crowdState,crowdRows,seatCards,SEATS} from "./r3d-crowd.js";
import {boardsTex,boardsTall,ribbonTex,fasciaTex,suitesTex,suiteTex,glowBake,drawBoard,glowSheet,BRAND,PROPS,propsUV,propsTex} from "./r3d-stadium-art.js";
import {crispMap,crispNet,crispMark} from "./r3d-crisp.js";   /* (crystal clear surfaces: the wall's lettering sharp where it is magnified, the catch net without crawling dashes) */
import {WALL,SUITES,wallSeed} from "./r3d-stadium-bake.js";   /* package 11: the baked wall, suites and lamp sprites */
import {culture} from "./r3d-culture.js";   /* number 29: what makes a real stadium itself */
import {exitPlan,cutMouth,tunnelParts,darkMesh,MOUTH} from "./r3d-exitgate.js";   /* number 13: the tunnel the riders leave by */
import {kindOf,windowOf,floorGain} from "./r3d-stadium-kinds.js";   /* which building it is: its roof, its shape, its tiers, its seats (the stadiums' kinds) */
import {buildRoof} from "./r3d-stadium-roof.js";
import {glowGeo,glowUniforms,glowVS,glowFrame,backLast,groundLast} from "./r3d-cull.js";   /* the Fire TV budget: each glow sprite drawn only where its light shows */
import {profileOf,cutGeo,cutRows,seatTint} from "./r3d-stadium-shape.js";
import {viewParts,glassTex} from "./r3d-stadium-view.js";

const sgn=v=>v<0?-1:1;
/* Reduce effects or reduced motion (the page's own attributes, as game.js sets them): the world stays still */
function stillWorld(){ try{ const d=document.documentElement, B=(typeof window!=="undefined")&&window.BGUI; return d.getAttribute("data-effects")==="reduced"||d.getAttribute("data-motion")==="reduce"||!!(B&&B.reducedMotion&&B.reducedMotion()); }catch(e){ return false; } }   /* (the same test as r3d-quality.js motionMode) */
/* the footprint: a superellipse resampled to equal steps along its length, with the outward normal at every point */
function makeRing(cx,cz,rx,rz,e,segs){
  const M=4096, P=new Float64Array((M+1)*2), Lc=new Float64Array(M+1);
  for(let i=0;i<=M;i++){ const a=i/M*Math.PI*2, ca=Math.cos(a), sa=Math.sin(a); P[i*2]=sgn(ca)*Math.pow(Math.abs(ca),2/e)*rx; P[i*2+1]=sgn(sa)*Math.pow(Math.abs(sa),2/e)*rz;
    if(i) Lc[i]=Lc[i-1]+Math.hypot(P[i*2]-P[i*2-2],P[i*2+1]-P[i*2-1]); }
  const tot=Lc[M], pts=[]; let j=0;
  for(let k=0;k<segs;k++){ const t=k/segs*tot; while(j<M-1&&Lc[j+1]<t) j++; const f=(t-Lc[j])/((Lc[j+1]-Lc[j])||1);
    const px=P[j*2]+(P[j*2+2]-P[j*2])*f, pz=P[j*2+1]+(P[j*2+3]-P[j*2+1])*f;
    let nx=sgn(px)*Math.pow(Math.abs(px/rx),e-1)/rx, nz=sgn(pz)*Math.pow(Math.abs(pz/rz),e-1)/rz; const l=Math.hypot(nx,nz)||1;
    pts.push({x:cx+px,z:cz+pz,nx:nx/l,nz:nz/l,a:Math.atan2(sgn(pz)*Math.pow(Math.abs(pz/rz),e/2),sgn(px)*Math.pow(Math.abs(px/rx),e/2))}); }
  return {pts:pts,len:tot,n:segs};
}
/* the level curve at distance d outside the footprint: x, z, and the running length along it (the seats are 0.55 m wherever it is) */
function levelFn(ring){
  const cache={};
  return d=>{ const k=d.toFixed(3); if(cache[k]) return cache[k]; const n=ring.n, X=new Float32Array(n+1), Z=new Float32Array(n+1), U=new Float64Array(n+1);
    for(let i=0;i<=n;i++){ const p=ring.pts[i%n]; X[i]=p.x+p.nx*d; Z[i]=p.z+p.nz*d; if(i) U[i]=U[i-1]+Math.hypot(X[i]-X[i-1],Z[i]-Z[i-1]); }
    return cache[k]={X:X,Z:Z,U:U,len:U[n]}; };
}
/* a mesh builder: position, uv, vertex colour, aRing (x = where round the bowl 0..1, y = an aisle's width there, as a fraction of the bowl) */
function Mesher(){
  const P=[],UV=[],C=[],RG=[],I=[]; let n=0;
  const A={vert(x,y,z,u,v,r,g,b,rx,ry){ P.push(x,y,z); UV.push(u,v); C.push(r,g,b); RG.push(rx||0,ry||0); return n++; },
    quad(a,b,c,d){ I.push(a,b,c,b,d,c); },
    count(){ return n; }, tris(){ return I.length/3; },
    geo(){ const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(P,3)); g.setAttribute("uv",new THREE.Float32BufferAttribute(UV,2)); g.setAttribute("color",new THREE.Float32BufferAttribute(C,3));
      g.setAttribute("aRing",new THREE.Float32BufferAttribute(RG,2)); g.setIndex(I); return g; }};
  return A;
}
/* a lofted strip between two profile points pr = [d0, y0, d1, y1] (distance out from the footprint, height), cut into `sub` steps; fn(t, ringFrac, U, out) fills out {u, v, r, g, b, ar} */
function loft(M,LV,segs,pr,sub,fn){
  const L0=LV(pr[0]), L1=LV(pr[2]), out={u:0,v:0,r:1,g:1,b:1,ar:0}, rows=[];
  for(let s=0;s<=sub;s++){ const t=s/sub, row=[];
    for(let i=0;i<=segs;i++){ const x=L0.X[i]+(L1.X[i]-L0.X[i])*t, z=L0.Z[i]+(L1.Z[i]-L0.Z[i])*t, y=pr[1]+(pr[3]-pr[1])*t, U=L0.U[i]+(L1.U[i]-L0.U[i])*t;
      out.ar=0; fn(t,i/segs,U,out); row.push(M.vert(x,y,z,out.u,out.v,out.r,out.g,out.b,i/segs,out.ar)); }
    rows.push(row); }
  for(let s=0;s<sub;s++) for(let i=0;i<segs;i++) M.quad(rows[s][i],rows[s][i+1],rows[s+1][i],rows[s+1][i+1]);
}

/* a sprite glow: instanced camera-facing quads (soft light or starburst from the sheet), additive; per instance: position + size (the matrix), a tint (instance colour), the sprite and a
   twinkle. Tone mapping and the colour space are the frame's own (so the glow looks the same drawn directly or through a post chain). */
export function glowSprites(sheet,list,U){
  const geo=glowGeo(), n=list.length, kind=new Float32Array(n), amp=new Float32Array(n), ph=new Float32Array(n);
  const mat=new THREE.ShaderMaterial({uniforms:Object.assign({map:{value:sheet},uTime:U.uTime,uHdr:{value:1},uPk:{value:0},uTiles:{value:(sheet.userData&&sheet.userData.tiles)||2},uLin:{value:sheet.userData&&sheet.userData.lin?1:0},uBd:U.uBd||{value:[new THREE.Vector4(),new THREE.Vector4(),new THREE.Vector4()]},uBn:U.uBn||{value:[new THREE.Vector4(),new THREE.Vector4(),new THREE.Vector4()]},uGl:U.uGl||{value:new THREE.Vector4()},uGl2:U.uGl2||{value:new THREE.Vector4()},uCamL:{value:new THREE.Vector3()}},glowUniforms(sheet)),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false,
    vertexShader:`attribute float aKind; attribute float aAmp; attribute float aPh; varying vec2 vUv; varying vec3 vCol; varying float vK; varying float vI; uniform float uTime; uniform float uHdr; uniform float uLin; uniform vec4 uBd[3]; uniform vec4 uBn[3]; uniform vec4 uGl; uniform vec4 uGl2; uniform vec3 uCamL;
${glowVS()}
float hidB(vec3 L){ float h=0.0; for(int i=0;i<3;i++){ vec4 b=uBd[i], e=uBn[i]; vec3 nn=vec3(e.x,0.0,e.y), d=L-uCamL; float dn=dot(d,nn); if(e.w>0.5&&abs(dn)>1e-4){ float t=dot(b.xyz-uCamL,nn)/dn; vec3 P=uCamL+d*t-b.xyz; if(t>0.0&&t<1.0&&abs(dot(P,vec3(-e.y,0.0,e.x)))<b.w&&abs(P.y)<e.z) h=1.0; } } return h; }   /* (package 11, review 6: 1 when an end board stands between the eye and this lamp) */
void main(){ vK=aKind; vCol=instanceColor; float s=length(instanceMatrix[0].xyz); vI=aAmp*(1.0+(aKind<1.5?(s<6.0?0.14:0.03):0.0)*(sin(uTime*(3.0+aPh*5.0)+aPh*40.0)-1.0));   /* (package 11: only a small bulb sparkles; a halo, a cone, the smoke and the air are steady, as real floodlights) */
  if(aAmp<0.0){   /* package 11: a section of seats where phones flash: every 4 s (its own phase) a flash of 0.16 s at a new place in the section, now and then none */
    float cy=uTime*0.25+aPh*7.0, n=floor(cy), h1=fract(sin(n*12.9898+aPh*78.233)*43758.5453), h2=fract(sin(n*39.346+aPh*11.135)*24634.6345), on=step(fract(cy),0.04)*step(0.3,fract(h1*5.31+h2*2.7));
    vec3 pw=instanceMatrix[3].xyz+instanceMatrix[1].xyz*(0.05+0.9*h1)+instanceMatrix[0].xyz*(0.08+0.84*h2); vec4 c=modelViewMatrix*vec4(pw,1.0); float fs=length(instanceMatrix[2].xyz)*(0.8+0.4*h2); vI=-aAmp*on;
    vec2 q=mxGlowAt(mxGlowCut(vCol*vI*1.5*uHdr,aKind,fs*projectionMatrix[1][1]*uVH*0.5/max(-c.z,1e-3),uLin)); vUv=q+0.5; c.xy+=q*fs; gl_Position=projectionMatrix*c; }   /* (the Fire TV budget, r3d-cull.js: between two flashes nothing is drawn) */
  else if(aKind>1.5&&aKind<2.5||aKind>4.5&&aKind<5.5){   /* a beam of haze: fixed along its axis (column 1 = from the lamp bank to its far end), turned round the axis to face the eye; wider and fainter toward the far end */
    vec4 b=modelViewMatrix*vec4(instanceMatrix[3].xyz,1.0), t=modelViewMatrix*vec4(instanceMatrix[3].xyz+instanceMatrix[1].xyz,1.0); float fb=aKind>4.5?1.0:smoothstep(24.0,48.0,-b.z);
    vec2 q=mxGlowAt(mxGlowCut(vCol*vI*fb*1.5*uHdr,aKind,0.0,uLin)); vUv=q+0.5; vec4 c=mix(b,t,vUv.y);   /* (the Fire TV budget, r3d-cull.js: a beam or a line keeps its whole quad, bent along the axis; vAc: its alpha test; a beam faded out is not drawn) */
    vec3 sd=normalize(cross(c.xyz,t.xyz-b.xyz)); if(aKind>4.5){ c.xyz+=sd*q.x*s; vUv.x=0.5+q.x*0.03125; } else { c.xyz+=sd*q.x*s*(0.35+0.55*vUv.y); vI*=smoothstep(8.0,34.0,-c.z)*fb; } gl_Position=projectionMatrix*c; }   /* (review 2: a cone whose lamp is near the lens or behind it drew a stray beam across a corner of the picture: it fades out) */   /* (package 11, kind 5: a line of step lights, as wide all along; it reads only the middle column of its tile, so its dots live on in the small mipmaps) */   /* (package 11: the side vector the other way round: the quad was wound clockwise and culled, so no beam was ever drawn) */
  else if(aKind>6.5){ vec3 L=instanceMatrix[3].xyz, n=vec3(uGl.z,0.0,uGl.w), g=vec3(uGl.x,0.0,uGl.y), V=L-2.0*dot(L-g,n)*n, d=V-uCamL; float dn=dot(d,n), t=abs(dn)>1e-4?dot(g-uCamL,n)/dn:-1.0; vec3 P=uCamL+d*t;
    float ok=uGl2.z*step(0.0,t)*step(t,1.0)*step(abs(dot(P-g,vec3(-n.z,0.0,n.x))),uGl2.x)*step(0.0,P.y)*step(P.y,uGl2.y)*step(0.0,dot(uCamL-g,n))*step(0.0,dot(L-g,n)), ce=abs(dot(normalize(uCamL-P),n)), sg=s*clamp(t,0.0,1.0)*0.99;
    vI*=ok*(0.5+4.0*pow(1.0-ce,5.0)); vK=0.0; vec4 c=modelViewMatrix*vec4(uCamL+d*(clamp(t,0.0,1.0)*0.99),1.0);
    vec2 q=mxGlowAt(mxGlowCut(vCol*vI*1.5*uHdr,0.0,sg*projectionMatrix[1][1]*uVH*0.5/max(-c.z,1e-3),uLin)); vUv=q+0.5; c.xy+=q*sg; gl_Position=projectionMatrix*c; }   /* (package 11, review 6, kind 7: a lamp seen in the glass end. Its mirror image behind the glass, drawn where the line from the eye to it meets the glass (as big on the screen as the image), so it moves as a reflection does and is seen only in the glass; glass is a better mirror at a glancing look) */
  else { vec4 c=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.); float hd=hidB(instanceMatrix[3].xyz); vI*=mix(1.0,smoothstep(6.0,34.0,-c.z),step(6.0,s)); float f=s>=12.0?mix(0.6,1.0,hd):1.0; c.xyz*=f; c.xyz*=1.0-min(s*0.35,2.0)*step(s,12.0)*(1.0-hd)/max(length(c.xyz),5.0);   /* (2026-12-29: along the line of sight, not straight back: the glow of every lamp stood up to a metre beside its lamp, away from the middle of the picture) */   /* (review 6: a lamp behind an end board stays where it is, so the board hides it and only the rim of its glow shows round the board; it was drawn over the board) */   /* (a big glow slides 40 % of the way along its line of sight toward the eye, as big on the screen as before: the roof it hangs under cut it with a hard edge (package 11); a small one is pulled 2 m off its own fixture) */
    if(aKind>2.5&&aKind<4.5) vI*=0.82+0.18*sin(uTime*0.07+aPh*20.0);
    vec2 q=mxGlowAt(mxGlowCut(vCol*vI*1.5*uHdr,aKind,s*f*projectionMatrix[1][1]*uVH*0.5/max(-c.z,1e-3),uLin)); vUv=q+0.5; c.xy+=q*s*f;   /* (the Fire TV budget, r3d-cull.js: the octagon round the light that shows) */
    if(aKind>2.5&&aKind<4.5){ float an=aPh*6.2832+uTime*(0.012+0.018*aPh)*(aPh>0.5?1.0:-1.0), ca=cos(an), sa=sin(an); vUv=vec2(ca*q.x-sa*q.y,sa*q.x+ca*q.y)+0.5; }   /* (a puff of smoke turns slowly and breathes) */
    gl_Position=projectionMatrix*c; } }`,
    fragmentShader:`uniform sampler2D map; uniform float uHdr; uniform float uPk; uniform float uTiles; uniform float uLin; varying vec2 vUv; varying vec3 vCol; varying float vK; varying float vI; varying float vAc;
void main(){ vec2 uv=vec2((clamp(vUv.x,0.004,0.996)+vK)/uTiles,clamp(vUv.y,0.004,0.996)); vec4 t=texture2D(map,uv); if(t.a<vAc) discard; gl_FragColor=vec4(vCol*t.rgb*mix(t.a,1.0,uLin)*vI*1.5*uHdr,t.a); if(uPk>0.0&&(vK<0.5||vK>5.5&&vK<6.5)){ float r=2.0*length(vUv-0.5); gl_FragColor.rgb*=mix(1.0,1.5*exp(-2.6*r),uPk); }   /* (uPk, the phone's race film: a glow falls off like light in air, quickly at first and then ever more slowly; the flat slope made for the TV's curve stood there as a round disc with an edge) */   /* uHdr: 1 = the plain frame, 2.5 = the HDR chain is on (r3d-look.js sets it): the glows rise above the bloom threshold. uLin (package 11's sheet): the alpha is applied once, by the blending, so a tile's alpha is the light's share */
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`});
  const m=new THREE.InstancedMesh(geo,mat,n), M=new THREE.Matrix4(), c=new THREE.Color();
  list.forEach((g,i)=>{ if(g.a<0){ M.set(g.rx,g.ax,0,g.x, g.ry,g.ay,0,g.y, g.rz,g.az,g.s,g.z, 0,0,0,1); } else if(g.k===2||g.k===5){ M.set(g.s,g.ax,0,g.x, 0,g.ay,0,g.y, 0,g.az,g.s,g.z, 0,0,0,1); } else { M.makeScale(g.s,g.s,g.s); M.setPosition(g.x,g.y,g.z); } m.setMatrixAt(i,M); c.setRGB(g.r,g.g,g.b); m.setColorAt(i,c); kind[i]=g.k||0; amp[i]=g.a==null?1:g.a; ph[i]=g.p==null?(i*0.6180339)%1:g.p; });
  geo.setAttribute("aKind",new THREE.InstancedBufferAttribute(kind,1)); geo.setAttribute("aAmp",new THREE.InstancedBufferAttribute(amp,1)); geo.setAttribute("aPh",new THREE.InstancedBufferAttribute(ph,1));
  mat.userData.hdr=true; m.instanceMatrix.needsUpdate=true; if(m.instanceColor) m.instanceColor.needsUpdate=true; m.frustumCulled=false; m.renderOrder=5; const uCL=mat.uniforms.uCamL.value; m.onBeforeRender=function(r,sc,cam){ uCL.setFromMatrixPosition(cam.matrixWorld); m.worldToLocal(uCL); };   /* (the eye in the glows' own space, for the boards and the glass) */ glowFrame(m); return m;   /* userData.hdr: already written for the HDR chain (the lead's L.apply leaves it alone) */
}

/* package 11: the same parts for the speedway's grandstand (r3d-stadium-speedway.js) */
export const stadiumParts={Mesher:Mesher,loft:loft,makeRing:makeRing,levelFn:levelFn,glowSprites:glowSprites};
export function stadium(C,look,q,root,ctx){
  const lo=!!q.lo, BLM=!lo&&!!(q.post&&q.post.on&&q.post.bloom), F=C.layout.floor||[-66,66,-48,32], x0=F[0], x1=F[1], z0=F[2], z1=F[3], cx=(x0+x1)/2, cz=(z0+z1)/2, W=x1-x0, D=z1-z0;
  /* the quality tier: from the perf specialist's options when they exist (crowd.detail 0.35 / 0.7 / 1, crowd.anim, post.shafts, tier id), else from lo; each field can also be given outright (q.segs, q.fancy, q.cards, q.towers, q.haze, q.banners) */
  const det=q.crowdDetail!=null?q.crowdDetail:(lo?0.35:1), kind=kindOf(look), dome=kind.roof!=="open"&&kind.roof!=="hole"&&kind.roof!=="canopy";   /* (dome: a closed roof over the floor: the kind of the building says so, not the name alone) */
  const fancy=q.fancy!=null?!!q.fancy:(q.crowdAnim!=null?!!q.crowdAnim:!lo), hazeOn=q.haze!=null?!!q.haze:(q.post&&q.post.shafts!=null?!!q.post.shafts:!lo);
  const segs=q.segs||(det>=1?128:det>=0.7?96:72), nTow=q.towers||(det>=1?10:det>=0.7?8:6), nCards=q.cards!=null?q.cards:(det>=0.7?3:0), nBan=q.banners!=null?q.banners:(det>=0.7?14:0);
  const V4=()=>new THREE.Vector4(), U={uTime:{value:0},uBd:{value:[V4(),V4(),V4()]},uBn:{value:[V4(),V4(),V4()]},uGl:{value:V4()},uGl2:{value:V4()}}, R=rngf(4151);   /* (package 11, review 6: uBd/uBn the end boards, uGl/uGl2 the glass end: the glows' shader) */
  /* the way out (r3d-exitgate.js): the wall, the boards, the net and the first rows are open where the tunnel is */
  const EX=exitPlan(C), open=(g,nT)=>EX?cutMouth(g,EX,MOUTH.a0,MOUTH.a1,MOUTH.b,MOUTH.y0,MOUTH.y1,nT):g, atMouth=(x,z,a1,b1)=>{ if(!EX) return false; const dx=x-EX.gate.x, dz=z-EX.gate.z, c=Math.cos(EX.gate.th), s=Math.sin(EX.gate.th), a=dx*c+dz*s; return a>-2&&a<a1&&Math.abs(-dx*s+dz*c)<b1; };
  /* the dirt floor: the dirt specialist's floor material (milestone 2 merge, the dirt's request: r3d-track.js floorMaterial: the same calm floor maps plus a second, rotated sample and
     damp / dry patches 15-30 m across, so the floor no longer repeats every 7 m when seen from the stands; 2 texture samples and 1 program more) */
  const Sx=SOIL[look.soil]||SOIL["stadium-dirt"], fc=mixc(lin(Sx[0]),lin(Sx[2]),0.6);
  const floorMat=floorMaterial(look,lo,[fc[0]*1.51*floorGain(look),fc[1]*1.485*floorGain(look),fc[2]*1.43*floorGain(look)],W,D); floorBake(floorMat,C,look,q,{x0:cx-(W+4)/2,z0:cz-(D+4)/2,w:W+4,d:D+4});   /* (r3d-floor.js: the baked floor: patches, loader arcs, the lanes' contact shade) */
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(W+4,D+4),floorMat);
  floor.rotation.x=-Math.PI/2; floor.position.set(cx,-0.16,cz); floor.receiveShadow=true; root.add(groundLast(floor));   /* under the deepest rut of the track, so it never shows through the dirt */
  /* the footprint and the profile of the bowl: [distance out, height, distance out, height] */
  const ring=makeRing(cx,cz,W/2+1.5,D/2+1.5,kind.e,segs), LV=levelFn(ring);
  const PRF=profileOf(kind), PR=PRF.PR, MID=PRF.mid, CROSS=PRF.cross;   /* (r3d-stadium-shape.js: the default kind gives the old table exactly) */
  /* where the stands are: bowlY(x, z) -> {y: the height of the seats / structure at that place (0 on the floor), d: how far out from the footprint (negative = on the floor)}.
     For cameras (keep an eye above the stand under it) and anything that must not stand inside the bowl. */
  const PROF=PRF.PROF;
  function bowlY(x,z){ let bi=0,bd=1e9; for(let i=0;i<ring.n;i++){ const p=ring.pts[i], d2=(p.x-x)*(p.x-x)+(p.z-z)*(p.z-z); if(d2<bd){ bd=d2; bi=i; } }
    const p=ring.pts[bi], d=(x-p.x)*p.nx+(z-p.z)*p.nz; if(d<=PROF[0][0]) return {y:0,d:d}; const cutHere=WIN&&gone(bi/segs);
    for(let k=1;k<PROF.length;k++){ if(d<=PROF[k][0]||k===PROF.length-1){ const a=PROF[k-1], b=PROF[k], t=b[0]===a[0]?1:clamp((d-a[0])/(b[0]-a[0]),0,1), yy=a[1]+(b[1]-a[1])*t; return {y:cutHere?Math.min(yy,cutY+0.3):yy,d:d}; } }
    return {y:0,d:d}; }
  /* ---- the floodlights on the stands (milestone 2): a cool night level everywhere, a WARM POOL by every light bank (the spill of the banks above and of the
     lamps under the decks: brighter where a bank is, darker between them), the upper rows nearer the banks, the floor's warm bounce on the first rows. Baked
     per vertex (the slope) or per person (the cards, the near people): no per-pixel lights. ---- */
  const towerF=[]; for(let k=0;k<nTow;k++) towerF.push((((k+0.5)/nTow+0.037)%1+1)%1);
  const lightK=(lo?0.62:1.0)*(dome?1:kind.roof==="open"?0.7:0.85);   /* (an open bowl: its stands were 0.2-0.35 under the towers, grey in the night; round 3 of package 11) */   /* (package 11: the far stands were 0.16-0.22 in the game's pictures, the broadcast's are 0.10-0.16 with the blue of the air over them) */
  /* (package 11, review 5: a hall that is dark above its boards (kind.dim, The Glendale stadium as the owner's reference shows it: the boards at the bottom, the tiers above in the dark, a handful of lit windows in the whole hall, kind.few)) */
  const DIM=kind.dim||1, FEW=kind.few|0, SKY=kind.roof==="open"?0.8:1;   /* (SKY: under an open sky the towers' halos lie on the upper tiers: the seats there a little darker, so the haze glows in front of dark stands) */
  function poolAt(rf,len){ const sg=Math.max(18,0.36*len/nTow); let s=0; for(const f of towerF){ let d=Math.abs(rf-f); d=Math.min(d,1-d)*len; s+=Math.exp(-(d*d)/(sg*sg)); } return Math.min(1.25,s); }
  /* -> [how much of the cool level, how much of the warm pools] (their colours: r3d-crowd.js COOL, WARM) */
  function lightAt(band,t,rf,len){ const p=poolAt(rf,len), w=0.92+0.08*Math.sin(rf*Math.PI*2*7+0.7)+0.05*Math.sin(rf*Math.PI*2*17); let base,pw;
    if(band===0){ base=0.95+0.22*(1-t); pw=0.5; } else if(band===1){ base=0.86; pw=0.62; } else { base=0.66+0.12*t; pw=0.5+0.7*t; }
    /* (number 30 E: the far stands were flat: the back rows of a tier sit in the shade of the tier above, the light lies in pools under the banks and is dim between them, and every block of seats between two aisles is a little brighter or darker than its neighbour: the same numbers feed the near people and the far picture, so no seam shows) */
    const ov=band===0?1:band===1?1-0.40*sstepJ(0.50,1.0,t):1-0.28*sstepJ(0.82,1.0,t), sec=Math.floor(rf*SEATS.aisles+0.5), hh=Math.sin(sec*12.9898+band*78.233)*43758.5453, hs=hh-Math.floor(hh), blk=0.91+0.16*hs, pl=0.72+0.28*Math.min(1,p);   /* (the crowd's package: 0.80-1.16 painted every section as a lighter or darker block of people; the variety is now in the people themselves, r3d-crowd.js) */
    const k=lightK*w*ov*blk*(lo?(band===2?0.55:1):(band===2?0.8:band===1?1.1:1.0))*(band>0?DIM*SKY:1); return [k*base*pl,k*pw*p*(0.8+0.4*hs)]; }   /* (package 11: per tier: on high the far tiers sink in the dark air of the post chain; on the Fire TV the halos of the banks lie on the top tier) */
  function sstepJ(a,b,x){ const q=clamp((x-a)/(b-a),0,1); return q*q*(3-2*q); }
  /* ---- the crowd (r3d-crowd.js): the lower tier one upright card a seat (ULTRA: the second tier too), every slope the rows of people as one picture; still with Reduce effects or reduced motion ---- */
  /* (package 11: on the TV the slopes of the middle and top tiers have one row of vertices fewer: the slope is flat, only the sampling of the light up it is coarser; with half the flashes this pays for the lamps' new sprites and the wall's panels) */
  const still=stillWorld(), bands=[{pr:PR.low1,sub:lo?3:6,k:1.5,cards:nCards>0},{pr:PR.low2,sub:lo?2:6,k:nCards>1?1.5:1.12,cards:nCards>1}].concat(MID?[{pr:PR.up,sub:lo?3:8,k:nCards>2?1.5:1.05,cards:nCards>2}]:[]);   /* (k: measured, fix39/seam21.js: the far picture of a tier is as light as its near people, else the change shows) */
  ctx.fight=ctx.fight||{on:false,x:0,z:0};   /* number 11: where a fight is on (race3d.js sets it): the crowd nearest to it gets up */
  const CR=crowdState({fight:ctx.fight,gain:(lo?0.50:0.72)*(DIM<1?0.72:1),gainC:(lo?0.60:0.86)*(DIM<1?0.72:1),far:lo?80:96,flash:!still&&(fancy||q.twinkle!==false),still:still});
  const crowdObjs=[];
  /* ---- the open stretch (r3d-stadium-kinds.js): an open end of a horseshoe, the outfield of a ballpark, or everything but one grandstand of a speedway. rfFar = the end furthest from the way out ---- */
  let rfFar=0; if(EX){ let b=0; for(let i=0;i<segs;i++){ const p=ring.pts[i], d=(p.x-EX.gate.x)*(p.x-EX.gate.x)+(p.z-EX.gate.z)*(p.z-EX.gate.z); if(d>b){ b=d; rfFar=i/segs; } } rfFar=Math.round(rfFar*2)/2%1;   /* (an end: 0 or 0.5) */ if(kind.keep) rfFar=rfFar; }
  const WIN=(kind.cut||kind.keep)?windowOf(kind,rfFar):null, gone=!WIN?null:(rf=>{ const d=Math.abs((((rf-WIN.at)%1)+1.5)%1-0.5), inside=d<=WIN.w/2; return kind.keep?!inside:inside; });
  const cutBand=kind.keep?0:kind.cut&&kind.cut.from==="all"?0:kind.cut&&kind.cut.from==="up"?(MID?2:1):1;   /* the first tier that goes */
  const cutY=!WIN?0:cutBand===0?3.45:cutBand===1?PR.low1[3]+(CROSS?0.95:0.05):PR.low2[3]+0.5;
  const rfOf=(x,z)=>{ const a=Math.atan2(Math.sign(z-cz)*Math.pow(Math.abs((z-cz)/(D/2+1.5)),kind.e/2),Math.sign(x-cx)*Math.pow(Math.abs((x-cx)/(W/2+1.5)),kind.e/2)); let lo2=0, hi2=segs; const A=ring.pts; /* (the ring's points run round with the angle: find where) */
    const a0=A[0].a; let aa=a-a0; while(aa<0) aa+=Math.PI*2; while(aa>=Math.PI*2) aa-=Math.PI*2; while(hi2-lo2>1){ const m=(lo2+hi2)>>1; let am=A[m].a-a0; while(am<0) am+=Math.PI*2; if(am<=aa) lo2=m; else hi2=m; } return lo2/segs; };
  const bandAt=(x,z)=>{ const p=ring.pts[Math.round(rfOf(x,z)*segs)%segs], d=(x-p.x)*p.nx+(z-p.z)*p.nz; return d<PR.low1[2]+0.4?0:(MID&&d>PR.up[0]-0.2)?2:1; };
  const skipCut=gone?((x,z)=>gone(rfOf(x,z))&&bandAt(x,z)>=cutBand):null;
  { const cr=crowdRows({ring:ring,LV:LV,segs:segs,bands:bands,light:lightAt,U:CR}); if(EX) cr.geometry=open(cr.geometry); if(gone) cutRows(cr.geometry,gone,cutBand); seatTint(cr,kind,lin); root.add(cr); crowdObjs.push(cr); }
  if(nCards>0){ const sc=seatCards({year:look.year,ring:ring,LV:LV,segs:segs,bands:bands.slice(0,Math.min(3,nCards)).map((b,k)=>({pr:b.pr,band:k})),light:lightAt,U:CR,hi:q.rank>=2,skip:(EX||skipCut)?(x,z)=>(EX&&atMouth(x,z,4.7,3.05))||(skipCut&&skipCut(x,z)):null}); root.add(sc); crowdObjs.push(sc); }
  /* ---- the structure: dark concrete, rails, the concourse, the cantilever, the roof edge, the back, the wall's padded cap (vertex colours, unlit, fogged): one mesh ---- */
  const MS=Mesher(), flat=(rgb)=>(t,r,Uu,o)=>{ o.r=rgb[0]; o.g=rgb[1]; o.b=rgb[2]; };
  const conc=lin("#1a1b21"), concL=lin("#22242a"), dark=lin("#0b0b11"), navy=lin("#141b38"), steel=lin("#2a2c36");
  /* the structure near the floor takes the warm spill of the banks too (milestone 2: the bowl was unlit by its own lights): brighter and warmer under a bank */
  const lit=(rgb,d)=>{ const Ld=LV(d).len; return (t,r,Uu,o)=>{ const p=poolAt(r,Ld), k=0.8+0.45*p; o.r=rgb[0]*k*(1+0.14*p); o.g=rgb[1]*k; o.b=rgb[2]*k*(1-0.14*p); }; };
  loft(MS,LV,segs,PR.apron,1,lit(lin("#16151c"),0)); loft(MS,LV,segs,[0.92,2.4,0.92,3.27],1,lit(lin("#14151a"),1));   /* (the front of the stands: a padded wall with a steel rail: the first row's knees are behind it) */
  if(CROSS){ loft(MS,LV,segs,PR.aisle,1,lit(concL,PR.aisle[0])); loft(MS,LV,segs,PR.rail,1,lit(conc,PR.rail[0])); }
  if(MID){ loft(MS,LV,segs,PR.conc,1,flat(concL)); loft(MS,LV,segs,PR.trim,1,flat(conc)); loft(MS,LV,segs,PR.under,1,flat(dark)); }
  loft(MS,LV,segs,PR.roof,1,flat(dark)); loft(MS,LV,segs,PR.back,1,flat(dark)); loft(MS,LV,segs,PR.cap,1,flat(steel));
  loft(MS,LV,segs,[-0.55,WALL.top,-0.05,WALL.top],1,lit(lin("#17181d"),-0.3));   /* the wall's cap (the wall itself is the baked strip of r3d-stadium-bake.js: boards, cloths, concrete with its railing) */
  /* tall banners hanging from the roof edge, facing the floor (the props texture; the plain structure samples its white corner) */
  for(let k=0;k<nBan;k++){ const p=ring.pts[Math.floor((k+0.5)/nBan*segs)%segs], dd=PR.roof[2], qx=p.x+p.nx*dd, qz=p.z+p.nz*dd, tx=-p.nz, tz=p.nx, hw=1.6, y1=PR.cap[3]+1.1, y0=y1-6, r=propsUV(PROPS.ban[k%4]), rb=((k+0.5)/nBan)%1;
    const v0=MS.vert(qx-tx*hw,y0,qz-tz*hw,r[0],r[1],1,1,1,rb), v1=MS.vert(qx+tx*hw,y0,qz+tz*hw,r[2],r[1],1,1,1,rb), v2=MS.vert(qx-tx*hw,y1,qz-tz*hw,r[0],r[3],1,1,1,rb), v3=MS.vert(qx+tx*hw,y1,qz+tz*hw,r[2],r[3],1,1,1,rb); MS.quad(v0,v1,v2,v3); }
  { const nT=MS.tris(); if(EX){ let rf=0, bd=1e9; for(let i=0;i<segs;i++){ const p=ring.pts[i], d=(p.x-EX.gate.x)*(p.x-EX.gate.x)+(p.z-EX.gate.z)*(p.z-EX.gate.z); if(d<bd){ bd=d; rf=i/segs; } } tunnelParts(MS,EX,{pool:poolAt(rf,LV(0).len),dirt:fc}); const dk=darkMesh(EX); root.add(dk); ctx.exitDark=dk; }
    const sm=new THREE.MeshBasicMaterial({map:propsTex(),vertexColors:true,side:THREE.DoubleSide}); sm.userData.keepMaps=true; { const sg=open(MS.geo(),nT); if(gone) cutGeo(sg,gone,cutY); root.add(backLast(new THREE.Mesh(sg,sm),root)); } }   /* (the Fire TV budget, r3d-cull.js: the back of the stands drawn after the seats) */
  /* ---- the LED ribbons (the lower on the concourse, the upper on the rim), the suites' windows, the ad boards round the floor (1.1 m, 0.55 m inside the footprint) ---- */
  const OLDY=!place(look.year).wall, RK=OLDY?0.62:1.5;   /* (the old seasons: no LED ribbons, a dim fascia; few lit suites) */
  const rt=OLDY?fasciaTex(lo,kind.seat[1]):ribbonTex(lo,look.year), MR=Mesher();   /* (the crowd's package: the old seasons' fascia is painted steel in the colour of the house, not the LED ribbon turned down) */
  (MID?[PR.rib1,PR.rim]:[PR.rim]).forEach(pr=>{ const rep16=(pr[3]-pr[1])*16, nr=Math.max(1,Math.round(LV(pr[0]).len/rep16)); const kr=RK*(DIM<1?(pr===PR.rim?0.6:0.8):1); loft(MR,LV,segs,pr,1,(t,r,Uu,o)=>{ o.u=Uu/(LV(pr[0]).len/nr); o.v=t; o.r=kr; o.g=kr; o.b=kr; }); });
  { const rg=MR.geo(); if(gone) cutGeo(rg,gone,cutY); { const me=new THREE.Mesh(rg,softMap(new THREE.MeshBasicMaterial({map:rt,vertexColors:true,side:THREE.DoubleSide}))); me.name="mx-ribbons"; root.add(me); } }
  const st=suiteTex(lo), MW=Mesher(), sk=[]; { const Rs=rngf(77); let k=0.6; for(let i=0;i<=segs;i++){ if(Rs()<0.45) k=0.18+Rs()*Rs()*0.95; sk.push(k); } }   /* (number 30 C: some boxes are full of light, many are dim: they were one row of piano keys) */ st.wrapS=THREE.RepeatWrapping; st.wrapT=THREE.ClampToEdgeWrapping;
  /* package 11, reviews 3 and 4: the suites are laid group by group (three boxes, 12 m, each group in two pieces so the strip follows the corners) in a seeded order, never the same group twice
     in a row: the lit rooms fall at uneven gaps, one in three, each its own (r3d-stadium-bake.js suiteTex); as one strip the same four lit boxes came round every 48 m, a string of beads */
  if(MID){ const LB=LV(PR.suite[0]), LT=LV(PR.suite[2]), NG=SUITES.groups, gw=SUITES.bays*SUITES.bay/NG, nS=Math.max(NG,Math.round(LB.len/gw)), RS=rngf(4409+(look.round|0)*7);
    let wi=0; const pt=f=>{ const d=f*LB.U[segs]; while(wi>0&&LB.U[wi]>d) wi--; while(wi<segs-1&&LB.U[wi+1]<=d) wi++; const t=Math.min(1,(d-LB.U[wi])/Math.max(1e-6,LB.U[wi+1]-LB.U[wi]));
      return [LB.X[wi]+(LB.X[wi+1]-LB.X[wi])*t,LB.Z[wi]+(LB.Z[wi+1]-LB.Z[wi])*t,LT.X[wi]+(LT.X[wi+1]-LT.X[wi])*t,LT.Z[wi]+(LT.Z[wi+1]-LT.Z[wi])*t,(wi+t)/segs]; };
    const kAt=r=>{ const k=(0.64+0.48*sk[Math.round(r*segs)%segs]/1.13)*(lo?1.22:1.65); return OLDY?0.5*k:k; }, litP=[];
    if(FEW){ const RF=rngf(4421); for(let k=0;k<FEW;k++) litP.push((k+0.25+0.5*RF())/FEW); }   /* (the few pieces left lit, spread round the hall) */
    let prev=-1;
    for(let sI=0;sI<nS;sI++){ let g=0, n=0; do{ g=(RS()*NG)|0; n++; }while(n<20&&g===prev); prev=g;
      for(let h=0;h<2;h++){ const a0=pt((sI+h*0.5)/nS), a1=pt((sI+h*0.5+0.5)/nS), u0=(g+h*0.5)/NG, u1=(g+h*0.5+0.5)/NG, r0=a0[4], r1=a1[4], fm=(sI+h*0.5+0.25)/nS, dk=FEW&&!litP.some(f=>Math.abs(f-fm)<0.25/nS)?0.18:1, k0=kAt(r0)*dk, k1=kAt(r1)*dk;
        const v0=MW.vert(a0[0],PR.suite[1],a0[1],u0,0,k0,k0,k0,r0), v1=MW.vert(a1[0],PR.suite[1],a1[1],u1,0,k1,k1,k1,r1), v2=MW.vert(a0[2],PR.suite[3],a0[3],u0,1,k0,k0,k0,r0), v3=MW.vert(a1[2],PR.suite[3],a1[3],u1,1,k1,k1,k1,r1);
        MW.quad(v0,v1,v2,v3); } } }
  if(MID){ const wg=MW.geo(); if(gone) cutGeo(wg,gone,cutY); const sm2=softMap(new THREE.MeshBasicMaterial({map:st,vertexColors:true,side:THREE.DoubleSide})), sb=sm2.onBeforeCompile;
    sm2.onBeforeCompile=sh=>{ sb(sh); sh.fragmentShader=sh.fragmentShader.replace("#include <fog_fragment>",THREE.ShaderChunk.fog_fragment.replace("mix( gl_FragColor.rgb, fogColor, fogFactor )","mix( gl_FragColor.rgb, fogColor, fogFactor*0.9 )")); }; sm2.customProgramCacheKey=()=>"mx-soft-fog90";   /* (package 11: the glass shines through the haze: less of it on the suites, so the dark glass stays dark and the lit boxes stand out) */
    const me=new THREE.Mesh(wg,sm2); me.name="mx-suites"; root.add(me); }
  /* the wall round the floor (package 13, the art director's verdicts 3 and 5; r3d-stadium-bake.js): four rows, each on its own quads in its own seeded order, never two alike side by side: the boards
     (1.1 m), the cloths and the parapet (2.1 m; the opening about every 25 m) and the people on the rail, 10 cm behind the face (the wall hides them below the rail), now and then mirrored, none over an
     opening or the riders' tunnel. Their light: the warm pools under the banks; the boards and the rows above at 0.4 of what they had (they glowed and could not be read), the people as the first rows */
  const bt=boardsTall(lo,look.year,look), MB=Mesher(), wallL=LV(-0.55).len, WV=WALL.v, VB=WV[1];
  /* the wall (package 13): laid in chords from ring corner to ring corner (the corners a chord skips stay within 6 cm of it, inside the curve, toward the floor), at most 15 m (the lamps' pools are 18 m
     wide: the light is set at the chords' ends). The boards, the tarps and the parapet are one quad a chord (one scale in the texture, the upper rows' light baked in), the people one more, 10 cm behind
     the face, mirrored now and then, never over the tunnel's mouth. The chords are laid in stretches: a stretch shows whole panels (stretched or squeezed by at most 12 % to end on a chord's end),
     the next starts, by lot, where none of its panels was seen in the last four (boards, 11.8 m) or five (people, 14.7 m): the order is not one cycle all round. Each venue its own order (wallSeed). It was a quad per panel in three rows: 910 triangles, three times the old strip */
  const kT=lo?[1,1,1]:[0.37,0.8,0.5];   /* (the tiers with the film's exposure at 1.42 and its grade (r3d-look.js: medium, high, ultra) lift the bright things that have no lamps of their own: the boards' white showed at 0.9 there,
     0.65 on the TV. The face's light at its foot and its cap there: the boards at about half (a little more at their top, as under lamps above), the dark parapet at 0.8 (the grade darkens what is dark); the hero signs at half.
     The people on the rail keep theirs) */
  { const NP=WALL.panels, PL=WALL.rep/NP, WS=wallSeed(look), R5=rngf(2203+WS%9973), R6=rngf(2251+WS%9967), L0=LV(-0.55), L1=LV(-0.55+WALL.inset), KB=WALL.lightB, KP=WALL.light;
    const col=(r,k)=>{ const p=poolAt(r,wallL); return [k*(0.86+0.5*p),k*(0.88+0.4*p),k*(0.95+0.26*p)]; }, kAt=y=>KB[0]+(KB[1]-KB[0])*y/WALL.m[0];
    const C=[0]; for(let i=0;i<segs;){ let j=i+1; for(;j<segs;j++){ const k=j+1; if(L0.U[k]-L0.U[i]>15) break; const dx=L0.X[k]-L0.X[i], dz=L0.Z[k]-L0.Z[i], l=Math.hypot(dx,dz)||1; let ok=true; for(let m=i+1;m<k&&ok;m++) ok=Math.abs((L0.X[m]-L0.X[i])*dz-(L0.Z[m]-L0.Z[i])*dx)/l<0.06; if(!ok) break; } C.push(j); i=j; }
    const pts=(L,cut)=>{ const P=[], G=[]; for(let k=0;k+1<C.length;k++){ const i=C[k], j=C[k+1], ax=L.X[i], az=L.Z[i], bx=L.X[j], bz=L.Z[j], ns=Math.max(1,Math.ceil(Math.hypot(bx-ax,bz-az)/0.25)); let m=cut(ax,az); P.push({x:ax,z:az,r:i/segs}); G.push(m);
        for(let s=1;s<ns;s++){ const t=s/ns, x=ax+(bx-ax)*t, z=az+(bz-az)*t, mm=cut(x,z); if(mm!==m){ P.push({x:x,z:z,r:(i+(j-i)*t)/segs}); G.push(mm); m=mm; } } }
      P.push({x:L.X[segs],z:L.Z[segs],r:1}); return [P,G]; };
    const lay=(PG,y0,y1,v0,v1,k0,k1,R,mir)=>{ const P=PG[0], G=PG[1], n=G.length, len=[], seen=[]; for(let k=0;k<n;k++) len.push(Math.hypot(P[k+1].x-P[k].x,P[k+1].z-P[k].z)); for(let c=0;c<NP;c++) seen.push(-1e9);
      let s0=0; for(let k=0;k<n;k++) if(G[k]){ s0=k; while(s0<n&&G[s0]) s0++; break; }
      const seq=[]; for(let q=0;q<n;q++) seq.push((s0+q)%n);
      for(let q=0,pos=0;q<n;){ if(G[seq[q]]){ pos+=len[seq[q]]; q++; continue; }
        let S=0, e=q; while(e<n&&!G[seq[e]]){ S+=len[seq[e]]; e++; let rem=0; for(let t=e;t<n&&!G[seq[t]];t++) rem+=len[seq[t]]; if(rem===0) break; const kk=Math.round(S/PL); if(S>=10.3&&rem>=10.3&&Math.abs(S/(kk*PL)-1)<=0.12) break; }
        const np=Math.max(1,Math.round(S/PL)), sc=S/(np*PL), mi=mir&&R()<0.5, ok=[]; let best=0, bs=-1e18;   /* (a start whose panels were all seen five panels ago or more, by lot; else the freshest) */
        for(let c=0;c<NP;c++){ let m=1e18; for(let j=0;j<Math.min(np,NP);j++){ const pj=(c+(mi?np-1-j:j))%NP; m=Math.min(m,pos+j*sc*PL-seen[pj]); } if(m>=(mir?5:4)*PL-0.01) ok.push(c); if(m>bs){ bs=m; best=c; } }
        if(ok.length) best=ok[(R()*ok.length)|0]; for(let j=0;j<np;j++) seen[(best+(mi?np-1-j:j))%NP]=pos+(j+1)*sc*PL;
        for(let t=q,d=0;t<e;t++){ const kq=seq[t], a=P[kq], b=P[kq+1], ua=d/(sc*PL), ub=(d+len[kq])/(sc*PL), u0=(best+(mi?np-ua:ua))/NP, u1=(best+(mi?np-ub:ub))/NP, b0=col(a.r,k0), b1=col(b.r,k0), t0=col(a.r,k1), t1=col(b.r,k1);
          MB.quad(MB.vert(a.x,y0,a.z,u0,v0,b0[0],b0[1],b0[2],a.r),MB.vert(b.x,y0,b.z,u1,v0,b1[0],b1[1],b1[2],b.r),MB.vert(a.x,y1,a.z,u0,v1,t0[0],t0[1],t0[2],a.r),MB.vert(b.x,y1,b.z,u1,v1,t1[0],t1[1],t1[2],b.r)); d+=len[kq]; }
        pos+=S; q=e; } };
    const fv=-WALL.foot/WALL.top*WV[3];
    lay(pts(L0,()=>false),-WALL.foot,WALL.top,fv,WV[3],kAt(-WALL.foot)*kT[0],kAt(WALL.top)*kT[1],R5,false);
    lay(pts(L1,(x,z)=>atMouth(x,z,5.5,MOUTH.b+1.5)),WALL.peo[0],WALL.peo[1],WV[3],WV[4],KP,KP,R6,true); }
  /* hero signs (milestone 2): big upright panels of the boards' art (6 x 2.25 m on two legs) on the floor's edge wherever the track leaves room, lit like the wall */
  let netOn=false; const heroLegs=[], signs=[], heroN=lo?0:(q.heroSigns!=null?q.heroSigns:22);
  for(let k=0;k<heroN;k++){ const f=(k+0.5)/heroN, p=ring.pts[Math.floor(f*segs)%segs], dd=-2.4, qx=p.x+p.nx*dd, qz=p.z+p.nz*dd, tx=-p.nz, tz=p.nx, hw=3.0;
    if(EX&&EX.near(qx,qz)<hw+3.4) continue;   /* (nothing stands in the way out) */
    if(!clear(C,qx,qz,3.4)||!clear(C,qx-tx*hw,qz-tz*hw,2.6)||!clear(C,qx+tx*hw,qz+tz*hw,2.6)) continue;
    signs.push({x:qx,z:qz,hw:hw,tx:tx,tz:tz,h:2.7});   /* (published as world.ctx.signs: a camera spot must not stand right behind one) */
    const pk=(k*3)%8, u0=pk/8, u1=(pk+1)/8, y0=0.45, y1=2.7, pl=poolAt(f,wallL), hk=WALL.lightB[1]*kT[2], kr=hk*(0.86+0.5*pl), kg=hk*(0.88+0.4*pl), kb=hk*(0.95+0.26*pl);   /* (package 13: as the wall's boards) */
    const vf=10/(WALL.px[0]+WALL.px[1]+WALL.px[2]+WALL.px[3]), v0=MB.vert(qx-tx*hw,y0,qz-tz*hw,u0,vf,kr,kg,kb), v1=MB.vert(qx+tx*hw,y0,qz+tz*hw,u1,vf,kr,kg,kb), v2=MB.vert(qx-tx*hw,y1,qz-tz*hw,u0,VB,kr,kg,kb), v3=MB.vert(qx+tx*hw,y1,qz+tz*hw,u1,VB,kr,kg,kb); MB.quad(v0,v1,v2,v3);
    for(const sd of [-1,1]){ const ex=qx+tx*hw*sd, ez=qz+tz*hw*sd;   /* (two posts at its ends down to the floor, each on a block of ballast: two legs in its middle read as one stick under a floating board) */
      heroLegs.push(xf(paint(new THREE.BoxGeometry(0.1,y1+0.05,0.1),lin("#14151b")),ex+p.nx*0.06,(y1+0.05)/2,ez+p.nz*0.06), xf(paint(new THREE.BoxGeometry(0.34,0.2,0.62),lin("#25262b")),ex+p.nx*0.1,0.1,ez+p.nz*0.1)); }
    { const bg=lin("#686a74"), bq=0.5*kT[2]/hk, bk=paint(new THREE.PlaneGeometry(hw*2+0.08,y1-y0+0.08),[bg[0]*kr*bq,bg[1]*kg*bq,bg[2]*kb*bq]);   /* (the back keeps its old light: it is no board) */   /* a grey back lit like the wall (a near-black back read as a black slab from the stands) */ bk.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(tx,0,tz),new THREE.Vector3(0,1,0),new THREE.Vector3(p.nx,0,p.nz)).setPosition(qx+p.nx*0.035,(y0+y1)/2,qz+p.nz*0.035)); heroLegs.push(bk); } }   /* a plain dark back: seen from the stands the art read mirrored (the first try) */
  { const me=new THREE.Mesh(open(MB.geo()),crispMap(softMap(new THREE.MeshBasicMaterial({map:bt,vertexColors:true,side:THREE.DoubleSide,alphaTest:0.45,alphaToCoverage:true})),0.6)); me.name="mx-wall"; root.add(me); }   /* (the people are cut out: alpha) */
  /* the catch net over the wall (milestone 2): posts every 2.6 m, a top cable and a fine dark net (alpha-tested: it fades away with distance instead of shimmering) */
  if(!lo){ const nc=canvas(64,64), nx2=nc.getContext("2d"); nx2.clearRect(0,0,64,64); nx2.strokeStyle="rgba(70,72,80,1)"; nx2.lineWidth=1.25; nx2.beginPath(); for(let i=-64;i<=64;i+=16){ nx2.moveTo(i,0); nx2.lineTo(i+64,64); nx2.moveTo(i+64,0); nx2.lineTo(i,64); } nx2.stroke();
    const nt=tex(nc,true), MN=Mesher(), netL=LV(-0.45).len; loft(MN,LV,segs,[-0.5,3.2,-0.5,4.3],1,(t,r,Uu,o)=>{ o.u=Uu/1.6; o.v=t*0.75; o.r=o.g=o.b=0.42; });   /* (0.42: at 1 the net read as a lit trellis over the people on the rail) */
    const nm=crispNet(new THREE.MeshBasicMaterial({map:nt,vertexColors:true,side:THREE.DoubleSide,alphaTest:0.5,transparent:false})); root.add(new THREE.Mesh(open(MN.geo()),nm));
    const npost=Math.round(netL/2.6); for(let k=0;k<npost;k++){ const p=ring.pts[Math.floor(k/npost*segs)%segs]; if(atMouth(p.x,p.z,3,2.8)) continue; heroLegs.push(xf(paint(new THREE.CylinderGeometry(0.035,0.04,1.5,5),lin("#202128")),p.x-p.nx*0.52,3.95,p.z-p.nz*0.52)); }
    netOn=true; }
  /* ---- the lights: LED strips, light towers on the rim (a mast, a bank of floodlights facing the floor, a catwalk), the bulbs as emissive discs (brighter than white), a ring of
     floodlight banks under the roof lip: ONE mesh, never fogged. Every bulb has a glow, every bank a halo (the glow sprites below). Milestone 2: the strips are at least
     0.25-0.5 m tall (they were 12-17 cm: a sub-pixel thread that broke into dashes far away) and dimmer per area; the rim's string of 64 tiny bulbs (a sparkling dashed line)
     became a ring of real floodlight banks under the roof lip, visible from the high cameras. ---- */
  const EDGE=lin("#2a2c33"), MA=Mesher(), gs=lo?0.38:1, glowStrip=(pr,rgb)=>loft(MA,LV,segs,pr,1,flat([rgb[0]*gs,rgb[1]*gs,rgb[2]*gs]));   /* (number 30 C: on the Fire TV's tier the rails' lights are lamps far away, not white lines drawn with a ruler) */
  if(netOn) loft(MA,LV,segs,[-0.52,4.25,-0.52,4.33],1,flat(lin("#30323a")));   /* the net's top cable */
  glowStrip([0.25,1.62,0.5,1.95],[0.30,0.045,0.035]); if(CROSS) glowStrip([PR.rail[0]-0.05,PR.rail[1]+0.45,PR.rail[0]-0.05,PR.rail[3]],EDGE); if(MID) glowStrip([PR.conc[0],PR.conc[1],PR.conc[0],PR.conc[1]+0.6],EDGE); glowStrip([PR.roof[2],PR.roof[1]+0.45,PR.roof[2],PR.roof[3]],[0.34,0.36,0.44]);   /* (the edges of the tiers: dark steel, no longer beige) */ glowStrip([PR.cap[0]+0.05,PR.cap[1],PR.cap[0]+0.05,PR.cap[3]],[1.2,0.2,0.14]);
  const parts=[], bulbs=[], glows=[], banks=[], dummy=new THREE.Object3D(), tgt=new THREE.Vector3(cx,2,cz), bcols=lo?4:6, brows=lo?3:4, sp=lo?2.6:2.2;
  const steelC=lin("#1a1c24"), plate=lin("#0c0d12");
  parts.push.apply(parts,heroLegs);   /* the hero signs' legs and frames, the net's posts */
  const addBulb=(M,s,rim,a)=>{ const p=new THREE.Vector3().setFromMatrixPosition(M); bulbs.push({M:M.clone(),rim:!!rim}); glows.push({x:p.x,y:p.y,z:p.z,s:s*0.56,r:1.0,g:0.93,b:0.78,k:0,a:(a!=null?a:(rim?0.5:0.8))*0.4}); };   /* (polish: each bulb a distinct small disc, as the cover's light banks: the bank's halo and the bloom do the glow. Package 11: x 0.4 with the new sheet, whose alpha counts once) */
  /* package 11: the light of a bank. A glow 12.5 times as wide as the bank (35 % of white in the middle, fading to nothing at the edge: it shows over 10 bank widths, #dfe9ff), a six-pointed star 5 times as wide
     (25 %), a cone of haze 30 m long under it toward the floor on the bank's own side (8 % at the bank). All in the one draw call of the glows: the sprite sheet has the tiles. The amplitudes are measured on
     the frame (an isolated sprite on black: the film curve and the blending make 0.06 of the sheet's white 35 % of the picture's white) */
  /* (package 11, review 3: where the picture chain blooms (BLM: balanced, high, ultra) the glows are drawn 2.5 times and then spread by the bloom: there the big halos are a quarter
     as strong and the veils and the smoke less, or the stands and the sky over an open bowl were washed to 0.3-0.4 of white) */
  const LC=lin("#dfe9ff"), lampBanks=[], bankLight=(c0,bw)=>{ const kA=kind.roof==="open"?0.8:0.62, ax=cx+(c0.x-cx)*kA, az=cz+(c0.z-cz)*kA, dx=ax-c0.x, dy=1-c0.y, dz=az-c0.z, dl=Math.hypot(dx,dy,dz)||1, bl=35/dl;   /* (steep, toward the floor's edge on the bank's own side: a cone that comes at the lens is too short to see) */
    glows.push({x:c0.x,y:c0.y,z:c0.z,s:bw*11,r:LC[0],g:LC[1],b:LC[2],k:6,a:kind.roof==="open"?(BLM?0.0039:0.026):(BLM?0.012:0.048)});   /* (review 5: on the TV the halo is its own tile, one smooth slope that the film curve leaves a glow 10 times the bank; under an open sky the towers' banks are big and their halos lie on the stands: half as strong) */ glows.push({x:c0.x,y:c0.y,z:c0.z,s:bw*5,r:LC[0],g:LC[1],b:LC[2],k:1,a:lo?0.085:0.04});   /* (high: the post chain's bloom draws the rays longer) */
    if(BLM) glows.push({x:c0.x,y:c0.y,z:c0.z,s:bw*(kind.roof==="open"?5:6.6),r:LC[0],g:LC[1],b:LC[2],k:6,a:kind.roof==="open"?0.034:0.016});   /* (review 6: with bloom the wide halo has to stay faint or it washes the stands, and the lamps were left crisp grids of dots on a clean sky: a tighter glow lights the air round the lamp and leaves the stands and the sky between the towers dark; the towers' banks of an open stadium are twice as wide, so there it is 5 banks wide) */
    if(!BLM) glows.push({x:c0.x,y:c0.y,z:c0.z,s:bw*4.5,r:LC[0],g:LC[1],b:LC[2],k:0,a:0.055});   /* (package 11, review 4: the TV's film curve presses each sprite's faint light down (r3d-look.js), so the wide halo alone
       read as a pinpoint: a soft glow 4.5 times the bank, bright enough to keep its shape through the curve; with bloom the chain draws it) */
    /* (package 11, review 3: no flat core disc round the bank any more: it made the white dot 2.5 times the bank, so the glow read as only three times the lamp; the halo's own hot middle does that job) */
    glows.push({x:c0.x,y:c0.y,z:c0.z,s:bw*4.4,ax:dx*bl,ay:dy*bl,az:dz*bl,r:LC[0],g:LC[1],b:LC[2],k:2,a:0.06});   /* (0.03 was not seen in any picture. Package 11: in an open bowl the cone falls steeply over the stands in front of the lamp: aimed at the floor's edge it came at the floor's cameras and was a short stub) */
    { const ex=cx-c0.x, ey=1-c0.y, ez=cz-c0.z, el=35/(Math.hypot(ex,ey,ez)||1); glows.push({x:c0.x,y:c0.y,z:c0.z,s:bw*2.6,ax:ex*el,ay:ey*el,az:ez*el,r:LC[0],g:LC[1],b:LC[2],k:2,a:0.04}); }   /* (a second, fainter cone toward the middle of the floor: from the side the two fan apart, as the lamps of a bank do) */
    lampBanks.push({x:c0.x,y:c0.y,z:c0.z,w:bw}); };
  const towers=kind.lamps==="ring"&&dome?0:nTow;   /* (under a closed roof the lamps hang from the roof: r3d-stadium-roof.js says where) */
  for(let k=0;k<towers;k++){
    const idx=Math.floor(((k+0.5)/nTow+0.037)*segs)%segs, p=ring.pts[idx], baseD=PR.rim[0]+1.8, hM=dome?3+(k%3)*1.2:13+(k%3)*2.5; if(gone&&gone(idx/segs)) continue;
    const bx=p.x+p.nx*baseD, bz=p.z+p.nz*baseD, by=PR.cap[3], top=by+hM;
    dummy.position.set(bx-p.nx*1.6,top,bz-p.nz*1.6); dummy.lookAt(tgt.x,tgt.y,tgt.z); dummy.updateMatrix(); const Mb=dummy.matrix.clone();
    const bw=(bcols-1)*sp+2.2, bh=(brows-1)*sp+2.2;
    const box=xf(paint(new THREE.BoxGeometry(bw,bh,0.7),plate),0,0,0); box.applyMatrix4(Mb); parts.push(box);
    const frm=xf(paint(new THREE.BoxGeometry(bw+0.5,bh+0.5,0.5),steelC),0,0,-0.2); frm.applyMatrix4(Mb); parts.push(frm);
    for(const s of [-1,1]){ const m=xf(paint(new THREE.CylinderGeometry(0.34,0.5,hM+0.6,6),steelC),bx+s*p.nz*2.4,by+(hM+0.6)/2-0.3,bz-s*p.nx*2.4); parts.push(m); }
    const cat=xf(paint(new THREE.BoxGeometry(bw+1.5,0.35,2.2),steelC),0,-bh/2-0.6,-0.9); cat.applyMatrix4(Mb); parts.push(cat);
    for(let j=0;j<brows;j++) for(let i=0;i<bcols;i++){ const lm=new THREE.Matrix4().makeTranslation((i-(bcols-1)/2)*sp,(j-(brows-1)/2)*sp,0.37); addBulb(Mb.clone().multiply(lm),lo?3.4:2.9,false); }
    const c0=new THREE.Vector3(0,0,1.0).applyMatrix4(Mb);
    bankLight(c0,bw);   /* (package 11: a glow 11 times the bank, a six-pointed star 5 times, a beam of haze under it) */
    banks.push({c:c0.clone(),w:bw});
  }
  /* the roof ring: banks of 4 x 2 floodlights (3 x 2 on FIRE TV) hung under the roof lip between the towers, aimed at the floor */
  const roofC=[];
  const nRoof=(dome||kind.roof==='hole')?0:(q.roofBanks!=null?q.roofBanks:(lo?8:det>=1?18:12)), rcols=lo?3:4, rrows=2, rsp=1.45, rimL=LV(PR.roof[0]).len;
  for(let k=0;k<nRoof;k++){
    const f=(k+0.25)/nRoof; if(gone&&gone(f)) continue; let near=false; for(const tf of towerF){ let d=Math.abs(f-tf); d=Math.min(d,1-d)*rimL; if(d<16) near=true; } if(near) continue;
    const p=ring.pts[Math.floor(f*segs)%segs], dd=PR.roof[2]+1.2;   /* under the roof lip (d 61-64), in front of the rim wall (d 64): at d 64.4 the rim hid them */
    dummy.position.set(p.x+p.nx*dd,PR.roof[1]-1.3,p.z+p.nz*dd); dummy.lookAt(cx,0,cz); dummy.updateMatrix(); const Mb=dummy.matrix.clone();
    const bw=(rcols-1)*rsp+1.6, bh=(rrows-1)*rsp+1.6;
    const box=xf(paint(new THREE.BoxGeometry(bw,bh,0.5),plate),0,0,0); box.applyMatrix4(Mb); parts.push(box);
    const frm=xf(paint(new THREE.BoxGeometry(bw+0.3,0.25,1.2),steelC),0,bh/2+0.1,-0.3); frm.applyMatrix4(Mb); parts.push(frm);
    for(let j=0;j<rrows;j++) for(let i=0;i<rcols;i++){ const lm=new THREE.Matrix4().makeTranslation((i-(rcols-1)/2)*rsp,(j-(rrows-1)/2)*rsp,0.27); addBulb(Mb.clone().multiply(lm),lo?2.8:2.3,true,lo?0.85:0.72); }
    const c0=new THREE.Vector3(0,0,0.8).applyMatrix4(Mb);
    bankLight(c0,bw); roofC.push([c0.x,c0.y,c0.z]);
  }
  /* ---- the roof of a closed building (r3d-stadium-roof.js) and the floodlight banks that hang from it ---- */
  let roofInfo=null;
  if(kind.roof!=="open"){
    roofInfo=buildRoof(THREE,kind,{ring:ring,LV:LV,segs:segs,cx:cx,cz:cz,rimD:PR.roof[2],rimY:PR.roof[3],lo:lo,lin:lin,pool:poolAt,util:{canvas:canvas,tex:tex},nLamps:lo?10:16,dim:Math.sqrt(DIM)});
    if(roofInfo){ roofInfo.mesh.name="mx-roof"; root.add(roofInfo.mesh);
      if(kind.lamps==="ring"||kind.roof==="hole"||kind.roof==="canopy") for(const Lp of roofInfo.lamps){ if(gone&&gone(Lp.rf)) continue;
        dummy.position.set(Lp.x,Lp.y,Lp.z); dummy.lookAt(cx,0,cz); dummy.updateMatrix(); const Mb=dummy.matrix.clone(), bw=(rcols-1)*rsp+1.6, bh=(rrows-1)*rsp+1.6;
        const box=xf(paint(new THREE.BoxGeometry(bw,bh,0.5),plate),0,0,0); box.applyMatrix4(Mb); parts.push(box);
        const frm=xf(paint(new THREE.BoxGeometry(bw+0.3,0.25,1.2),steelC),0,bh/2+0.1,-0.3); frm.applyMatrix4(Mb); parts.push(frm);
        for(let j=0;j<rrows;j++) for(let i=0;i<rcols;i++){ const lm=new THREE.Matrix4().makeTranslation((i-(rcols-1)/2)*rsp,(j-(rrows-1)/2)*rsp,0.27); addBulb(Mb.clone().multiply(lm),lo?2.8:2.3,true,lo?0.85:0.72); }
        const c0=new THREE.Vector3(0,0,0.8).applyMatrix4(Mb); bankLight(c0,bw); roofC.push([c0.x,c0.y,c0.z]); banks.push({c:c0.clone(),w:bw}); } }
  }
  ctx.lightBanks=banks.map(b=>[b.c.x,b.c.y,b.c.z]).concat(roofC);   /* (milestone 2 polish, director note N6: where the light banks are, for the broadcast camera's establishing frame) */
  ctx.lampBanks=lampBanks;   /* (package 11: every bank with its width, for the tests) */
  const discs=bulbs.map(b=>{ const g=new THREE.CircleGeometry(b.rim?0.52:0.8,lo?6:12); g.applyMatrix4(b.M); return paint(g,[4.2,4.0,3.5]); });
  const lamps=merge([(gone?cutGeo(open(MA.geo()),gone,cutY):open(MA.geo()))].concat(parts,discs));   /* (number 30 C: drawn with the video boards below: one draw call for both; the boards' texture has a white strip for whatever is plain) */
  /* (package 11, after the lead's new film curve: on the TV the look itself now lays the bowl's air over the upper half (#2a3240, r3d-look.js), so these veils are for the chain's tiers only;
     on the TV the roof was 0.13 of white between the lamps with both, 0.03-0.08 asked) */
  if(roofInfo){ const AIR=lin("#2a3240"); for(let k=0,na=lo?0:4;k<na;k++){ const an=(k+0.5)*Math.PI*2/na+0.4; glows.push({x:cx+Math.cos(an)*W*0.28,y:36,z:cz+Math.sin(an)*D*0.28,s:Math.max(W,D)*1.5,r:AIR[0],g:AIR[1],b:AIR[2],k:4,a:lo?0.04:0.02,p:0.5}); } }   /* (high: the HDR chain lifts a veil about four times: 0.07 lifted every black to 0.09) */
  else { const AD=lin("#34425c"); for(let k=0,nv=lo?0:3;k<nv;k++){ const an=(k+0.5)*Math.PI*2/3+0.4; glows.push({x:cx+Math.cos(an)*W*0.22,y:PR.cap[3]+(lo?12:4),z:cz+Math.sin(an)*D*0.22,s:Math.max(W,D)*1.0,r:AD[0],g:AD[1],b:AD[2],k:4,a:BLM?0.015:0.02,p:0.5}); } }   /* (an open bowl: the lit haze over the bowl, a soft blue dome. Review 2: on the TV too, the sky over the lamps had lost its glow) */   /* (package 11: under a roof only: over an open bowl the sprite lay on the whole picture, the night sky too; there the fog gives the air its blue) */   /* the air under the roof: the upper half of the bowl a little lighter (package 11: the sheet's even veil, not a glow with a hot middle) */
  /* package 11: the step lights of the aisles: a line of small dots up the middle of every aisle of every tier, a hand's breadth over the steps (kind 5 of the sprites: light only, in the glows' draw call) */
  { const nA=SEATS.aisles, R3=rngf(7411), WM=lin("#ffd9a8"), CM=lin("#cfe0ff"), FL=lin("#f2f6ff"), kO=OLDY?0.4:1, at2=(Q,kk)=>{ const f=((kk%nA)/nA)*segs, i=Math.floor(f)%segs, t=f-Math.floor(f), j=i+1; return [Q.X[i]+(Q.X[j]-Q.X[i])*t,Q.Z[i]+(Q.Z[j]-Q.Z[i])*t]; };
    bands.forEach((bd,bi)=>{ const pr=bd.pr, A=LV(pr[0]), B=LV(pr[2]);
      for(let k=0;k<nA;k++){ const rfA=k/nA, at=Q=>{ const f=(rfA+0.5*SEATS.aisle/Q.len)*segs, i=Math.floor(f)%segs, t=f-Math.floor(f), j=i+1; return [Q.X[i]+(Q.X[j]-Q.X[i])*t,Q.Z[i]+(Q.Z[j]-Q.Z[i])*t]; };
        const pa=at(A), pb=at(B); if(gone&&gone(rfA)&&bi>=cutBand) continue; if(EX&&atMouth(pa[0],pa[1],5,4)) continue;
        const cl=R3()<0.25?CM:WM; if(R3()>(BLM?0.80:0.72)){ const aS=(0.022+0.022*R3())*kO; if(!BLM&&DIM>=1) glows.push({x:pa[0],y:pr[1]+0.1,z:pa[1],s:0.22,ax:pb[0]-pa[0],ay:pr[3]-pr[1],az:pb[1]-pa[1],r:WM[0],g:WM[1]*0.92,b:WM[2]*0.8,k:5,a:aS}); }   /* (review 6: on PC, with bloom, the lines of dots read as stitching across the crowd, and in Glendale the hall is dark above its boards: there none. The crowd's package: on the TV still a dashed white runway up every third aisle: a quarter of the aisles, warm, a seventh of the light: small dim step lights you see only near) */
        /* the phones' flashes: one sprite for every section of seats (between this aisle and the next); now and then it flashes at a new place in the section (the sprites' shader: aAmp below 0) */
        if(q.twinkle!==false&&(!lo||k%2===0)){ const pn=at2(A,k+1), RW=[pn[0]-pa[0],0,pn[1]-pa[1]]; glows.push({x:pa[0],y:pr[1]+1.15,z:pa[1],rx:RW[0],ry:0,rz:RW[2],ax:pb[0]-pa[0],ay:pr[3]-pr[1],az:pb[1]-pa[1],s:lo?2.4:2.0,r:FL[0],g:FL[1],b:FL[2],k:1,a:-(0.55+0.2*R3()),p:R3()}); } } }); }
  /* package 11: the smoke of the opening show and the dust of the race hanging under the roof (over an open bowl: at the rim): thin, bluish, lighter near a lamp bank; every puff turns and breathes slowly (the sprite shader) */
  { const SM=lin("#9aa8c4"), nP=lo?5:10, R2=rngf(5157), top=roofInfo?PR.cap[3]+6:PR.cap[3]-12, kS=roofInfo?1:0.35;   /* (an open bowl: the smoke stays in the bowl, below the rim, thinner: it was a grey film over the sky) */
    for(let k=0;k<nP;k++){ const an=(k+0.2+R2()*0.6)*Math.PI*2/nP, rr=0.25+0.6*R2(), x=cx+Math.cos(an)*(W/2+20)*rr, z=cz+Math.sin(an)*(D/2+20)*rr, y=top-4-R2()*12, sz=38+R2()*34;
      let nr=0; for(const b of lampBanks){ const d=Math.hypot(b.x-x,b.y-y,b.z-z); nr=Math.max(nr,1-d/55); }
      glows.push({x:x,y:y,z:z,s:sz,r:SM[0],g:SM[1],b:SM[2],k:3,a:(0.011+0.012*nr)*(lo?0.6:0.8)*kS,p:R2()}); } }
  /* package 11: over an open bowl the smoke of the opening show drifts above the rim, thin and bluish, lighter where it passes a lamp: the night sky was one flat colour over a fifth of the picture */
  if(!roofInfo&&!dome){ const SK=lin("#8e9cba"), R6=rngf(6161), nQ=lo?7:12;
    for(let k=0;k<nQ;k++){ const an=(k+R6()*0.8)*Math.PI*2/nQ, rr=0.35+0.55*R6(), x=cx+Math.cos(an)*(W/2+30)*rr, z=cz+Math.sin(an)*(D/2+30)*rr, y=PR.cap[3]+6+R6()*22, sz=70+R6()*60;
      let nr=0; for(const b of lampBanks){ const d=Math.hypot(b.x-x,b.y-y,b.z-z); nr=Math.max(nr,1-d/80); }
      glows.push({x:x,y:y,z:z,s:sz,r:SK[0],g:SK[1],b:SK[2],k:3,a:(0.006+0.014*nr)*(BLM?0.25:0.6),p:R6()}); } }
  /* package 11, review 6: the glass end shows the floodlights across the hall as a mirror does: the mirror image of every bank, drawn on the glass where the line from the eye to the image
     meets it (kind 7 of the glows' shader), so it moves as the camera moves and is seen only in the glass. (Review 5's row of fixed soft spots read as grey orbs with no lamp to them.) The glass's
     plane: the chord in front of the end's curve (uGl: a point and the normal toward the hall; uGl2: half its width, the glass's top) */
  if(WIN&&kind.view==="window"){ const LGl=LV(PR.rim[0]-1.0), pts=[]; let hx=0,hz=0; for(let i=0;i<segs;i++){ hx+=LGl.X[i]/segs; hz+=LGl.Z[i]/segs; if(gone(i/segs)) pts.push([LGl.X[i],LGl.Z[i]]); }
    if(pts.length>1){ let gx=0,gz=0; pts.forEach(p=>{ gx+=p[0]/pts.length; gz+=p[1]/pts.length; }); let nx=hx-gx, nz=hz-gz; const nl=Math.hypot(nx,nz)||1; nx/=nl; nz/=nl; let dm=0, hw=0;
      pts.forEach(p=>{ dm=Math.max(dm,(p[0]-gx)*nx+(p[1]-gz)*nz); hw=Math.max(hw,Math.abs((p[1]-gz)*nx-(p[0]-gx)*nz)); });
      U.uGl.value.set(gx+nx*(dm+0.6),gz+nz*(dm+0.6),nx,nz); U.uGl2.value.set(hw,PR.roof[3]+(roofInfo?3:0),1,0);
      lampBanks.forEach(b=>glows.push({x:b.x,y:b.y,z:b.z,s:b.w*1.2,r:LC[0],g:LC[1],b:LC[2],k:7,a:BLM?0.09:0.30})); } }   /* (a small hot core: a reflected lamp, not a soft spot) */
  const sheet=glowBake(), gm=glowSprites(sheet,glows,U); gm.name="mx-glows"; root.add(gm); ctx.glowMesh=gm;
  /* ---- the roof of a dome ---- */
  /* (the old black dome is gone: every closed building has its own roof above) */
  /* ---- LIGHT SHAFTS (milestone 2; the tiers with q.post.shafts, and only while the ladder keeps q.live.post.shafts): a beam of light through the haze from every tower
     bank toward the floor, STATIC like real floodlights (the old cones swept like searchlights and faded out right at the bank, so a broadcast frame never showed them).
     Brightest near the bank, fading along its length, soft edges (brighter where the view crosses the beam's core), a slow drift of dust in it; it ends in the air
     well above the floor (no hard line where a cone would cut the dirt). Additive, no depth write, never fogged, ONE draw call. (The colour is NOT premultiplied:
     three.js' additive blending multiplies by the alpha itself, src * a + dst; the old cones wrote col * a and so added col * a * a, about 0.5% of white: invisible.) ---- */
  let shafts=null;
  if(q.oldShafts&&hazeOn&&!dome&&banks.length){
    const g=new THREE.CylinderGeometry(0.42,1,1,16,1,true); g.translate(0,-0.5,0);   /* (the first try: 4 m at the bank, 26 m wide at the end: the cones overlapped into flat wedges of light over the stands) */
    const mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,fog:false,uniforms:{col:{value:new THREE.Vector3(1.0,0.92,0.78)},uTime:U.uTime,uI:{value:q.shaftI!=null?q.shaftI:0.065}},
      vertexShader:"attribute float aPh; varying float vU; varying float vE; varying float vPh; varying float vD; void main(){ vU=-position.y; vPh=aPh; vec4 mv=modelViewMatrix*instanceMatrix*vec4(position,1.0); vec3 n=normalize(mat3(modelViewMatrix*instanceMatrix)*normal); vE=abs(dot(n,normalize(-mv.xyz))); vD=-mv.z; gl_Position=projectionMatrix*mv; }",
      fragmentShader:"uniform vec3 col; uniform float uTime; uniform float uI; varying float vU; varying float vE; varying float vPh; varying float vD; void main(){ float u=clamp(vU,0.0,1.0); float a=uI*pow(1.0-u,1.5)*smoothstep(0.0,0.04,u)*pow(clamp(vE,0.0,1.0),2.0)*smoothstep(14.0,40.0,vD)*(0.8+0.2*sin(u*19.0-uTime*0.35+vPh*6.0)); gl_FragColor=vec4(col,a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}"});
    const n=banks.length, m=new THREE.InstancedMesh(g,mat,n), M=new THREE.Matrix4(), Q=new THREE.Quaternion(), dn=new THREE.Vector3(0,-1,0), d=new THREE.Vector3(), sc=new THREE.Vector3(), ph=new Float32Array(n);
    banks.forEach((b,i)=>{ const ax=cx+((((i*37)%11)/11)-0.5)*W*0.55, az=cz+((((i*53)%7)/7)-0.5)*D*0.45; d.set(ax-b.c.x,-b.c.y,az-b.c.z); const len=d.length()*0.72; d.normalize(); Q.setFromUnitVectors(dn,d);
      const rb=b.w*0.85;   /* a beam: about the bank's size where it leaves, 11 m across at its end; a beam within 14-40 m of the lens fades out (no wash over the frame) */ sc.set(rb,len,rb); M.compose(b.c,Q,sc); m.setMatrixAt(i,M); ph[i]=(i*0.618)%1; });
    g.setAttribute("aPh",new THREE.InstancedBufferAttribute(ph,1)); m.instanceMatrix.needsUpdate=true; m.frustumCulled=false; m.renderOrder=6; m.name="mx-shafts"; root.add(m); shafts=m;
  }
  /* ---- the big video boards: the east and west ends and the far side, original graphics, plain text; the screens and their steel frames are ONE mesh on one texture (the canvas's last rows are white for the steel) ---- */
  const BH=272, V0=1-256/BH, bc=canvas(512,BH), bx=bc.getContext("2d"); bx.fillStyle="#ffffff"; bx.fillRect(0,256,512,BH-256);
  const bt2=tex(bc,false), board={lap:0,len:0,num:null,T:null,sec:-1,dirty:true,title:String(look.city||"").toUpperCase()||null,old:OLDY}; bt2.userData.live=1; crispMark(bt2);   /* (redrawn while racing: r3d-quality.js fitTextures leaves it; on LITE its copy was never redrawn: the clock stood still) */   /* (the crowd's package: the round's city on top; the old seasons an amber bulb board) */
  const BDK={small:[11,5.2,[1.9,1.38,0.62]],mid:[18,8,[1.75,1.7,1.55]],big:[26,11.2,[1.7,1.7,1.7]],hung:[22,10,[1.7,1.7,1.7]],halo:[26,11.2,[1.7,1.7,1.7]]}[OLDY&&kind.board!=="small"?"big":kind.board]||[26,11.2,[1.7,1.7,1.7]], bw2=BDK[0], bh2=BDK[1], BT=BDK[2], tb=bands[bands.length-1].pr, MBd=Mesher(), parts2=[], solid=g=>{ const uv=g.attributes.uv; for(let i=0;i<uv.count;i++) uv.setXY(i,0.5,0.015); return g; };
  const HUNG=!OLDY&&(kind.board==="hung"||kind.board==="halo")||kind.board==="gondola";   /* (the crowd's package: a board over the floor; the ends keep theirs only under a hung cube) */
  (OLDY&&kind.board!=="gondola"?[Math.floor(segs/2)]:kind.board==="corner"?[0.125,0.375,0.625,0.875].map(f=>Math.floor(segs*f)):kind.board==="hung"&&!OLDY?[0,Math.floor(segs/2)]:HUNG?[]:[0,Math.floor(segs/2),Math.floor(segs*0.75)]).forEach((i,bi)=>{   /* (the old seasons: one scoreboard of bulbs over the far side; MetLife: one in every corner) */ const p=ring.pts[i]; let dd=tb[0]+(tb[2]-tb[0])*0.36, yc=tb[1]+(tb[3]-tb[1])*0.36+bh2/2+2.6, bwS=bw2;
    if(gone&&gone(i/segs)){ if(kind.keep) return; dd=PR.low1[2]+4; yc=PR.low1[3]+bh2/2+3.5; bwS=bw2*1.15; }   /* (a ballpark's scoreboard stands over the outfield seats) */
    const qx=p.x+p.nx*dd, qz=p.z+p.nz*dd, tx=-p.nz, tz=p.nx; if(bi<3){ U.uBd.value[bi].set(qx,yc,qz,bwS/2+0.7); U.uBn.value[bi].set(p.nx,p.nz,bh2/2+0.7,1); }   /* (review 6: for the glows' shader) */
    const a=[qx-tx*bwS/2,yc-bh2/2,qz-tz*bwS/2], b=[qx+tx*bwS/2,yc-bh2/2,qz+tz*bwS/2], c=[qx-tx*bwS/2,yc+bh2/2,qz-tz*bwS/2], d2=[qx+tx*bwS/2,yc+bh2/2,qz+tz*bwS/2];
    const v0=MBd.vert(a[0],a[1],a[2],0,V0,BT[0],BT[1],BT[2]), v1=MBd.vert(b[0],b[1],b[2],1,V0,BT[0],BT[1],BT[2]), v2=MBd.vert(c[0],c[1],c[2],0,1,BT[0],BT[1],BT[2]), v3=MBd.vert(d2[0],d2[1],d2[2],1,1,BT[0],BT[1],BT[2]); MBd.quad(v0,v1,v2,v3);
    const fr=xf(solid(paint(new THREE.BoxGeometry(bwS+1.4,bh2+1.4,0.9),steel)),0,0,0); const Mf=new THREE.Matrix4().makeBasis(new THREE.Vector3(tx,0,tz),new THREE.Vector3(0,1,0),new THREE.Vector3(-p.nx,0,-p.nz)); Mf.setPosition(qx+p.nx*0.65,yc,qz+p.nz*0.65); fr.applyMatrix4(Mf); parts2.push(fr);
    for(const s2 of [-1,1]){ const post=xf(solid(paint(new THREE.BoxGeometry(0.8,8,0.8),steel)),qx+tx*s2*(bwS/2-1.2)+p.nx*0.6,yc-bh2/2-3.2,qz+tz*s2*(bwS/2-1.2)+p.nz*0.6); parts2.push(post); }
  });
  /* the crowd's package: the boards over the floor, on the same picture and in the same mesh (no draw more): a cube of four screens hung from the roof (Arlington, Indianapolis), the Superdome's
     gondola (to 2005), Atlanta's halo (one ring of screen round the eye of the roof, seen from every seat). They hang well over the highest camera of the game (the stands' rail, 4.6 m over the seats) */
  if(HUNG){ const rh=kind.rh||14, yb=Math.max(24,PR.roof[3]*0.62), yTop=PR.roof[3]+rh*0.85, k=BT[0]*1.05;
    const face=(px,pz,fx,fz,w,h,yc,u0,u1)=>{ const tx=fz, tz=-fx, a=MBd.vert(px-tx*w/2,yc-h/2,pz-tz*w/2,u0,V0,k,k,k), b=MBd.vert(px+tx*w/2,yc-h/2,pz+tz*w/2,u1,V0,k,k,k), c=MBd.vert(px-tx*w/2,yc+h/2,pz-tz*w/2,u0,1,k,k,k), d=MBd.vert(px+tx*w/2,yc+h/2,pz+tz*w/2,u1,1,k,k,k); MBd.quad(a,b,c,d); };
    const cable=(x,y0,z,y1)=>parts2.push(xf(solid(paint(new THREE.BoxGeometry(0.18,y1-y0,0.18),plate)),x,(y0+y1)/2,z));
    if(kind.board==="halo"){ bt2.wrapS=THREE.RepeatWrapping; const rx=W*0.30, rz=D*0.38, h=11, yc=yb+h/2, N=lo?32:48, per=Math.PI*(rx+rz), reps=Math.max(4,Math.round(per/(h*2)));
      for(let j=0;j<N;j++){ const a0=j/N*Math.PI*2, a1=(j+1)/N*Math.PI*2, p0=[cx+Math.cos(a0)*rx,cz+Math.sin(a0)*rz], p1=[cx+Math.cos(a1)*rx,cz+Math.sin(a1)*rz], u0=j/N*reps, u1=(j+1)/N*reps;   /* (the screen faces in: a fan sees the far side of the ring across the floor) */
        const v0=MBd.vert(p0[0],yb,p0[1],u0,V0,k,k,k), v1=MBd.vert(p1[0],yb,p1[1],u1,V0,k,k,k), v2=MBd.vert(p0[0],yb+h,p0[1],u0,1,k,k,k), v3=MBd.vert(p1[0],yb+h,p1[1],u1,1,k,k,k); MBd.quad(v0,v1,v2,v3);
        const q0=[cx+Math.cos(a0)*(rx+1.2),cz+Math.sin(a0)*(rz+1.2)], q1=[cx+Math.cos(a1)*(rx+1.2),cz+Math.sin(a1)*(rz+1.2)], s0=MBd.vert(q0[0],yb-0.6,q0[1],0.5,0.015,steel[0],steel[1],steel[2]), s1=MBd.vert(q1[0],yb-0.6,q1[1],0.5,0.015,steel[0],steel[1],steel[2]), s2=MBd.vert(q0[0],yb+h+0.6,q0[1],0.5,0.015,steel[0],steel[1],steel[2]), s3=MBd.vert(q1[0],yb+h+0.6,q1[1],0.5,0.015,steel[0],steel[1],steel[2]); MBd.quad(s0,s1,s2,s3);   /* (its back: steel) */
        if(j%(N/8)===0) cable(p0[0],yb+h,p0[1],yTop); } }
    else { const gon=kind.board==="gondola", w=gon?Math.min(15,Math.max(10,W*0.10)):Math.min(48,Math.max(26,W*0.34)), h=gon?w*0.62:w*0.40, w2=gon?w*0.86:h*1.05, yc=yb+h/2;
      face(cx,cz+w2/2,0,1,w,h,yc,0,1); face(cx,cz-w2/2,0,-1,w,h,yc,0,1); face(cx+w/2,cz,1,0,w2,h,yc,0,1); face(cx-w/2,cz,-1,0,w2,h,yc,0,1);
      parts2.push(xf(solid(paint(new THREE.BoxGeometry(w-0.2,h+(gon?3.2:1.2),w2-0.2),plate)),cx,yc+(gon?0.6:0),cz));   /* (the body: a dark rim round the screens; the gondola's deep, with its catwalk) */
      for(const sx of [-1,1]) for(const sz of [-1,1]) cable(cx+sx*(w/2-1.5),yc+h/2,cz+sz*(w2/2-1.2),yTop); } }
  root.add(new THREE.Mesh(merge([MBd.geo(),solid(lamps)].concat(parts2)),new THREE.MeshBasicMaterial({map:bt2,vertexColors:true,side:THREE.DoubleSide,fog:false})));
  if(WIN&&kind.view==="window"){ const MG=Mesher(), gT=glassTex(THREE,{canvas:canvas,hi:BLM}), gy1=PR.roof[3]+(roofInfo?3:0); loft(MG,LV,segs,[PR.rim[0]-1.0,0.0,PR.rim[0]-1.0,gy1],1,(t,r,Uu,o)=>{ o.u=Uu/16; o.v=t*gy1/16; o.r=o.g=o.b=1; });
    const gg=cutGeo(MG.geo(),rf=>!gone(rf),-1e9), gmM=new THREE.MeshBasicMaterial({map:gT,color:lo?0xa6a6a6:0x9a9ca4,transparent:true,depthWrite:BLM,side:THREE.DoubleSide,fog:false}), SH=lin("#3a4256"), gN=(U.uGl.value.z||U.uGl.value.w)?[U.uGl.value.z,U.uGl.value.w]:[0,1];
    const uGN={value:new THREE.Vector3(gN[0],0,gN[1])}, uSh={value:new THREE.Vector3(SH[0]*2,SH[1]*2,SH[2]*2)}; gmM.userData.uSh=uSh;
    gmM.onBeforeCompile=sh=>{ sh.uniforms.uGN=uGN; sh.uniforms.uSh=uSh;
      sh.vertexShader=sh.vertexShader.replace("#include <common>","#include <common>\nuniform vec3 uGN; varying vec3 vGw; varying vec3 vGn;").replace("#include <project_vertex>","#include <project_vertex>\n vGw=(modelMatrix*vec4(transformed,1.0)).xyz; vGn=normalize(mat3(modelMatrix)*uGN);");
      sh.fragmentShader=sh.fragmentShader.replace("#include <common>","#include <common>\nuniform vec3 uSh; varying vec3 vGw; varying vec3 vGn;").replace("#include <opaque_fragment>","{ float gf=0.04+0.96*pow(1.0-abs(dot(normalize(cameraPosition-vGw),vGn)),3.0); outgoingLight+=uSh*gf; diffuseColor.a=max(diffuseColor.a,gf*0.8); }\n#include <opaque_fragment>"); };
    gmM.customProgramCacheKey=()=>"mx-glass-sheen";   /* (review 6: glass is a mirror at a glancing look: seen from the side the end takes the hall's blue-grey light (4 % face on, a softened Schlick toward a glancing look), where it was a black slab, a hole in the building) */
    const gm=new THREE.Mesh(gg,gmM);   /* (review 2: the glass and its stripes outshone everything above the floor: a third darker, the city behind it keeps its lights) */ gm.name="mx-glass"; gm.renderOrder=-4; gm.frustumCulled=false; root.add(gm); }   /* (the glass wall of the open end) */
  if(WIN&&!kind.keep) viewParts(THREE,root,{kind:kind,win:WIN,ring:ring,cx:cx,cz:cz,segs:segs,util:{canvas:canvas},lo:lo,floorX:W/2,floorZ:D/2});   /* (what stands behind the open side: r3d-stadium-view.js) */
  const redraw=()=>{ drawBoard(bx,512,256,board); bt2.needsUpdate=true; board.dirty=false; };
  ctx.screen=function(lap,len,num){ board.lap=lap|0; board.len=len|0; if(num!=null) board.num=num; if(!lap) board.T=null; board.dirty=true; redraw(); };
  ctx.screenFmt=function(tm){ board.tm=tm&&tm.fmt&&tm.fmt.min>0?tm:null; redraw(); };   /* (the tester: a race on the clock, "3 min + 1 lap": the board said "5 laps", a guess) */
  ctx.screen(0,0,null);
  /* the night sky and the haze of a big night */
  if(lo){ ctx.sky(0x030407,0x090c14,0x1b1e28); ctx.fog(0x1a2a48,12,720); CR.uFogK.value=1.0;   /* (sky team, reviews 3 and 4: "the far stands as sharp as the riders": the same dark air nearer, 18 to 26 parts in 100 at 100 to 150 m, and the crowd takes it whole: softer at the back, never lighter) */   /* (package 11: the air lifts black to about 0.05 at the far wall, with a blue cast; it was 0.07-0.10 and grey. After the lead's new film curve the look lays
     its own air over the upper half (+0.05): with this fog at #34508a the roof read 0.11 between the lamps, 0.03-0.08 asked) */ }   /* (number 30 C: the night over a lit stadium is black, not navy; the air inside is full of light and dust: what is far is paler and softer. On the Fire TV's tier the fog is the only haze there is) */
  else { ctx.sky(0x04060e,0x101838,0x26253f); ctx.fog(0x141a2e,140,600); }
  /* per frame: the clock of the shaders, the ribbon's scroll, the board's clock */
  function frame(dt,tw,cam,T,lap,len,num,RST,Li,done){
    CR.frame(dt,tw,T,lap,len,RST,Li,done); U.uTime.value=tw%3600; if(!OLDY) rt.offset.x=(tw*0.011)%1;
    if(ctx.exitDark){ const p=cam&&cam.position, dx=p?p.x-EX.gate.x:0, dz=p?p.z-EX.gate.z:0; ctx.exitDark.visible=!!done&&dx*dx+dz*dz<4900; }   /* (only when somebody can ride in, after the flag; from further off nobody sees into the tunnel) */
    if(shafts){ const lp=q.live&&q.live.post; shafts.visible=!lp||lp.shafts!==false; }
    if(len!=null){ let ch=false; if(len!==board.len){ board.len=len|0; ch=true; } if(lap!=null&&lap!==board.lap){ board.lap=lap|0; ch=true; } if(num!=null&&num!==board.num){ board.num=num; ch=true; }
      if(T!=null&&lap>0){ const s=Math.floor(T); if(s!==board.sec){ board.sec=s; board.T=T; ch=true; } } else if(board.T!=null&&!(lap>0)){ board.T=null; ch=true; }
      if(ch) redraw(); }
  }
  culture(THREE,root,{look:look,ring:ring,cx:cx,cz:cz,segs:segs,lo:lo,crowd:crowdObjs,PR:PR,C:C,gone:gone,EX:EX,LV:LV,light:lightAt});   /* (number 29) */
  return {cx:cx,cz:cz,frame:frame,board:board,bowlY:bowlY,signs:signs};
}
