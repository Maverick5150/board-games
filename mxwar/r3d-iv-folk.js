/* MOTOCROSS WAR 3D - THE PEOPLE OF THE INTERVIEW STAGE (E3, 2026-12-27). View only. ES module (three.js r160), nothing allocated in a frame.
   A whole little person for the stage (the reporter, a mechanic, the fans at the fence): a skinned figure of 14 bones and about 600 triangles, ONE draw call, in the game's own look (plain cloth, nobody real, no logo, no invented face for a real rider: these are
   made-up people seen from behind or in profile). He faces +x, y is up, z is his right. Rest pose: arms and legs hang straight down.
     makePerson(o) -> P {root, mesh, look(x,y,z), arm(side, x,y,z, pole), armRest(side, f), body(lean, twist, sway), legs(swing, stride, crouch), walk(phase, speed), place(x, y, z, heading)}
       o = {h (m), skin [r,g,b], jacket, trousers, shoes, hair, hairStyle "short"|"long"|"bun"|"none", cap (colour) | null, mic (the reporter's plain black microphone with a cube head), phone (a raised phone), bottle, build}
     makeStatic() -> a builder for the set's boxes and poles (ONE draw call): b.box(cx,cy,cz, sx,sy,sz, colour, rotY), b.cyl(...), b.mesh()
     makeBlobs(n) -> n soft shadow discs in one draw call: blobs.set(i, x, y, z, r, a), blobs.mesh */
import * as THREE from "../ui/vendor/three-0.160.0.module.min.js";
const PI=Math.PI;
const col=(hex)=>{ const c=new THREE.Color(); if(typeof hex==="number") c.setHex(hex); else if(Array.isArray(hex)) c.setRGB(hex[0],hex[1],hex[2]); else c.set(hex); return c; };
const _m=new THREE.Matrix4(), _q=new THREE.Quaternion(), _e=new THREE.Euler(), _v=new THREE.Vector3(), _s=new THREE.Vector3(), _d=new THREE.Vector3(), _a=new THREE.Vector3(), _b=new THREE.Vector3(), _c=new THREE.Vector3(), _q2=new THREE.Quaternion();
const DOWN=new THREE.Vector3(0,-1,0);
/* ---------------- a builder that merges parts into one geometry (positions, normals, colours, bones) ---------------- */
function Builder(){ this.pos=[]; this.nor=[]; this.col=[]; this.idx=[]; this.si=[]; this.sw=[]; this.n=0; }
Builder.prototype.add=function(geo,mat,colour,bone){ const g=geo.index?geo:geo.toNonIndexed(); const p=g.attributes.position, nrm=g.attributes.normal, c=col(colour), nm=new THREE.Matrix3().getNormalMatrix(mat);
  for(let i=0;i<p.count;i++){ _v.fromBufferAttribute(p,i).applyMatrix4(mat); this.pos.push(_v.x,_v.y,_v.z); _a.fromBufferAttribute(nrm,i).applyMatrix3(nm).normalize(); this.nor.push(_a.x,_a.y,_a.z); this.col.push(c.r,c.g,c.b); this.si.push(bone|0,0,0,0); this.sw.push(1,0,0,0); }
  if(g.index){ const ix=g.index; for(let i=0;i<ix.count;i++) this.idx.push(ix.getX(i)+this.n); } else { for(let i=0;i<p.count;i++) this.idx.push(this.n+i); }
  this.n+=p.count; geo.dispose(); if(g!==geo) g.dispose(); return this; };
Builder.prototype.geometry=function(skin){ const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(this.pos,3)); g.setAttribute("normal",new THREE.Float32BufferAttribute(this.nor,3)); g.setAttribute("color",new THREE.Float32BufferAttribute(this.col,3));
  if(skin){ g.setAttribute("skinIndex",new THREE.Uint16BufferAttribute(this.si,4)); g.setAttribute("skinWeight",new THREE.Float32BufferAttribute(this.sw,4)); } g.setIndex(this.idx); g.computeBoundingSphere(); return g; };
