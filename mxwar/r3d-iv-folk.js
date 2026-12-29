/* MOTOCROSS WAR 3D - THE SET PIECES OF THE INTERVIEW STAGE (E3, 2026-12-27). View only. ES module (three.js r160). Boxes, cylinders and cones of the stage (the fence and its banners, the podium, the poles, the truck, the tent) merged into ONE mesh with vertex colours.
   The people of the stage are the game's own men: r3d-iv-crew.js (r3d-crew-body.js). makeStatic() -> {box, cyl, sph, cone, mesh()}. */
import * as THREE from "../ui/vendor/three-0.160.0.module.min.js";
const PI=Math.PI;
const col=(hex)=>{ const c=new THREE.Color(); if(typeof hex==="number") c.setHex(hex); else if(Array.isArray(hex)) c.setRGB(hex[0],hex[1],hex[2]); else c.set(hex); return c; };
const _m=new THREE.Matrix4(), _q=new THREE.Quaternion(), _e=new THREE.Euler(), _v=new THREE.Vector3(), _s=new THREE.Vector3(), _d=new THREE.Vector3(), _a=new THREE.Vector3(), _b=new THREE.Vector3(), _c=new THREE.Vector3(), _q2=new THREE.Quaternion();
const DOWN=new THREE.Vector3(0,-1,0);
/* ---------------- a builder that merges parts into one geometry (positions, normals, colours, bones) ---------------- */
function Builder(){ this.pos=[]; this.nor=[]; this.col=[]; this.uv=[]; this.pic=false; this.idx=[]; this.si=[]; this.sw=[]; this.n=0; }
Builder.prototype.add=function(geo,mat,colour,bone,rc){ const g=geo.index?geo:geo.toNonIndexed(); const p=g.attributes.position, nrm=g.attributes.normal, c=col(colour), nm=new THREE.Matrix3().getNormalMatrix(mat), o3=this.pos.length; let y0=1e9, y1=-1e9;
  for(let i=0;i<p.count;i++){ _v.fromBufferAttribute(p,i).applyMatrix4(mat); this.pos.push(_v.x,_v.y,_v.z); if(_v.y<y0) y0=_v.y; if(_v.y>y1) y1=_v.y; _a.fromBufferAttribute(nrm,i).applyMatrix3(nm).normalize(); this.nor.push(_a.x,_a.y,_a.z); this.si.push(bone|0,0,0,0); this.sw.push(1,0,0,0); if(rc&&i<4) this.uv.push(rc[0]+(rc[2]-rc[0])*g.attributes.uv.getX(i),rc[1]+(rc[3]-rc[1])*g.attributes.uv.getY(i)); else this.uv.push(rc?rc[0]:0.5,rc?rc[3]:0.5); } if(rc) this.pic=true;
  /* the light that does not reach the bottom of a thing (no plain flat-coloured box): its sides darken toward the ground, its underside is in shade, its top has the sky */
  const hh=y1-y0; for(let i=0;i<p.count;i++){ const y=this.pos[o3+i*3+1], ny=this.nor[o3+i*3+1]; const k=ny<-0.5?0.50:ny>0.5?1.06:hh>0.10?0.52+0.48*Math.sqrt(Math.min(1,(y-y0)/Math.min(hh,1.1))):0.9; this.col.push(c.r*k,c.g*k,c.b*k); }
  if(g.index){ const ix=g.index; for(let i=0;i<ix.count;i++) this.idx.push(ix.getX(i)+this.n); } else { for(let i=0;i<p.count;i++) this.idx.push(this.n+i); }
  this.n+=p.count; geo.dispose(); if(g!==geo) g.dispose(); return this; };
Builder.prototype.geometry=function(skin){ const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(this.pos,3)); g.setAttribute("normal",new THREE.Float32BufferAttribute(this.nor,3)); g.setAttribute("color",new THREE.Float32BufferAttribute(this.col,3)); if(this.pic) g.setAttribute("uv",new THREE.Float32BufferAttribute(this.uv,2));
  if(skin){ g.setAttribute("skinIndex",new THREE.Uint16BufferAttribute(this.si,4)); g.setAttribute("skinWeight",new THREE.Float32BufferAttribute(this.sw,4)); } g.setIndex(this.idx); g.computeBoundingSphere(); return g; };
