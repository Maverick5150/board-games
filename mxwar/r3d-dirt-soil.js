/* MOTOCROSS WAR 3D - THE SOIL STUDIO'S TILES (owner: dirt).
   THE LOOSE SOILS are not painted and not noise: a studio script threw a quarter of a million crumbs and lumps (1.6 mm to 9 cm, a power law, in uneven patches, their skins broken) on a height field, let them creep to their angle of rest and
   dust settle between them, dried their tops, and then lit the heap with a sun of 26 degrees and the sky: every lump has its lit side and its own soft shadow. art/dirt-<kind>-<size>.webp, one grey picture twice as high as wide:
   above the LIGHT (the square root of light / 3; 1 = the soil's own middle), below the HEIGHT (0.12 m over 255 steps, -0.04 m at 0). Kinds: tilled (churned dry dirt), loam (wet clumps that have slumped), clay (it breaks in chunks),
   sand (soft heaps, little balls). 512 for the TV, 1024 for the tiers above it; only the one a place needs is fetched. A place's sun stands anywhere: the shader turns the tile toward it (r3d-dirt-light.js sunTurn), so its light is right
   everywhere on the lap without a read more.
   THE PACKED SOILS (line, clayline: polished grooves, sandline; 4 m a side, their tyre tracks run along the lap) are built by code: r3d-dirt-tiles.js packedTile. Nothing here is random; pictures only. */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
import {looseTile,packedTile} from "./r3d-dirt-tiles.js";
import {clodFieldSteps} from "./r3d-dirt-clods.js";
import {clodMips} from "./r3d-floor.js";
const THREE=THREE_NS;
export const LOOSE_M=3.2, PACKED_M=4.0;
const LOOSE={tilled:1,loam:1,clay:1,sand:1}, PACKED={line:1,clayline:1,sandline:1}, HI={line:1};   /* the packed kind that also has a 1024 version for the tiers above the TV */
const BASE=new URL("./art/",import.meta.url).href, STORE={};
export function hasHi(kind){ return !!HI[kind]; }
/* the RGBA8 tile of a kind at a size, built once in the background: cb(tile, W) when it is there */
export function wantSoil(kind,W,cb){
  const key=kind+W; let e=STORE[key];
  if(!e){ e=STORE[key]={tile:null,cb:[],bad:!(LOOSE[kind]||PACKED[kind])}; const W2=W>512?1024:512;
    if(!e.bad) setTimeout(()=>{ try{ e.tile=LOOSE[kind]?looseTile(kind,W2):packedTile(kind,W2); e.W=W2; e.cb.splice(0).forEach(f=>{ try{ f(e.tile,W2); }catch(x){} }); }catch(x){ e.bad=true; } },0); }
  if(cb){ if(e.tile) cb(e.tile,e.W); else e.cb.push(cb); }
  return e;
}
/* ---- the loose soils: a texture per kind and size, one flat texel until its picture is there (then the same object holds the soil: every material that has it follows). R = the light (x 3), G / B = the slopes toward the sun and across,
   A = how much of a lump is there (its crown, and its shadow at three quarters), its mip chain made here so the lumps keep their light at a distance (r3d-floor.js clodMips) ---- */
const SUN={}, MIP=[0,0.5,1.0,1.3,1.2,0.8,0.4], MIPH=[0,0.45,1.0,1.7,2.0,1.8,1.2,0.6];   /* (MIPH, the PS5 look: the lit tiers' own chain: the clods keep their lit side and their shade out to the middle distance; the TV's stays) */
const run=(it,done)=>{ const go=()=>{ let r; try{ r=it.next(); }catch(e){ return; } if(r.done) done(r.value); else setTimeout(go,0); }; setTimeout(go,0); };   /* (in slices: the page stays alive) */
function* fromPicture(d,W){
  const N=W*W, m=LOOSE_M/W, o=new Uint8Array(N*4), h=new Float32Array(N); for(let i=0;i<N;i++){ const v=d[i*4]/255; o[i*4]=Math.round(v*v*255); h[i]=d[(N+i)*4]/255*0.12-0.04; } yield;
  /* the mean height round a place (a box of 7 cm, both ways) */ const R=Math.max(2,Math.round(0.035/m)), K=W-1, a=new Float32Array(N), b=new Float32Array(N), n=2*R+1;
  for(let y=0;y<W;y++){ let s=0, r=y*W; for(let x=-R;x<=R;x++) s+=h[r+(x&K)]; for(let x=0;x<W;x++){ a[r+x]=s/n; s+=h[r+((x+R+1)&K)]-h[r+((x-R)&K)]; } } yield;
  for(let x=0;x<W;x++){ let s=0; for(let y=-R;y<=R;y++) s+=a[(y&K)*W+x]; for(let y=0;y<W;y++){ b[y*W+x]=s/n; s+=a[((y+R+1)&K)*W+x]-a[((y-R)&K)*W+x]; } } yield;
  const q=0.5/(2*m)*255; for(let y=0;y<W;y++){ const r=y*W, r0=((y-1)&K)*W, r1=((y+1)&K)*W; for(let x=0;x<W;x++){ const i=r+x, p=i*4, gx=(h[r+((x+1)&K)]-h[r+((x-1)&K)])*q+127.5, gy=(h[r1+x]-h[r0+x])*q+127.5, c=(h[i]-b[i])/0.016, l=o[p]/85;
      o[p+1]=gx<0?0:gx>255?255:gx; o[p+2]=gy<0?0:gy>255?255:gy; o[p+3]=255*Math.min(1,Math.max(c,l<0.6?0.75*(1-l/0.6):0,0)); } } yield;
  return {o:o,H:W>512?Uint8Array.from({length:N},(_,i)=>d[(N+i)*4]):null,mips:yield* clodMips(o,W,W>512?MIPH:MIP)}; }
