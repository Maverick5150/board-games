/* MOTOCROSS WAR 3D — THE PHONE'S PIECES (number 33; owner: the phone's picture). What only a strong graphics chip pays for, built here and nowhere else, each piece with its own switch so the
   ladder (r3d-quality.js, PCUTS) can take it away one at a time:
     crumbs   the dirt close to the lens: ~2700 crumbs of 1 to 4 cm and ~900 clods up to a fist and a half along the driving lines of the track, each lit on one side and shadowed on the other
              (a real shadow map receives them), so the ground has depth where the camera looks down at it. They live on a ring of rows that follows the camera along the track: only the rows
              that just came into reach are worked out each frame (a few dozen crumbs), nothing is allocated per frame.
     blades   outdoors: ~1300 tufts of grass blades and weeds along both edges of the track, in the same ring.
     puddles  after rain (look.wet > 0; ?wet=1 for a test): flat dark water in the low places of the track that mirrors the sky and the lamps (the scene's environment map), up to 40 in the ring.
   casters  the tuff blocks and hay bales beside the track throw their shadows too (and receive the riders').
   createPhoneGfx({scene, world, C, Course, look}) -> PG   PG.apply(pieces) (live.pieces of r3d-quality.js), PG.frame(cam), PG.cost() -> {tris, calls, shadowTris}, PG.dispose().
   Everything is made from the course's own numbers with a fixed hash: the same crumbs lie in the same places in every race; the race model is never touched (Math.random is not used). */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
import {SOIL} from "./r3d-track.js";
import {lumpTones,lumpSoil} from "./r3d-dirt-light.js";   /* dirt team: outdoors the crumbs are the soil of the place */
const THREE=THREE_NS;

const DS=0.30, R=60, LC=45, LB=10;   /* row step (m), rows in the ring (about 23 m of track around the lens), crumb slots across, grass tufts a side */
const hash=(a,b,c)=>{ let h=(a*374761393+b*668265263+c*2147483647)|0; h=Math.imul(h^(h>>>13),1274126177); h^=h>>>16; return (h>>>0)/4294967296; };

/* (the normals are the sphere's own: a lumpy round crumb, not a cut stone) */
function crumbGeo(){ const g=new THREE.OctahedronGeometry(1,0), p=g.attributes.position; for(let i=0;i<p.count;i++){ const k=1+0.3*Math.sin(i*7.77+p.getY(i)*5.3); p.setXYZ(i,p.getX(i)*k,p.getY(i)*k*0.66,p.getZ(i)*k); } return g; }
function clodGeo(){ const g=new THREE.IcosahedronGeometry(1,0), p=g.attributes.position; for(let i=0;i<p.count;i++){ const k=1+0.28*Math.sin(i*12.9898+p.getX(i)*7.1); p.setXYZ(i,p.getX(i)*k,p.getY(i)*k*0.72,p.getZ(i)*k); } return g; }
/* a tuft: three blades crossing, each two triangles bent in the middle; the colour runs from a dark root to a pale tip */
function tuftGeo(){
  const P=[], Cc=[], N=[]; const blades=[[0,0.34,0.9],[2.1,0.30,0.7],[4.2,0.26,1.0]];
  blades.forEach(b=>{ const a=b[0], w=b[1]*0.045, h=b[2]*0.34, ca=Math.cos(a), sa=Math.sin(a), bx=0.05*Math.cos(a*2.3), bz=0.05*Math.sin(a*2.3);
    const v=(x,y,z,t)=>{ P.push(x*ca-z*sa+bx*t*t,y,x*sa+z*ca+bz*t*t); const k=0.28+0.72*t; Cc.push(k*0.8,k,k*0.72); N.push(0,0.3,1); };
    v(-w,0,0,0); v(w,0,0,0); v(-w*0.7,h*0.55,0,0.55); v(w,0,0,0); v(w*0.7,h*0.55,0,0.55); v(-w*0.7,h*0.55,0,0.55); v(-w*0.7,h*0.55,0,0.55); v(w*0.7,h*0.55,0,0.55); v(0,h,0,1); });
  const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(P,3)); g.setAttribute("color",new THREE.Float32BufferAttribute(Cc,3)); g.setAttribute("normal",new THREE.Float32BufferAttribute(N,3)); return g;
}