const T=(x,y,z,rx,ry,rz,sx,sy,sz)=>{ _e.set(rx||0,ry||0,rz||0,"YXZ"); _q.setFromEuler(_e); _v.set(x,y,z); _s.set(sx==null?1:sx,sy==null?1:sy,sz==null?1:sz); return new THREE.Matrix4().compose(_v,_q,_s); };
/* ---------------- the fence's banners (2026-12-29; before: plain coloured boards) ---------------- printed cloth hung from the rail, four of them on one picture (1024 x 256) that is drawn here once for the page: words that belong to nobody, the hem with
   its eyelets, soft folds from tie to tie, the rail's shade along the top, dust and splashes from the track at the foot. In the middle of the picture a white strip: there lies everything of the stage that has only its own colour. Drawn in centimetres */
const BW=1024, BH=256, CW=508, CH=128, BANNER=[["HOLESHOT","#2d3a52","#a3a29d","#8c4a20"],["RACE DAY","#6a2f2f","#a8a199","#1e1f23"],["WIDE OPEN","#34373c","#a08038","#7f8285"],["BIG AIR","#2e5a7a","#a9aaa6","#1d2c42"]];
let PIC=null, DONE=0;
function banner(i){ if(!PIC){ const cv=document.createElement("canvas"); cv.width=BW; cv.height=BH; const g=cv.getContext("2d"); g.fillStyle="#fff"; g.fillRect(0,0,BW,BH); PIC={cv:cv,g:g,tex:null}; }
  const g=PIC.g, d=BANNER[i], x0=(i&1)*(BW-CW), y0=(i>>1)*CH, W=144, H=70, TIES=[3.5,37.8,72,106.2,140.5]; let sd=9176+i*7919; const rn=()=>((sd=(sd*16807)%2147483647)-1)/2147483646;
  g.save(); g.beginPath(); g.rect(x0,y0,CW,CH); g.clip(); g.setTransform(CW/W,0,0,CH/H,x0,y0); const box=(c,x,y,w,h)=>{ g.fillStyle=c; g.fillRect(x,y,w,h); }, slant=(c,x,w)=>{ g.fillStyle=c; g.beginPath(); g.moveTo(x+14,-1); g.lineTo(x+14+w,-1); g.lineTo(x-10+w,H+1); g.lineTo(x-10,H+1); g.fill(); };
  box(d[1],0,0,W,H); if(i===0){ slant(d[3],-3,7); slant(d[2],7,2.4); slant(d[2],130,2.4); slant(d[3],135,7); } else if(i===1){ for(let y=0;y<2;y++) for(let x=0;x<25;x++) box((x+y)&1?d[3]:d[2],x*6-2,54+y*6,6,6); } else if(i===2){ for(const s of [0,1]) for(let k=0;k<3;k++){ const x=s?W-7-k*6:7+k*6, e=s?-5:5; g.strokeStyle=d[3]; g.lineWidth=2.3; g.beginPath(); g.moveTo(x,22); g.lineTo(x+e,35); g.lineTo(x,48); g.stroke(); } } else { box(d[3],0,0,W,9); box(d[2],0,9,W,1.6); box(d[2],0,58,W,1.6); box(d[3],0,59.6,W,11); }
  /* the word, as wide as the banner lets it be, its letters a little leaning */
  const max=[92,112,92,104][i], cy=[36,28,35,34.5][i]; let fs=30; const F=()=>{ g.font="italic 900 "+fs+"px 'Arial Black', Impact, Roboto, Arial, sans-serif"; }; F(); const w=g.measureText(d[0]).width; if(w>max){ fs*=max/w; F(); } g.textAlign="center"; g.textBaseline="alphabetic"; g.fillStyle=d[2]; g.fillText(d[0],W/2,cy+fs*0.36);
  /* the cloth: it hangs from its ties, a soft fold from one to the next, straight ones down from each tie; the seam of the hem, the eyelets with their ties */
  g.lineCap="round"; const soft=(c,a,lw,f)=>{ for(let k=0;k<4;k++){ g.strokeStyle="rgba("+c+","+a+")"; g.lineWidth=lw*(1-k*0.22); g.beginPath(); f(); g.stroke(); } };
  for(let k=0;k<4;k++){ const a=TIES[k], b=TIES[k+1], m=(a+b)/2+(rn()-0.5)*8, sag=9+rn()*9; soft("0,0,0",0.050,7,()=>{ g.moveTo(a+2,3); g.quadraticCurveTo(m,3+sag*2,b-2,3); }); soft("255,255,255",0.030,5,()=>{ g.moveTo(a+3,1); g.quadraticCurveTo(m,sag*2-4,b-3,1); }); }
  for(const t of TIES) for(let k=0;k<2;k++){ const x=t+(rn()-0.5)*14, e=x+(rn()-0.5)*12, y=30+rn()*30; soft("0,0,0",0.038,6,()=>{ g.moveTo(t,4); g.quadraticCurveTo(x,y*0.5,e,y); }); soft("255,255,255",0.022,4,()=>{ g.moveTo(t+3,5); g.quadraticCurveTo(x+4,y*0.5,e+4.5,y); }); }
  g.strokeStyle="rgba(0,0,0,0.30)"; g.lineWidth=0.7; g.strokeRect(2.4,2.4,W-4.8,H-4.8); for(const y of [4.6,H-4.6]) for(const t of TIES){ g.fillStyle="#8d9094"; g.beginPath(); g.arc(t,y,1.5,0,7); g.fill(); g.fillStyle="#121316"; g.beginPath(); g.arc(t,y,0.8,0,7); g.fill(); if(y<9) box("#17181b",t-0.5,0,1,y); }
  /* light and dirt: under the rail it is darker; dust from the track lies on the foot, mud has jumped up */
  let q=g.createLinearGradient(0,0,0,9); q.addColorStop(0,"rgba(0,0,0,0.42)"); q.addColorStop(1,"rgba(0,0,0,0)"); g.fillStyle=q; g.fillRect(0,0,W,9); q=g.createLinearGradient(0,38,0,H); q.addColorStop(0,"rgba(92,66,46,0)"); q.addColorStop(0.6,"rgba(92,66,46,0.20)"); q.addColorStop(1,"rgba(80,57,40,0.58)"); g.fillStyle=q; g.fillRect(0,38,W,H-38);
  for(let k=0;k<70;k++){ const u=rn(), y=H-2-u*u*46, x=rn()*W, s=0.25+rn()*rn()*1.5; g.fillStyle="rgba(58,40,27,"+(0.35+rn()*0.4).toFixed(2)+")"; g.beginPath(); g.ellipse(x,y,s*(0.8+rn()*0.5),s*(0.8+rn()*0.9),0,0,7); g.fill(); }
  g.restore(); }
