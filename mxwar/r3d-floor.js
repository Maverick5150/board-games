/* MOTOCROSS WAR 3D - THE STADIUM FLOOR (the supercross floor team). A real supercross floor is dirt from wall to wall, about 60 cm deep, dark, and it is NOT one sheet: the loader and the water truck
   drove big arcs across it, a blade pushed windrows of crumbs, whole patches are damp and dark, others are dry and pale, and every lane sits in it like a channel: its two shoulders throw a contact shade
   on the floor beside them, so the lanes stand IN the floor and do not float on it as ribbons.
   All of it is BAKED once when the world is built into ONE multiplier map (a canvas, drawn by code, seeded: the same stadium looks the same every time) that the floor material (r3d-track.js floorMaterial)
   multiplies its colour with. Nothing is drawn per frame and not one triangle is added: the Fire TV pays one texture read on the floor.
   floorBake(mat, C, look, q, box): box = {x0,z0,w,d} = the floor plane's rectangle in the world. Returns the texture (r3d-world/stadium-bowl keep it with the material). */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;
import {rngf} from "./r3d-util.js";
import {clodFieldSteps} from "./r3d-dirt-clods.js";

const MID=168, K=255/MID;   /* a texel of 168 is the multiplier 1.0 (the colour is scaled by 255/168 = 1.52 so the map can also LIGHTEN up to 1.52) */

/* THE POOLS OF LAMP LIGHT (from the art director's difference 7): the lamp banks light the floor in round pools 14 to 18 m wide, 100 % in the middle, 40 % between them. One lattice per stadium, seeded, a
   loose six-sided lattice 19 m apart; the floor's map is multiplied by it when it is baked, and the track's dirt (r3d-track.js, stadiums) reads the SAME lattice per vertex, so a lane and the floor beside it
   lie in the same light. The lattice is a formula (POOL_GLSL / poolAt), not a list: the floor of a big stadium holds 60 pools and the shader looks only at the 9 nearest */
export const POOLL={value:new THREE.Vector4(0,0,0,0)}, POOLK={value:new THREE.Vector2(1,0)};   /* the lattice's corner x, z, its seed, on; 1 / the floor's mean (the soil's middle stays where it was) */
export const POOL_GLSL="float mxPoolAt(vec2 p){ float m=0.0, r0=floor((p.y-uPoolL.y)/16.454);\n  for(int i=-1;i<=1;i++){ float r=r0+float(i), off=mod(r,2.0)>0.5?0.5:0.0, c0=floor((p.x-uPoolL.x)/19.0-off);\n    for(int j=-1;j<=1;j++){ float c=c0+float(j), h1=fract(c*0.6180339887+r*0.7548776662+uPoolL.z), h2=fract(c*0.5698402910+r*0.3247179572+uPoolL.z*1.7), h3=fract(c*0.4142135624+r*0.8708286934+uPoolL.z*2.3), h=7.0+2.0*h3;\n      vec2 q=vec2(uPoolL.x+(c+off+0.5)*19.0+(h1-0.5)*4.0,uPoolL.y+(r+0.5)*16.454+(h2-0.5)*4.0); m=max(m,1.0-smoothstep(h-3.2,h+3.2,length(p-q))); } }\n  return 0.40+0.60*m; }";
const fr=v=>v-Math.floor(v);
function poolAt(L,x,z){ let m=0; const r0=Math.floor((z-L[1])/16.454);   /* (the same as POOL_GLSL, number for number: 19 m apart, rows 16.45 m, the pools 14 - 18 m wide where they are at half) */
  for(let r=r0-1;r<=r0+1;r++){ const off=(r&1)?0.5:0, c0=Math.floor((x-L[0])/19-off);
    for(let c=c0-1;c<=c0+1;c++){ const h1=fr(c*0.6180339887+r*0.7548776662+L[2]), h2=fr(c*0.5698402910+r*0.3247179572+L[2]*1.7), h3=fr(c*0.4142135624+r*0.8708286934+L[2]*2.3), h=7+2*h3;
      const qx=L[0]+(c+off+0.5)*19+(h1-0.5)*4, qz=L[1]+(r+0.5)*16.454+(h2-0.5)*4, d=Math.hypot(x-qx,z-qz), t=Math.min(1,Math.max(0,(d-(h-3.2))/6.4)); m=Math.max(m,1-t*t*(3-2*t)); } }
  return 0.40+0.60*m; }