export function createPhoneGfx(o){
  const scene=o.scene, world=o.world, C=o.C, Co=o.Course, look=o.look||{}, root=new THREE.Group(); root.name="mx-phonegfx";
  const outdoors=C.kind!=="stadium", S=SOIL[look.soil]||SOIL["stadium-dirt"];
  const hex=h=>new THREE.Color(h);
  const palette=lumpTones(look)||[hex(S[0]),hex(S[1]),hex(S[2])];
  const NA=R*LC, NB=R*(LC/3|0), NG=outdoors?R*LB*2:0;
  /* the crumbs and the clods: one material, vertex-lit by the scene's lights, shadows received */
  const mat=lumpSoil(new THREE.MeshStandardMaterial({color:0xffffff,roughness:0.95,metalness:0,envMapIntensity:outdoors?0.1:1}),look);
  const A=new THREE.InstancedMesh(crumbGeo(),mat,NA), B=new THREE.InstancedMesh(clodGeo(),mat,NB);
  A.name="mx-crumbs"; B.name="mx-clods"; [A,B].forEach(m=>{ m.frustumCulled=false; m.receiveShadow=true; m.castShadow=false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.count=0;
    m.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(m.instanceMatrix.count*3),3); m.instanceColor.setUsage(THREE.DynamicDrawUsage); root.add(m); });
  /* puddles: a flat disc of dark water per low place; the water is a physically based surface with almost no roughness, so the environment map (the sky, the lamps) shows in it at a low angle */
  let wet=+(look.wet||0), PU=null; try{ const q=new URLSearchParams(location.search).get("wet"); if(q!=null) wet=+q||0; }catch(e){}
  const NP=40, puC=new Float32Array(NP*5).fill(-1e9);
  if(wet>0){ const pm=new THREE.MeshPhysicalMaterial({color:0x17110d,roughness:0.035,metalness:0,envMapIntensity:1.6,clearcoat:1,clearcoatRoughness:0.03,transparent:true,opacity:0.94,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
    PU=new THREE.InstancedMesh(new THREE.CircleGeometry(1,14).rotateX(-Math.PI/2),pm,NP); PU.name="mx-puddles"; PU.frustumCulled=false; PU.receiveShadow=false; PU.count=0; PU.renderOrder=2; root.add(PU); PU.instanceMatrix.setUsage(THREE.DynamicDrawUsage); }
  let G=null;
  if(outdoors){
    const gm=new THREE.MeshLambertMaterial({color:0xffffff,vertexColors:true,side:THREE.DoubleSide});
    G=new THREE.InstancedMesh(tuftGeo(),gm,NG); G.name="mx-blades"; G.frustumCulled=false; G.receiveShadow=true; G.castShadow=false; G.instanceMatrix.setUsage(THREE.DynamicDrawUsage); G.count=0;
    G.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(NG*3),3); G.instanceColor.setUsage(THREE.DynamicDrawUsage); root.add(G);
  }
  scene.add(root);
  /* ---- the ring: R rows, each remembers which row of the track (an unwrapped integer) it holds ---- */
  const key=new Int32Array(R).fill(-2147483648), m4=new THREE.Matrix4(), q4=new THREE.Quaternion(), e4=new THREE.Euler(), v3=new THREE.Vector3(), s3=new THREE.Vector3(), col=new THREE.Color(), fo={};
  let dens=0, densG=0, shown=false, dirty=false, lastRow=1e9, L=C.L, hasStart=false;
  /* where the loose dirt lies: in patches (a slow wave along and across the track), and more of it on the walls of a rut and the lip of a berm (where the height changes across the track) than
     on the flat of the riding line; a mean of about one, so the count and the triangles stay what they were */
  const clump=(s,lat,y)=>{ const p=0.5+0.5*Math.sin(s*0.83+1.7*Math.sin(lat*0.61+s*0.21))*Math.sin(lat*1.37+0.9*Math.sin(s*0.47)), g=Math.abs(Co.ground(C,((s%L)+L)%L,lat+0.18)-y)+Math.abs(Co.ground(C,((s%L)+L)%L,lat-0.18)-y);
    return Math.min(2.2,0.25+1.25*p*p+9*g); };
  const rowFill=(rr,ix)=>{
    const sw=(((rr*DS)%L)+L)%L; Co.frame(C,sw,fo); const hw=fo.hw||4, th=fo.th, nx=-Math.sin(th), nz=Math.cos(th);
    for(let j=0;j<LC;j++){
      const k=ix*LC+j, h1=hash(rr,j,1), h2=hash(rr,j,2), h3=hash(rr,j,3), h4=hash(rr,j,4);
      const lat=((j+h1*0.9)/(LC-1)*2-1)*hw*1.0, s=sw+(h2-0.5)*DS, y=Co.ground(C,((s%L)+L)%L,lat), x=fo.x+nx*lat+Math.cos(th)*(h2-0.5)*DS, z=fo.z+nz*lat+Math.sin(th)*(h2-0.5)*DS;
      const sz=0.008+0.032*h3*h3*h3+0.004*h4;   /* 1 to 4 cm: crumbs, most of them the small ones */
      const live=h4<dens*clump(s,lat,y)?1:0; const sc=sz*live;
      e4.set(h1*6.28,h2*6.28,h3*6.28); q4.setFromEuler(e4); v3.set(x,y+sz*0.25,z); s3.set(sc*(0.8+h2*0.6),sc,sc*(0.8+h1*0.6)); m4.compose(v3,q4,s3); A.setMatrixAt(k,m4);
      const c=palette[(h3*2.99)|0], t=0.68+0.36*h1; col.setRGB(c.r*t,c.g*t,c.b*t); A.setColorAt(k,col);   /* (a shade darker than the ground they lie on: loose dirt, not pale gravel) */
      if(j%3===0){ const kb=ix*(LC/3|0)+(j/3|0), big=0.034+0.05*h2*h3,   /* clods 7 to 17 cm across: up to a fist and a half */ lb=((j+h4)/(LC-1)*2-1)*hw*0.95, yb=Co.ground(C,((sw%L)+L)%L,lb), live2=hash(rr,j,5)<dens*0.8*clump(sw,lb,yb)?1:0;
        e4.set(h3*6.28,h1*6.28,h4*6.28); q4.setFromEuler(e4); v3.set(fo.x+nx*lb,yb+big*0.35,fo.z+nz*lb); s3.set(big*live2,big*live2*(0.8+h2*0.4),big*live2); m4.compose(v3,q4,s3); B.setMatrixAt(kb,m4);
        const c2=palette[(h2*2.99)|0], t2=0.64+0.32*h4; col.setRGB(c2.r*t2,c2.g*t2,c2.b*t2); B.setColorAt(kb,col); }
    }
    if(PU){ const pj=((hash(rr,0,9)*LC)|0), ph=hash(rr,1,9);   /* at most one candidate a row, kept only where the dirt is a hollow (lower than 1.5 m before and behind) */
      if(ph<0.05*wet){ const lat=((pj+0.5)/LC*2-1)*hw*0.8, y0=Co.ground(C,sw,lat), ya=Co.ground(C,((sw-1.5)%L+L)%L,lat), yb=Co.ground(C,((sw+1.5)%L+L)%L,lat);
        const slot=ix%NP; if(y0<ya-0.025&&y0<yb-0.025){ const r=0.5+1.1*hash(rr,2,9); e4.set(0,hash(rr,3,9)*6.28,0); q4.setFromEuler(e4); v3.set(fo.x+nx*lat,y0+0.012,fo.z+nz*lat); s3.set(r*1.5,1,r); m4.compose(v3,q4,s3); PU.setMatrixAt(slot,m4); puC[slot*5]=rr; } else { m4.makeScale(0,0,0); PU.setMatrixAt(slot,m4); puC[slot*5]=-1e9; } } else { const slot=ix%NP; if(puC[slot*5]!==-1e9){ m4.makeScale(0,0,0); PU.setMatrixAt(slot,m4); puC[slot*5]=-1e9; } } }
    if(G){ for(let side=0;side<2;side++) for(let j=0;j<LB;j++){
      const k=(ix*2+side)*LB+j, h1=hash(rr,j+40,side+7), h2=hash(rr,j+50,side+9), h3=hash(rr,j+60,side+11), lat=(side?-1:1)*(hw+0.25+h1*3.2+h2*0.4), y=Co.ground(C,sw,Math.max(-hw*1.06,Math.min(hw*1.06,lat)))*1;
      const gy=(world&&world.ctx&&world.ctx.hf)?world.ctx.hf(fo.x+nx*lat,fo.z+nz*lat):y, live=hash(rr,j+70,side)<densG?1:0, sc=(0.7+h3*0.9)*live;
      e4.set(0,h2*6.28,0); q4.setFromEuler(e4); v3.set(fo.x+nx*lat,gy-0.02,fo.z+nz*lat); s3.set(sc,sc*(0.42+h1*0.38),sc); m4.compose(v3,q4,s3); G.setMatrixAt(k,m4);
      const gcol=h3<0.2?[0.24,0.20,0.115]:h3<0.6?[0.115,0.140,0.064]:[0.082,0.112,0.053];   /* (the PS5 look: trodden, dull, ankle high; it stood like light green spears) */ col.setRGB(gcol[0]*(0.7+h1*0.6),gcol[1]*(0.7+h1*0.6),gcol[2]*(0.7+h1*0.6)); G.setColorAt(k,col); } }
  };
  /* where on the loop is the lens (a sample every 2 m: ~800 distance tests; once a frame) */
  const stp=Math.max(1,Math.round(2/C.ds));
  function project(x,z,out){ let best=1e18,bi=0; for(let i=0;i<C.N;i+=stp){ const dx=C.x[i]-x,dz=C.z[i]-z,d=dx*dx+dz*dz; if(d<best){ best=d; bi=i; } }
    for(let i=bi-stp;i<=bi+stp;i++){ const j=((i%C.N)+C.N)%C.N, dx=C.x[j]-x,dz=C.z[j]-z,d=dx*dx+dz*dz; if(d<best){ best=d; bi=j; } } out.s=bi*C.ds; out.d=Math.sqrt(best)-C.hw[bi]; return out; }
  const pr={s:0,d:0};
  const PG={root:root,tris:0};
  PG.apply=function(p){
    p=p||{}; const d=Math.max(0,Math.min(1,p.crumbs||0)), g=Math.max(0,Math.min(1,p.blades||0));
    if(Math.abs(d-dens)>1e-3||Math.abs(g-densG)>1e-3){ dens=d; densG=g; key.fill(-2147483648); lastRow=1e9; }
    if(PU) PU.count=(p.puddles&&wet>0)?NP:0; root.visible=dens>0||densG>0||!!(PU&&PU.count); A.count=dens>0?NA:0; B.count=dens>0?NB:0; if(G) G.count=densG>0?NG:0;
    PG.casters(!!p.casters);
  };
  /* once a frame, after the camera moved */
  PG.frame=function(cam){
    castFrame();
    if(!root.visible) return; project(cam.position.x,cam.position.z,pr);
    if(pr.d>16||cam.position.y-Co.ground(C,pr.s,0)>30){ if(shown){ A.visible=B.visible=false; if(G) G.visible=false; shown=false; } return; }   /* a camera far from the dirt: nothing to show */
    if(!shown){ A.visible=B.visible=true; if(G) G.visible=true; shown=true; }
    const rc=Math.floor(pr.s/DS); if(rc===lastRow) return; lastRow=rc; let n=0;
    for(let rr=rc-(R>>1);rr<rc+(R>>1);rr++){ const ix=((rr%R)+R)%R; if(key[ix]!==rr){ key[ix]=rr; rowFill(rr,ix); n++; } }
    if(n){ if(PU) PU.instanceMatrix.needsUpdate=true; A.instanceMatrix.needsUpdate=true; B.instanceMatrix.needsUpdate=true; A.instanceColor.needsUpdate=true; B.instanceColor.needsUpdate=true; if(G){ G.instanceMatrix.needsUpdate=true; G.instanceColor.needsUpdate=true; } }
  };
  /* the blocks and bales beside the track throw shadows (and take the riders'): only the ones the key light's shadow box holds this frame, through a proxy that is drawn
     in the shadow pass alone (its instance count is 0 while the picture itself is drawn: three.js then draws and counts nothing). A stadium's 322 blocks were 35k triangles
     in every shadow map, most of them outside it. */
  let casters=null, castOn=false, sunL=null; const PX=[], castRoot=new THREE.Group(), cM=new THREE.Matrix4(), cX=new THREE.Vector3(), cY=new THREE.Vector3(), cZ=new THREE.Vector3(), UPV=new THREE.Vector3(0,1,0);
  castRoot.name="mx-phonegfx-casters"; scene.add(castRoot);
  function hideInPicture(){ this.userData.n=this.count; this.count=0; }
  function showAgain(){ this.count=this.userData.n; }
  function proxyOf(m){
    const p=new THREE.InstancedMesh(m.geometry,new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false}),Math.max(1,m.count));
    p.name=m.name+"-shadow"; p.castShadow=true; p.receiveShadow=false; p.frustumCulled=false; p.count=0; p.visible=false; p.userData.src=m; p.userData.n=0; p.userData.sig=-1;
    p.onBeforeRender=hideInPicture; p.onAfterRender=showAgain; castRoot.add(p); return p;
  }
  function castFrame(){
    if(!castOn||!PX.length) return;
    if(!sunL){ scene.traverse(o=>{ if(!sunL&&o.isDirectionalLight&&o.castShadow) sunL=o; }); if(!sunL) return; }
    const sc=sunL.shadow.camera, hx=Math.max(Math.abs(sc.left),Math.abs(sc.right))*1.2+3, hy=Math.max(Math.abs(sc.top),Math.abs(sc.bottom))*1.2+3, T=sunL.target.position;
    cZ.subVectors(sunL.position,T); if(cZ.lengthSq()<1e-8) return; cZ.normalize(); cX.crossVectors(UPV,cZ); if(cX.lengthSq()<1e-8) cX.set(1,0,0); cX.normalize(); cY.crossVectors(cZ,cX);
    for(let j=0;j<PX.length;j++){ const p=PX[j], src=p.userData.src, n=Math.min(src.count,p.instanceMatrix.count); let k=0, sig=7;
      for(let pass=0;pass<2;pass++){   /* (first which ones; the matrices are written only when the set changed) */
        if(pass===1){ if(sig===p.userData.sig&&k===p.userData.n) break; p.userData.sig=sig; k=0; }
        for(let i=0;i<n;i++){ src.getMatrixAt(i,cM); cM.premultiply(src.matrixWorld); const e=cM.elements, x=e[12]-T.x, y=e[13]-T.y, z=e[14]-T.z;
          if(Math.abs(x*cX.x+y*cX.y+z*cX.z)<hx&&Math.abs(x*cY.x+y*cY.y+z*cY.z)<hy){ if(pass===1) p.setMatrixAt(k,cM); else sig=(sig*31+i)|0; k++; } }
        if(pass===1){ p.count=k; p.userData.n=k; p.instanceMatrix.needsUpdate=true; } } }
  }
  PG.casters=function(on){
    if(!casters){ casters=[]; if(world&&world.root) world.root.traverse(m=>{ if(m.isInstancedMesh&&(m.name==="mx-blocks"||m.name==="mx-bales")) casters.push(m); }); casters.forEach(m=>{ m.updateWorldMatrix(true,false); PX.push(proxyOf(m)); }); }
    if(on===castOn) return; castOn=on; casters.forEach(m=>{ m.castShadow=false; m.receiveShadow=on; }); PX.forEach(p=>{ p.visible=on; if(!on){ p.count=0; p.userData.n=0; p.userData.sig=-1; } });
  };
  PG.cost=function(){ const t=m=>{ const g=m.geometry; return (g.index?g.index.count:g.attributes.position.count)/3*(m.count|0); };
    const own=Math.round((A.count?t(A)*dens:0)+(B.count?t(B)*dens*0.8:0)+(G&&G.count?t(G)*densG:0)), sh=castOn?PX.reduce((a,m)=>a+t(m),0):0;
    return {tris:own,calls:(A.count?1:0)+(B.count?1:0)+(G&&G.count?1:0),shadowTris:sh,casters:castOn?casters.length:0,crumbs:A.count?NA*dens|0:0,clods:B.count?NB*dens*0.8|0:0,tufts:G&&G.count?NG*densG|0:0,puddles:PU&&PU.count?puC.reduce((a,v,i)=>a+((i%5===0&&v>-1e8)?1:0),0):0}; };
  PG.dispose=function(){ scene.remove(root); root.traverse(m=>{ if(m.geometry) m.geometry.dispose(); if(m.material) m.material.dispose(); }); PG.casters(false); scene.remove(castRoot); PX.forEach(p=>{ p.material.dispose(); p.dispose&&p.dispose(); }); };   /* (a proxy shares its block's geometry: that stays) */
  return PG;
}