/* one of the four at a time, long before the first interview needs them: no picture of the race waits for it */
export function prepareBanners(){ if(DONE||typeof document==="undefined") return; const go=()=>{ if(DONE<4) banner(DONE++); if(DONE<4) setTimeout(go,120); }; setTimeout(go,300); }
function banners(){ while(DONE<4) banner(DONE++); if(!PIC.tex){ const t=PIC.tex=new THREE.CanvasTexture(PIC.cv); t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=4; } return PIC.tex; }
/* ---------------- the static set ---------------- */
export function makeStatic(){ const b=new Builder(), api={ b:b,
  box(cx,cy,cz,sx,sy,sz,c,ry,rx,rz){ b.add(new THREE.BoxGeometry(1,1,1),T(cx,cy,cz,rx,ry,rz,sx,sy,sz),c,0); return api; },
  cyl(cx,cy,cz,r0,r1,h,c,seg,sx,sz,rx,rz){ b.add(new THREE.CylinderGeometry(r1,r0,h,seg||10,1),T(cx,cy,cz,rx,0,rz,sx==null?1:sx,1,sz==null?1:sz),c,0); return api; },
  /* one of the four banners (k), its printed side along the x axis of the turned box; f: how light it is */
  banner(cx,cy,cz,sx,sy,sz,k,f,ry){ const x0=(k&1)*(BW-CW)+2, y0=(k>>1)*CH+2; b.add(new THREE.BoxGeometry(1,1,1),T(cx,cy,cz,0,ry,0,sx,sy,sz),[f,f,f],0,[x0/BW,1-(y0+CH-4)/BH,(x0+CW-4)/BW,1-y0/BH]); return api; },
  sph(cx,cy,cz,r,c,sx,sy,sz){ b.add(new THREE.SphereGeometry(r,10,8),T(cx,cy,cz,0,0,0,sx==null?1:sx,sy==null?1:sy,sz==null?1:sz),c,0); return api; },
  cone(cx,cy,cz,r,h,c,seg,ry){ b.add(new THREE.ConeGeometry(r,h,seg||4,1),T(cx,cy,cz,0,ry||0,0),c,0); return api; },
  mesh(){ const g=b.geometry(false), m=new THREE.Mesh(g,new THREE.MeshLambertMaterial(b.pic?{vertexColors:true,map:banners()}:{vertexColors:true})); m.material.userData.keepMaps=true; m.frustumCulled=false; api.dispose=()=>{ g.dispose(); m.material.dispose(); }; return m; } };
  return api; }
/* ---------------- soft blob shadows under the people (one draw call) ---------------- */