function* fromCode(W){ const o=yield* clodFieldSteps(W,LOOSE_M,{seed:90211,lx:1,lz:0,elev:0.47,amb:0.34,size:0.62,hi:1.0}); return {o:o,mips:yield* clodMips(o,W,MIP)}; }   /* (no picture to be had: the clods made by arithmetic) */
export function sunTile(kind,hi){
  if(!LOOSE[kind]) kind="tilled"; const W=hi?1024:512, key=kind+W; if(SUN[key]) return SUN[key];
  const t=SUN[key]=new THREE.DataTexture(new Uint8Array([85,128,128,96]),1,1,THREE.RGBAFormat); t.colorSpace=THREE.NoColorSpace; t.wrapS=t.wrapT=THREE.RepeatWrapping; t.magFilter=THREE.LinearFilter; t.minFilter=THREE.LinearMipmapLinearFilter; t.generateMipmaps=false; t.anisotropy=hi?8:4; t.needsUpdate=true;
  if(hi){ const h=t.userData.H=new THREE.DataTexture(new Uint8Array([85]),1,1,THREE.RedFormat); h.colorSpace=THREE.NoColorSpace; h.wrapS=h.wrapT=THREE.RepeatWrapping; h.magFilter=THREE.LinearFilter; h.minFilter=THREE.LinearMipmapLinearFilter; h.generateMipmaps=true; h.unpackAlignment=1; h.needsUpdate=true; }   /* (the lumps' height, 0.12 m over 0 .. 1, the ground at a third: the relief near the lens, r3d-track.js GL_REL) */
  const put=w=>r=>{ t.dispose(); t.image={data:r.o,width:w,height:w}; t.mipmaps=r.mips; t.needsUpdate=true; t.userData.ok=true; const h=t.userData.H; if(h&&r.H){ h.dispose(); h.image={data:r.H,width:w,height:w}; h.needsUpdate=true; } };
  const get=n=>{ fetch(BASE+"dirt-"+kind+"-"+W+".webp").then(r=>{ if(!r.ok) throw new Error("dirt "+r.status); return r.blob(); }).then(b=>createImageBitmap(b,{colorSpaceConversion:"none"})).then(bm=>{
      const cv=typeof OffscreenCanvas!=="undefined"?new OffscreenCanvas(W,2*W):Object.assign(document.createElement("canvas"),{width:W,height:2*W}), cx=cv.getContext("2d",{willReadFrequently:true}); cx.drawImage(bm,0,0,W,2*W); if(bm.close) bm.close(); run(fromPicture(cx.getImageData(0,0,W,2*W).data,W),put(W)); })
    .catch(()=>{ if(n<3) setTimeout(()=>get(n+1),[700,2000,5000][n]); else run(fromCode(512),put(512)); }); };
  get(0); return t;
}
/* which kinds a venue's soil asks for: [loose, packed] */
export function soilKinds(look){
  look=look||{}; const s=look.soil; let n=s==="sand"?"sand":s==="clay"?"clay":"tilled", p=s==="sand"?"sandline":s==="clay"?"clayline":"line";
  if(look.trk){ const h=(look.trk0||look.trk)[1], r=parseInt(h.slice(1,3),16), g=parseInt(h.slice(3,5),16), b=parseInt(h.slice(5,7),16), lum=(r*0.3+g*0.59+b*0.11)/255, sat=(Math.max(r,g,b)-Math.min(r,g,b))/Math.max(1,Math.max(r,g,b));
    if(s!=="hardpack"&&lum>0.40&&sat<0.42){ n="sand"; p="sandline"; } else if(r>g*1.5&&lum>0.22){ n="clay"; p="clayline"; } else if(lum<0.232){ n="loam"; } }   /* (Pala and Glen Helen are pale too, but they are hard ground, ripped and watered, not sand) */
  if(look.wet||look.rain) n=n==="sand"?"sand":"loam";
  return [n,p];
}
