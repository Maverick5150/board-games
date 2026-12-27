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

/* the lanes' polylines as paths grouped by half width, so a stroke of one width is one path: no beads where round caps overlap */
function lanePaths(C,grow){
  const out=[]; let cur=null, cw=-1;
  const addSeg=(x,z,hw,i)=>{ const w=Math.round((hw+grow)*4)/4; if(!cur||w!==cw){ if(cur) cur.p.lineTo(x,z); cur={p:new Path2D(),w:w}; cur.p.moveTo(x,z); cw=w; out.push(cur); } else cur.p.lineTo(x,z); };
  for(let i=0;i<=C.N;i+=2){ const k=i%C.N; addSeg(C.x[k],C.z[k],C.hw[k],i); }
  if(C.S&&C.S.n>1){ cur=null; cw=-1; for(let i=0;i<C.S.n;i+=2) addSeg(C.S.x[i],C.S.z[i],C.S.hw[i],i); }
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
  /* 1. big patches: damp dark and dry pale, 3 to 14 m across, soft */
  for(let n=0;n<(lo?46:80);n++){ const x=box.x0+Wf*rnd(), z=box.z0+Df*rnd(), r=3+11*rnd()*rnd(), dark=rnd()<0.62, v=dark?96+30*rnd():215+30*rnd();
    const gr=g.createRadialGradient(x,z,0,x,z,r); gr.addColorStop(0,tone(v,0.8)); gr.addColorStop(0.6,tone(v,0.35)); gr.addColorStop(1,tone(v,0)); g.fillStyle=gr; g.beginPath(); g.ellipse(x,z,r,r*(0.55+0.5*rnd()),rnd()*3.14,0,6.283); g.fill(); }
  /* 1b. POOLS OF LIGHT: the lamp banks light the floor in round pools 14 to 18 m wide, full in the middle, 40 % between them (a multiplier: bright 1.25, between 0.80, the mean stays about 1) */
  { const PS=19; for(let z=box.z0-PS*0.5, row=0; z<box.z0+Df+PS; z+=PS*0.87, row++) for(let x=box.x0-PS*0.5+(row&1)*PS*0.5; x<box.x0+Wf+PS; x+=PS){ const px=x+(rnd()-0.5)*3, pz=z+(rnd()-0.5)*3, r=PS*(0.62+0.10*rnd()), gr=g.createRadialGradient(px,pz,0,px,pz,r);
      gr.addColorStop(0,tone(255,0.34)); gr.addColorStop(0.55,tone(236,0.20)); gr.addColorStop(1,tone(236,0)); g.fillStyle=gr; g.beginPath(); g.arc(px,pz,r,0,6.283); g.fill(); }
    g.fillStyle=tone(96,0.16); g.globalCompositeOperation="source-over"; g.fillRect(box.x0,box.z0,Wf,Df); }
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
  /* 3b. CLODS: fists and crumbs of dirt, each with a lit side (toward the key light) and a shade side; thick along the lanes (what the shoulders shed), in clusters, thinner over the open floor.
     Drawn here as light and shade so they cost no triangle; the key light comes from +x, -z, so the shade falls toward -x, +z */
  { const clod=(x,z,r)=>{ if(!inBox(x,z)) return; const q=0.75+0.35*rnd(), a=6.283*rnd(); g.fillStyle=tone(40+22*rnd(),0.55); g.beginPath(); g.ellipse(x-0.62*r,z+0.30*r,r,r*q,a,0,6.283); g.fill();
      g.fillStyle=tone(190+42*rnd(),0.88); g.beginPath(); g.ellipse(x,z,r*1.06,r*q*1.06,a,0,6.283); g.fill(); };   /* (a lump: its shadow shows on ONE side only. It was a dark ring round a light spot: from above the floor looked like a sheet of craters) */
    const nB=5200, nE=5200, nC=3600;
    for(let n=0;n<nB;n++) clod(box.x0+Wf*rnd(),box.z0+Df*rnd(),0.07+0.16*rnd()*rnd());
    for(let n=0;n<nE;n++){ const i=Math.floor(rnd()*C.N), th=C.th[i], side=rnd()<0.5?-1:1, d=C.hw[i]+0.4+3.2*rnd()*rnd(), a=1+3*rnd(); clod(C.x[i]-Math.sin(th)*side*d+Math.cos(th)*a*(rnd()-0.5),C.z[i]+Math.cos(th)*side*d+Math.sin(th)*a*(rnd()-0.5),0.07+0.2*rnd()*rnd()); }
    for(let k=0;k<40;k++){ const cx=box.x0+Wf*rnd(), cz=box.z0+Df*rnd(), R=1.5+5*rnd(); for(let n=0;n<nC/40;n++){ const a=6.283*rnd(), d=R*Math.sqrt(rnd()); clod(cx+Math.cos(a)*d,cz+Math.sin(a)*d,0.07+0.2*rnd()*rnd()); } } }
  /* 4. the lanes sit in the floor: the contact shade beside both shoulders (tight and dark at the foot, long and faint beyond), then a pale ridge of loose dirt just outside it */
  g.lineJoin="round"; g.lineCap="round";
  const shade=[[7.5,0.07],[4.4,0.10],[2.5,0.12],[1.3,0.14],[0.55,0.16]];
  for(const [w,a] of shade){ g.strokeStyle="rgba(24,16,10,"+a+")"; for(const L of lanePaths(C,w)){ g.lineWidth=2*L.w; g.stroke(L.p); } }
  /* 5. footprints and the broom marks right beside the lanes: short bars of crumbs along the shoulder, dry and pale */
  g.lineCap="butt"; for(let i=0;i<C.N;i+=3){ if(rnd()<0.45) continue; const x=C.x[i], z=C.z[i], th=C.th[i], side=rnd()<0.5?-1:1, d=C.hw[i]+0.9+1.6*rnd(), px=x-Math.sin(th)*side*d, pz=z+Math.cos(th)*side*d;
    if(!inBox(px,pz)) continue; g.strokeStyle=tone(rnd()<0.6?226:92,0.16+0.12*rnd()); g.lineWidth=0.12+0.2*rnd(); g.beginPath(); g.moveTo(px,pz); g.lineTo(px+Math.cos(th)*(1+3*rnd()),pz+Math.sin(th)*(1+3*rnd())); g.stroke(); }
  g.setTransform(1,0,0,1,0,0);
  /* 6. the grain: a value noise at two sizes (about 0.4 m and 1.6 m) so that the floor has dark and light crumbs the camera can read at twenty metres */
  const im=g.getImageData(0,0,Wc,Hc), d=im.data, LA=64, lat=[new Float32Array(LA*LA),new Float32Array(LA*LA)]; for(const a of lat) for(let i=0;i<a.length;i++) a[i]=rnd()*2-1;
  const smp=(a,u,v)=>{ const x=u*LA, y=v*LA, ix=Math.floor(x), iy=Math.floor(y), fx=x-ix, fy=y-iy, sx2=fx*fx*(3-2*fx), sy2=fy*fy*(3-2*fy), i0=(iy&63)*LA, i1=((iy+1)&63)*LA, x0=ix&63, x1=(ix+1)&63;
    return (a[i0+x0]*(1-sx2)+a[i0+x1]*sx2)*(1-sy2)+(a[i1+x0]*(1-sx2)+a[i1+x1]*sx2)*sy2; };
  const f1=Wf/0.4/LA, f2=Wf/1.6/LA, f3=Df/0.4/LA, f4=Df/1.6/LA;
  for(let y=0;y<Hc;y++){ const v=y/Hc; for(let x=0;x<Wc;x++){ const u=x/Wc, p=(y*Wc+x)*4, nz=1+0.30*smp(lat[0],u*f1*0.999,v*f3)+0.22*smp(lat[1],u*f2+0.37,v*f4+0.11); d[p]=Math.min(255,d[p]*nz); d[p+1]=Math.min(255,d[p+1]*nz); d[p+2]=Math.min(255,d[p+2]*nz); } }
  /* a DATA texture, not the canvas: the quality tiers shrink canvas textures to 512 and the clods would be gone (the rows are turned: canvas row 0 is the north edge, a data texture's row 0 the south edge) */
  const px=new Uint8Array(Wc*Hc*4); for(let y=0;y<Hc;y++) px.set(d.subarray(y*Wc*4,(y+1)*Wc*4),(Hc-1-y)*Wc*4);
  const t=new THREE.DataTexture(px,Wc,Hc,THREE.RGBAFormat); t.colorSpace=THREE.NoColorSpace; t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping; t.magFilter=THREE.LinearFilter; t.minFilter=THREE.LinearMipmapLinearFilter; t.generateMipmaps=true; t.anisotropy=lo?4:8; t.needsUpdate=true;
  mat.map=t; mat.color.multiplyScalar(K*(lo?1:1.4));   /* (the physically lit tiers are darker already: the lamps barely reach the floor) */ mat.needsUpdate=true;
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
  const t=new THREE.DataTexture(o,N,N,THREE.RGBAFormat); t.colorSpace=THREE.NoColorSpace; t.wrapS=t.wrapT=THREE.RepeatWrapping; t.magFilter=THREE.LinearFilter; t.minFilter=THREE.LinearMipmapLinearFilter; t.generateMipmaps=true; t.anisotropy=4; t.needsUpdate=true;
  return CLODT=t;
}