/* the lanes' polylines as paths grouped by half width, so a stroke of one width is one path: no beads where round caps overlap */
function lanePaths(C,grow,lapOnly){
  const out=[]; let cur=null, cw=-1;
  const addSeg=(x,z,hw,i)=>{ const w=Math.round((hw+grow)*4)/4; if(!cur||w!==cw){ if(cur) cur.p.lineTo(x,z); cur={p:new Path2D(),w:w}; cur.p.moveTo(x,z); cw=w; out.push(cur); } else cur.p.lineTo(x,z); };
  for(let i=0;i<=C.N;i+=2){ const k=i%C.N; addSeg(C.x[k],C.z[k],C.hw[k],i); }
  if(!lapOnly&&C.S&&C.S.n>1){ cur=null; cw=-1; for(let i=0;i<C.S.n;i+=2) addSeg(C.S.x[i],C.S.z[i],C.S.hw[i],i); }
  return out;
}

export function floorBake(mat,C,look,q,box){
  const lo=!!(q&&q.lo), texel=0.062, Wf=box.w, Df=box.d;
  const CAP=lo?1536:2048;   /* (speed and memory on the TV tiers: 8 cm a texel instead of 6 over the whole floor, 11.8 MB less on the card and a third less to paint while the page loads; the clod tile on top keeps the fine grain) */
  const Wc=Math.min(CAP,Math.max(256,Math.round(Wf/texel))), Hc=Math.min(CAP,Math.max(256,Math.round(Df/texel)));
  const cv=document.createElement("canvas"); cv.width=Wc; cv.height=Hc; const g=cv.getContext("2d");
  const sx=Wc/Wf, sz=Hc/Df, rnd=rngf(9157+(C.N|0));
  g.fillStyle="rgb("+MID+","+MID+","+MID+")"; g.fillRect(0,0,Wc,Hc);
  g.setTransform(sx,0,0,sz,-box.x0*sx,-box.z0*sz);   /* from here on everything is drawn in metres */
  const inBox=(x,z)=>x>box.x0&&x<box.x0+Wf&&z>box.z0&&z<box.z0+Df;
  const tone=(v,a)=>"rgba("+Math.round(v)+","+Math.round(v*0.97)+","+Math.round(v*0.93)+","+a+")";
  /* 1. big patches: damp dark and dry pale, 3 to 14 m across, soft (12 - 13 % at most since difference 1 a: two neighbouring areas of one soil; at 30 % they were two soils) */
  for(let n=0;n<(lo?46:80);n++){ const x=box.x0+Wf*rnd(), z=box.z0+Df*rnd(), r=3+11*rnd()*rnd(), dark=rnd()<0.62, v=dark?96+30*rnd():215+30*rnd();
    const gr=g.createRadialGradient(x,z,0,x,z,r); gr.addColorStop(0,tone(v,0.40)); gr.addColorStop(0.6,tone(v,0.18)); gr.addColorStop(1,tone(v,0)); g.fillStyle=gr; g.beginPath(); g.ellipse(x,z,r,r*(0.55+0.5*rnd()),rnd()*3.14,0,6.283); g.fill(); }
  /* 1b. the pools of lamp light: multiplied in with the grain (step 6), from the list above */
  const PL=[box.x0,box.z0,((C.N|0)%89)*0.0371], PG=2, pgw=Math.ceil(Wf/PG)+2, pgh=Math.ceil(Df/PG)+2, PV=new Float32Array(pgw*pgh); let pmean=0, pn=0;
  for(let j=0;j<pgh;j++) for(let i=0;i<pgw;i++){ const v=poolAt(PL,box.x0+(i-0.5)*PG,box.z0+(j-0.5)*PG); PV[j*pgw+i]=v; if(i>0&&j>0&&i<pgw-1&&j<pgh-1){ pmean+=v; pn++; } }
  pmean=pn?pmean/pn:1; POOLL.value.set(PL[0],PL[1],PL[2],1); POOLK.value.set(1/pmean,1);
  /* 2. the loader and the water truck: pairs of wide wheel tracks in long arcs and a few straights; the tyre lugs are short bars across the track; the crumbs pushed up beside are pale ridges */
  const track=(cx,cz,R,a0,al,gauge,wd)=>{ for(const side of [-1,1]){ const rr=R+side*gauge/2;
      g.lineCap="butt"; g.lineWidth=wd*1.7; g.strokeStyle=tone(232,0.20); g.beginPath(); g.arc(cx,cz,rr+side*wd*1.15,a0,a0+al); g.stroke();   /* the pushed-up crumbs beside the track */
      g.lineWidth=wd; g.strokeStyle=tone(86+22*rnd(),0.62); g.beginPath(); g.arc(cx,cz,rr,a0,a0+al); g.stroke();
      g.lineWidth=wd*0.9; g.strokeStyle=tone(60,0.34); g.setLineDash([0.13,0.46]); g.beginPath(); g.arc(cx,cz,rr,a0,a0+al); g.stroke(); g.setLineDash([]); } };
  for(let n=0;n<(lo?16:26);n++){ const R=8+36*rnd(), a0=6.283*rnd(), al=0.7+1.9*rnd(), cx=box.x0+Wf*rnd(), cz=box.z0+Df*rnd(); track(cx,cz,R,a0,al,2.2+0.6*rnd(),0.55+0.35*rnd()); }
  for(let n=0;n<(lo?6:10);n++){ const x=box.x0+Wf*rnd(), z=box.z0+Df*rnd(), a=6.283*rnd(), len=14+50*rnd(), gg=2.4, wd=0.7; g.save(); g.translate(x,z); g.rotate(a);
    for(const s of [-1,1]){ g.fillStyle=tone(228,0.18); g.fillRect(0,s*gg/2+s*wd*0.55-0.35,len,0.7); g.fillStyle=tone(88+20*rnd(),0.55); g.fillRect(0,s*gg/2-wd/2,len,wd); } g.restore(); }
  /* 3. the dozer's blade: a wide soft darker sweep with a bright windrow of crumbs along its edge, a few metres to twenty long */
  for(let n=0;n<(lo?8:14);n++){ const x=box.x0+Wf*rnd(), z=box.z0+Df*rnd(), a=6.283*rnd(), len=10+22*rnd(), w=2.6+1.8*rnd(); g.save(); g.translate(x,z); g.rotate(a);
    g.fillStyle=tone(120,0.22); g.fillRect(0,-w/2,len,w); g.fillStyle=tone(236,0.36); g.fillRect(0,w/2-0.16,len,0.32+0.2*rnd()); g.fillStyle=tone(70,0.30); g.fillRect(0,w/2+0.2,len,0.3); g.restore(); }
  /* 3b. (the clods drawn here as ellipses of light and shade, 14 000 of them, are gone since the art director's difference 1: at 8 cm a texel they were soft blots, rings and leaves.
     The clods are the clod tile's now, with their light baked in at 6 mm a texel: r3d-dirt-clods.js) */
  /* 4. the lanes sit in the floor: the contact shade beside both shoulders (tight and dark at the foot, long and faint beyond), then a pale ridge of loose dirt just outside it */
  g.lineJoin="round"; g.lineCap="round";
  /* (the start straight is level with the floor: it throws no contact shade. With one, the wedges between it and a lane were shaded twice, near black, with an edge like cut cardboard) */
  const shade=[[7.5,0.07],[4.4,0.10],[2.5,0.12],[1.3,0.14],[0.55,0.16]];
  for(const [w,a] of shade){ g.strokeStyle="rgba(24,16,10,"+a+")"; for(const L of lanePaths(C,w,true)){ g.lineWidth=2*L.w; g.stroke(L.p); } }
  /* 5. footprints and the broom marks right beside the lanes: short bars of crumbs along the shoulder, dry and pale */
  g.lineCap="butt"; for(let i=0;i<C.N;i+=3){ if(rnd()<0.45) continue; const x=C.x[i], z=C.z[i], th=C.th[i], side=rnd()<0.5?-1:1, d=C.hw[i]+0.9+1.6*rnd(), px=x-Math.sin(th)*side*d, pz=z+Math.cos(th)*side*d;
    if(!inBox(px,pz)) continue; g.strokeStyle=tone(rnd()<0.6?226:92,0.16+0.12*rnd()); g.lineWidth=0.12+0.2*rnd(); g.beginPath(); g.moveTo(px,pz); g.lineTo(px+Math.cos(th)*(1+3*rnd()),pz+Math.sin(th)*(1+3*rnd())); g.stroke(); }
  g.setTransform(1,0,0,1,0,0);
  /* 6. the grain: a value noise at two sizes (about 0.4 m and 1.6 m) so that the floor has dark and light crumbs the camera can read at twenty metres (softer since difference 1: near the lens it was blots; the clod tile has the crumbs) */
  const im=g.getImageData(0,0,Wc,Hc), d=im.data, LA=64, lat=[new Float32Array(LA*LA),new Float32Array(LA*LA)]; for(const a of lat) for(let i=0;i<a.length;i++) a[i]=rnd()*2-1;
  const smp=(a,u,v)=>{ const x=u*LA, y=v*LA, ix=Math.floor(x), iy=Math.floor(y), fx=x-ix, fy=y-iy, sx2=fx*fx*(3-2*fx), sy2=fy*fy*(3-2*fy), i0=(iy&63)*LA, i1=((iy+1)&63)*LA, x0=ix&63, x1=(ix+1)&63;
    return (a[i0+x0]*(1-sx2)+a[i0+x1]*sx2)*(1-sy2)+(a[i1+x0]*(1-sx2)+a[i1+x1]*sx2)*sy2; };
  const f1=Wf/0.4/LA, f2=Wf/1.6/LA, f3=Df/0.4/LA, f4=Df/1.6/LA;
  for(let y=0;y<Hc;y++){ const v=y/Hc, gy=(y+0.5)/Hc*Df/PG+0.5, jy=Math.min(pgh-2,Math.floor(gy)), fy=gy-jy; for(let x=0;x<Wc;x++){ const u=x/Wc, p=(y*Wc+x)*4, gx=(x+0.5)/Wc*Wf/PG+0.5, ix=Math.min(pgw-2,Math.floor(gx)), fx=gx-ix, q0=jy*pgw+ix, q1=q0+pgw;
      const pool=(PV[q0]*(1-fx)+PV[q0+1]*fx)*(1-fy)+(PV[q1]*(1-fx)+PV[q1+1]*fx)*fy;   /* (the pools, from a grid of 2 m: they are 14 m and more) */
      const nz=(1+0.10*smp(lat[0],u*f1*0.999,v*f3)+0.16*smp(lat[1],u*f2+0.37,v*f4+0.11))*pool; d[p]=Math.min(255,d[p]*nz); d[p+1]=Math.min(255,d[p+1]*nz); d[p+2]=Math.min(255,d[p+2]*nz); } }
  /* a DATA texture, not the canvas: the quality tiers shrink canvas textures to 512 and the clods would be gone (the rows are turned: canvas row 0 is the north edge, a data texture's row 0 the south edge) */
  const px=new Uint8Array(Wc*Hc*4); for(let y=0;y<Hc;y++) px.set(d.subarray(y*Wc*4,(y+1)*Wc*4),(Hc-1-y)*Wc*4);
  const t=new THREE.DataTexture(px,Wc,Hc,THREE.RGBAFormat); t.colorSpace=THREE.NoColorSpace; t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping; t.magFilter=THREE.LinearFilter; t.minFilter=THREE.LinearMipmapLinearFilter; t.generateMipmaps=true; t.anisotropy=lo?4:8; t.needsUpdate=true;
  mat.map=t; mat.color.multiplyScalar(K*(lo?1:1.4)/pmean);   /* (the physically lit tiers are darker already: the lamps barely reach the floor) */ mat.needsUpdate=true;
  return t;
}