const T=(x,y,z,rx,ry,rz,sx,sy,sz)=>{ _e.set(rx||0,ry||0,rz||0,"YXZ"); _q.setFromEuler(_e); _v.set(x,y,z); _s.set(sx==null?1:sx,sy==null?1:sy,sz==null?1:sz); return new THREE.Matrix4().compose(_v,_q,_s); };
/* ---------------- the static set ---------------- */
export function makeStatic(){ const b=new Builder(), api={ b:b,
  box(cx,cy,cz,sx,sy,sz,c,ry,rx,rz){ b.add(new THREE.BoxGeometry(1,1,1),T(cx,cy,cz,rx,ry,rz,sx,sy,sz),c,0); return api; },
  cyl(cx,cy,cz,r0,r1,h,c,seg,sx,sz,rx,rz){ b.add(new THREE.CylinderGeometry(r1,r0,h,seg||10,1),T(cx,cy,cz,rx,0,rz,sx==null?1:sx,1,sz==null?1:sz),c,0); return api; },
  sph(cx,cy,cz,r,c,sx,sy,sz){ b.add(new THREE.SphereGeometry(r,10,8),T(cx,cy,cz,0,0,0,sx==null?1:sx,sy==null?1:sy,sz==null?1:sz),c,0); return api; },
  cone(cx,cy,cz,r,h,c,seg,ry){ b.add(new THREE.ConeGeometry(r,h,seg||4,1),T(cx,cy,cz,0,ry||0,0),c,0); return api; },
  mesh(){ const g=b.geometry(false), m=new THREE.Mesh(g,new THREE.MeshLambertMaterial({vertexColors:true})); m.frustumCulled=false; api.dispose=()=>{ g.dispose(); m.material.dispose(); }; return m; } };
  return api; }
/* ---------------- soft blob shadows under the people (one draw call) ---------------- */
export function makeBlobs(n){ const g=new THREE.BufferGeometry(), P=new Float32Array(n*12), A=new Float32Array(n*16), U=new Float32Array(n*8), I=[]; for(let i=0;i<n;i++){ const o=i*4; I.push(o,o+1,o+2,o,o+2,o+3); U.set([0,0,1,0,1,1,0,1],i*8); }
  g.setAttribute("position",new THREE.BufferAttribute(P,3)); g.setAttribute("uv",new THREE.BufferAttribute(U,2)); g.setAttribute("color",new THREE.BufferAttribute(A,4)); g.setIndex(I);
  const cv=(typeof document!=="undefined")?document.createElement("canvas"):null; let tex=null; if(cv){ cv.width=cv.height=64; const x=cv.getContext("2d"), gr=x.createRadialGradient(32,32,2,32,32,31); gr.addColorStop(0,"rgba(0,0,0,0.62)"); gr.addColorStop(0.6,"rgba(0,0,0,0.30)"); gr.addColorStop(1,"rgba(0,0,0,0)"); x.fillStyle=gr; x.fillRect(0,0,64,64); tex=new THREE.CanvasTexture(cv); }
  const mat=new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,vertexColors:true,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}); const mesh=new THREE.Mesh(g,mat); mesh.frustumCulled=false; mesh.renderOrder=3;
  const api={ mesh:mesh, set(i,x,y,z,r,a){ const o=i*12; P.set([x-r,y+0.03,z-r, x+r,y+0.03,z-r, x+r,y+0.03,z+r, x-r,y+0.03,z+r],o); for(let k=0;k<4;k++){ A[i*16+k*4]=1; A[i*16+k*4+1]=1; A[i*16+k*4+2]=1; A[i*16+k*4+3]=a; } g.attributes.position.needsUpdate=true; g.attributes.color.needsUpdate=true; },
    off(i){ const o=i*12; for(let k=0;k<12;k++) P[o+k]=0; g.attributes.position.needsUpdate=true; }, dispose(){ g.dispose(); mat.dispose(); if(tex) tex.dispose(); } };
  for(let i=0;i<n;i++) api.off(i); return api; }
