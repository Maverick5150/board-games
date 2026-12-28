/* MOTOCROSS WAR 3D - THE SET PIECES OF THE INTERVIEW STAGE (E3, 2026-12-27). View only. ES module (three.js r160). Boxes, cylinders and cones of the stage (the fence boards, the podium, the poles, the truck, the tent) merged into ONE mesh with vertex colours.
   The people of the stage are the game's own men: r3d-iv-crew.js (r3d-crew-body.js). makeStatic() -> {box, cyl, sph, cone, mesh()}. */
import * as THREE from "../ui/vendor/three-0.160.0.module.min.js";
const PI=Math.PI;
const col=(hex)=>{ const c=new THREE.Color(); if(typeof hex==="number") c.setHex(hex); else if(Array.isArray(hex)) c.setRGB(hex[0],hex[1],hex[2]); else c.set(hex); return c; };
const _m=new THREE.Matrix4(), _q=new THREE.Quaternion(), _e=new THREE.Euler(), _v=new THREE.Vector3(), _s=new THREE.Vector3(), _d=new THREE.Vector3(), _a=new THREE.Vector3(), _b=new THREE.Vector3(), _c=new THREE.Vector3(), _q2=new THREE.Quaternion();
const DOWN=new THREE.Vector3(0,-1,0);
/* ---------------- a builder that merges parts into one geometry (positions, normals, colours, bones) ---------------- */
function Builder(){ this.pos=[]; this.nor=[]; this.col=[]; this.idx=[]; this.si=[]; this.sw=[]; this.n=0; }
Builder.prototype.add=function(geo,mat,colour,bone){ const g=geo.index?geo:geo.toNonIndexed(); const p=g.attributes.position, nrm=g.attributes.normal, c=col(colour), nm=new THREE.Matrix3().getNormalMatrix(mat), o3=this.pos.length; let y0=1e9, y1=-1e9;
  for(let i=0;i<p.count;i++){ _v.fromBufferAttribute(p,i).applyMatrix4(mat); this.pos.push(_v.x,_v.y,_v.z); if(_v.y<y0) y0=_v.y; if(_v.y>y1) y1=_v.y; _a.fromBufferAttribute(nrm,i).applyMatrix3(nm).normalize(); this.nor.push(_a.x,_a.y,_a.z); this.si.push(bone|0,0,0,0); this.sw.push(1,0,0,0); }
  /* the light that does not reach the bottom of a thing (no plain flat-coloured box): its sides darken toward the ground, its underside is in shade, its top has the sky */
  const hh=y1-y0; for(let i=0;i<p.count;i++){ const y=this.pos[o3+i*3+1], ny=this.nor[o3+i*3+1]; const k=ny<-0.5?0.50:ny>0.5?1.06:hh>0.10?0.52+0.48*Math.sqrt(Math.min(1,(y-y0)/Math.min(hh,1.1))):0.9; this.col.push(c.r*k,c.g*k,c.b*k); }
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