/* THE CLOD TILE: the floor's detail between the grain of the soil tile (millimetres) and the baked map (6 - 8 cm a texel): since the art director's difference 1 a field of clods of 3 to 15 cm in
   uneven groups with their light BAKED in (r3d-dirt-clods.js: a bright top, a shadow foot on the key's far side, black where two touch), one tile every 3.2 m (6 mm a texel), so that at 4 - 8 m
   from the lens, where a pixel is 1 - 3 cm, the clods are still there after the mip chain (the old tile's 7 - 17 mm crumbs melted into one tone: fine contrast 0.011 at the lens).
   R = the light (x 3 = the multiplier, 1 at the floor's middle), gb = the slopes, a = a clod's crown. Drawn once a page (r3d-track.js soilWarmSteps warms it in steps). */
export const CLOD_L=3.2;
let CLODT=null;
export function clodTile(){ const it=clodTileSteps(); let r=it.next(); while(!r.done) r=it.next(); return r.value; }
export function* clodTileSteps(){
  if(CLODT) return CLODT; const N=512, o=yield* clodFieldSteps(N,CLOD_L); if(CLODT) return CLODT;
  const mips=yield* clodMips(o,N); if(CLODT) return CLODT;
  const t=new THREE.DataTexture(o,N,N,THREE.RGBAFormat); t.colorSpace=THREE.NoColorSpace; t.wrapS=t.wrapT=THREE.RepeatWrapping; t.magFilter=THREE.LinearFilter; t.minFilter=THREE.LinearMipmapLinearFilter; t.mipmaps=mips; t.generateMipmaps=false; t.anisotropy=4; t.needsUpdate=true;
  return CLODT=t;
}
/* The mip chain drawn here, not by the GPU (difference 1 c, the fourth way: a high-pass after the mip): each level is the box average of the one above, and then its LIGHT (R) is pushed
   away from level n + 2 (bilinear, four times coarser) by HPG[n]: where the chain has averaged the clods of 4 - 15 cm toward one tone, 6 - 20 m from the lens, their light and their gaps
   come back. Level 0 (the lens) is left as it is; slopes and crowns (gba) are the plain average. No sample and no pass more at run time: the same texture, the same memory. */