/* ---------------- one person ---------------- */
const BONES=["hips","chest","head","uL","fL","uR","fR","tL","sL","tR","sR"];   /* the bones; 0..10 */
export function makePerson(o){ o=o||{}; const s=(o.h||1.75)/1.75, bd=o.build||1, sk=o.skin||[0.86,0.66,0.50], jacket=o.jacket||0x2a3140, trou=o.trousers||0x23262c, shoe=o.shoes||0x15161a, hair=o.hair||0x2a1d14, shirt=o.shirt||jacket, glove=o.glove!=null?o.glove:null;
  const B=new Builder(), bones=[]; const bp=[[0,0.93,0],[0,1.12,0],[0,1.50,0],[0,1.43,-0.20],[0,1.13,-0.20],[0,1.43,0.20],[0,1.13,0.20],[0,0.89,-0.09],[0,0.45,-0.09],[0,0.89,0.09],[0,0.45,0.09]], par=[-1,0,1,1,3,1,5,0,7,0,9];
  const add=(geo,x,y,z,rx,ry,rz,sx,sy,sz,c,bone)=>B.add(geo,T(x*s,y*s,z*s,rx,ry,rz,sx*s,sy*s,sz*s),c,bone);
  /* the body (all in the rest pose's own coordinates; each part belongs to a bone) */
  add(new THREE.CylinderGeometry(0.165*bd,0.175*bd,0.24,10,1),0,0.95,0,0,0,0,0.72,1,1.12,trou,0);                 /* the pelvis */
  add(new THREE.CylinderGeometry(0.20*bd,0.165*bd,0.52,12,1),0,1.22,0,0,0,0,0.66,1,1.15,jacket,1);               /* the chest in his jacket */
  add(new THREE.CylinderGeometry(0.168*bd,0.172*bd,0.14,10,1),0,1.01,0,0,0,0,0.70,1,1.12,jacket,0);              /* the jacket's hem over the hips */
  for(let k=-1;k<=1;k+=2) add(new THREE.SphereGeometry(0.066,8,6),0,1.43,0.20*k,0,0,0,1,1,1,jacket,k<0?3:5);    /* the shoulders */
  add(new THREE.CylinderGeometry(0.046,0.052,0.13,8,1),0,1.52,0,0,0,0,1,1,1,sk,2);                              /* the neck */
  add(new THREE.SphereGeometry(0.108,12,9),0.008,1.63,0,0,0,0,0.98,1.14,0.90,sk,2);                              /* the head */
  add(new THREE.BoxGeometry(0.030,0.034,0.034),0.112,1.62,0,0,0,0,1,1,1,sk,2);                                   /* a nose */
  const hs=o.hairStyle||"short";
  if(o.cap!=null){ add(new THREE.SphereGeometry(0.118,12,7,0,PI*2,0,PI*0.52),0.004,1.645,0,0,0,0,1,1.0,0.95,o.cap,2); add(new THREE.BoxGeometry(0.115,0.012,0.15),0.115,1.665,0,0,0,-0.10,1,1,1,o.cap,2); }
  else if(hs!=="none"){ add(new THREE.SphereGeometry(0.116,12,7,0,PI*2,0,PI*0.58),-0.004,1.645,0,-0.18,0,0,1,1,0.95,hair,2); add(new THREE.SphereGeometry(0.105,10,7),-0.035,1.60,0,0,0,0,0.80,1.05,0.92,hair,2);
    if(hs==="long") add(new THREE.CylinderGeometry(0.085,0.065,0.30,8,1),-0.075,1.50,0,0,0,0.10,0.75,1,1.2,hair,2); if(hs==="bun") add(new THREE.SphereGeometry(0.052,8,6),-0.09,1.72,0,0,0,0,1,1,1,hair,2); }
  for(let k=-1;k<=1;k+=2){ const bU=k<0?3:5, bF=k<0?4:6, bT=k<0?7:9, bS=k<0?8:10, z=0.20*k, zl=0.09*k;
    add(new THREE.CylinderGeometry(0.045,0.052,0.30,8,1),0,1.28,z,0,0,0,1,1,1,jacket,bU);                          /* the upper arm */
    add(new THREE.CylinderGeometry(0.037,0.044,0.27,8,1),0,0.995,z,0,0,0,1,1,1,jacket,bF);                          /* the forearm and its cuff */
    add(new THREE.SphereGeometry(0.040,8,6),0,0.835,z,0,0,0,1,1.15,0.8,glove!=null?glove:sk,bF);                  /* the hand */
    add(new THREE.CylinderGeometry(0.072,0.082,0.44,8,1),0,0.67,zl,0,0,0,1,1,1,trou,bT);                           /* the thigh */
    add(new THREE.CylinderGeometry(0.052,0.062,0.40,8,1),0,0.255,zl,0,0,0,1,1,1,trou,bS);                          /* the shin */
    add(new THREE.BoxGeometry(0.27,0.075,0.105),0.06,0.04,zl,0,0,0,1,1,1,shoe,bS); }                                /* the shoe */
  if(o.mic){ add(new THREE.CylinderGeometry(0.013,0.015,0.17,6,1),0,0.76,0.20,0,0,0,1,1,1,0x101114,6); add(new THREE.BoxGeometry(0.052,0.052,0.052),0,0.66,0.20,0,0,0,1,1,1,0x08090b,6); add(new THREE.BoxGeometry(0.056,0.014,0.056),0,0.71,0.20,0,0,0,1,1,1,0x8c9098,6); }   /* the plain black microphone with its cube head, in the right hand */
  if(o.phone) add(new THREE.BoxGeometry(0.075,0.14,0.01),0.035,0.84,0.20,0,0,0,1,1,1,0x0c0d10,6);
  if(o.bottle) add(new THREE.CylinderGeometry(0.03,0.03,0.17,8,1),0,0.82,0.20,0,0,0,1,1,1,0x3b8fd6,6);
  /* the skeleton */
  const root=new THREE.Group(); const mesh0=new THREE.SkinnedMesh(B.geometry(true),new THREE.MeshLambertMaterial({vertexColors:true})); mesh0.frustumCulled=false; root.add(mesh0);
  BONES.forEach((n,i)=>{ const b=new THREE.Bone(); b.name=n; bones.push(b); const p=par[i]; if(p<0){ b.position.set(bp[i][0]*s,bp[i][1]*s,bp[i][2]*s); root.add(b); } else { b.position.set((bp[i][0]-bp[p][0])*s,(bp[i][1]-bp[p][1])*s,(bp[i][2]-bp[p][2])*s); bones[p].add(b); } });
  root.updateMatrixWorld(true); mesh0.bind(new THREE.Skeleton(bones));
  const P={ root:root, mesh:mesh0, bones:bones, s:s, hipsY:0.93*s, headT:0, geo:mesh0.geometry, mat:mesh0.material };
  const hips=bones[0], chest=bones[1], head=bones[2], uA=[bones[3],bones[5]], fA=[bones[4],bones[6]], th=[bones[7],bones[9]], sh=[bones[8],bones[10]];
  /* where the shoulder of arm side (0 left, 1 right) is, in the person's own frame, for the pose as it is now (hips' sway included) */
  P.shoulder=(side,out)=>{ chest.updateWorldMatrix(true,false); _v.set(bp[3+side*2][0]-bp[1][0],bp[3+side*2][1]-bp[1][1],bp[3+side*2][2]-bp[1][2]).multiplyScalar(s); chest.localToWorld(_v); root.worldToLocal(_v); out.copy(_v); return out; };
  /* the arm's two bones reach for a point (x, y, z in his own frame) with the elbow towards the pole (a direction, his own frame) */
  P.arm=(side,x,y,z,px,py,pz,len)=>{ const u=uA[side], f=fA[side], L1=0.30*s, L2=(len||0.27+0.08)*s; P.shoulder(side,_a); _b.set(x,y,z).sub(_a); let d=_b.length(); const mx=L1+L2-0.004, mn=Math.abs(L1-L2)+0.04; if(d>mx){ _b.multiplyScalar(mx/d); d=mx; } else if(d<mn){ _b.multiplyScalar(mn/d); d=mn; }
    const dir=_c.copy(_b).normalize(), a=(L1*L1-L2*L2+d*d)/(2*d), hgt=Math.sqrt(Math.max(0,L1*L1-a*a)); _d.set(px==null?0.2:px,py==null?-1:py,pz==null?(side?0.8:-0.8):pz); const dd=_d.dot(dir); _d.addScaledVector(dir,-dd); if(_d.lengthSq()<1e-6) _d.set(0,-1,0); _d.normalize();
    _e0.copy(_a).addScaledVector(dir,a).addScaledVector(_d,hgt);   /* the elbow */
    /* the upper arm's turn: from straight down to (elbow - shoulder), in the frame of the chest */
    chest.getWorldQuaternion(_q2); const qi=_q2.clone().invert(), rq=new THREE.Quaternion(); root.getWorldQuaternion(rq); const wq=rq.clone();
    _v.copy(_e0).sub(_a).normalize().applyQuaternion(wq).applyQuaternion(qi); u.quaternion.setFromUnitVectors(DOWN,_v);
    _v.copy(_b).add(_a).sub(_e0).normalize().applyQuaternion(wq); const uw=_q.copy(_q2).multiply(u.quaternion); _v.applyQuaternion(uw.clone().invert()); f.quaternion.setFromUnitVectors(DOWN,_v); };
  const _e0=new THREE.Vector3();
  P.armRest=(side,sw,ab)=>{ const u=uA[side], f=fA[side]; _e.set((ab||0.07)*(side?-1:1),0,sw||0,"XYZ"); u.quaternion.setFromEuler(_e); _e.set(0,0,0.22+(sw||0)*0.4); f.quaternion.setFromEuler(_e); };
  P.body=(lean,twist,sway,tilt)=>{ _e.set(0,twist||0,-(lean||0),"YXZ"); chest.quaternion.setFromEuler(_e); _e.set(tilt||0,0,0,"YXZ"); hips.quaternion.setFromEuler(_e); hips.position.z=(sway||0)*s; hips.position.x=0; };
  P.look=(x,y,z,roll)=>{ chest.updateWorldMatrix(true,false); _v.set(x,y,z); root.localToWorld(_v); head.parent.worldToLocal(_v); _v.sub(head.position); const yaw=Math.atan2(-_v.z,_v.x), pit=Math.atan2(_v.y,Math.hypot(_v.x,_v.z)); const k=0.9; _e.set(0,Math.max(-1.1,Math.min(1.1,yaw))*k,Math.max(-0.5,Math.min(0.5,pit))*k*0.8+(roll||0),"YXZ"); head.quaternion.setFromEuler(_e); };
  P.legs=(ls,rs,crouch)=>{ const c=crouch||0; _e.set(0,0,ls+c*0.7); th[0].quaternion.setFromEuler(_e); _e.set(0,0,-Math.max(0,ls*0.9)-c*1.4); sh[0].quaternion.setFromEuler(_e); _e.set(0,0,rs+c*0.7); th[1].quaternion.setFromEuler(_e); _e.set(0,0,-Math.max(0,rs*0.9)-c*1.4); sh[1].quaternion.setFromEuler(_e); };
  P.place=(x,y,z,h)=>{ root.position.set(x,y,z); root.rotation.set(0,-h,0); };   /* h: the heading as atan2(z, x) in the world; the figure faces +x, so it is turned by -h about y */
  P.dispose=()=>{ P.geo.dispose(); P.mat.dispose(); };
  return P; }