const HPG=[0,0.6,1.2,1.4,1.2,0.75,0.35,0,0,0];   /* (a third more since the clods are smaller: a clod of 3 cm is gone by level 2) */   /* (the join, the eight pictures: at 2.4 - 2.8 the far floor read as golf-ball gravel from the high lens and the chase, on the lanes and off them; half that: packed clay with its clods still in it) */
export function* clodMips(o,N,G){
  yield;
  const L=[{data:o,width:N,height:N}]; let w=N, src=o;
  while(w>1){ const h=w>>1, d=new Uint8Array(h*h*4);
    for(let y=0;y<h;y++) for(let x=0;x<h;x++){ const i=((2*y)*w+2*x)*4, j=(y*h+x)*4; for(let c=0;c<4;c++) d[j+c]=(src[i+c]+src[i+4+c]+src[i+w*4+c]+src[i+w*4+4+c]+2)>>2; }
    L.push({data:d,width:h,height:h}); src=d; w=h; }
  yield;
  const out=L.map((m,k)=>k===0?m:{data:new Uint8Array(m.data),width:m.width,height:m.height});
  for(let k=1;k+2<L.length;k++){ const g=(G||HPG)[k]||0; if(!g) continue; const A=L[k].data, B=L[k+2].data, wa=L[k].width, wb=L[k+2].width, D=out[k].data, m=wb-1;
    for(let y=0;y<wa;y++){ const v=(y+0.5)/4-0.5, y0=Math.floor(v), fy=v-y0, r0=((y0+wb)&m)*wb, r1=((y0+1+wb)&m)*wb;
      for(let x=0;x<wa;x++){ const u=(x+0.5)/4-0.5, x0=Math.floor(u), fx=u-x0, c0=(x0+wb)&m, c1=(x0+1+wb)&m,
          b=(B[(r0+c0)*4]*(1-fx)+B[(r0+c1)*4]*fx)*(1-fy)+(B[(r1+c0)*4]*(1-fx)+B[(r1+c1)*4]*fx)*fy, i=(y*wa+x)*4, r=A[i];
        D[i]=Math.max(0,Math.min(255,Math.round(r+(r-b)*g))); } }
    yield; }
  return out;
}
