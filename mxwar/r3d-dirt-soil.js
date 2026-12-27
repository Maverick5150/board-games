/* MOTOCROSS WAR 3D - THE SOIL STUDIO'S TILES (owner: dirt). The dirt's close-up is no longer noise: it was BUILT in a studio script (hundreds of thousands of crumbs and clods thrown with a power-law size on a height
   field, tyre prints with side knobs, slide marks, boot prints and grader lines pressed in, dust settled in the hollows) and stored as two small grey webp files a kind: art/soil-<kind>-<size>-h.webp (the height, 8 bit,
   0.14 m over 255 steps, -0.03 m at 0) and -t.webp (the tone: height and dampness already in it, 128 = the soil's own colour). Here they are fetched and decoded in the background and turned into the RGBA8 tiles
   the dirt shader reads (R tone, G / B the slope along / across, A cavity: r3d-dirt-tiles.js bake). No DOM except Image / canvas; nothing here is random.
   Kinds: loose tiles (3.2 m a side) tilled, loam (wet), clay, sand; packed tiles (4 m, the tyre tracks run along the lap) line, clayline (polished grooves), sandline. */
import {bake,looseTile,packedTile} from "./r3d-dirt-tiles.js";
export const LOOSE_M=3.2, PACKED_M=4.0;
const LOOSE={tilled:1,loam:1,clay:1,sand:1}, PACKED={line:1,clayline:1,sandline:1}, HI={tilled:1,line:1};   /* the kinds that also have a 1024 version for the tiers above the TV */
const BASE=new URL("./art/",import.meta.url).href, STORE={}, WAIT={};
function px(url){
  return fetch(url).then(r=>{ if(!r.ok) throw new Error(url); return r.blob(); }).then(b=>createImageBitmap(b,{colorSpaceConversion:"none"})).then(bm=>{
    const W=bm.width, H=bm.height, cv=typeof OffscreenCanvas!=="undefined"?new OffscreenCanvas(W,H):Object.assign(document.createElement("canvas"),{width:W,height:H}), cx=cv.getContext("2d",{willReadFrequently:true}); cx.drawImage(bm,0,0);
    const d=cx.getImageData(0,0,W,H).data, o=new Uint8Array(W*H); for(let i=0;i<W*H;i++) o[i]=d[i*4]; if(bm.close) bm.close(); return {w:W,d:o}; });
}
/* the RGBA8 tile of a kind at a size (null until it is loaded) */
export function soilTile(kind,W){ const e=STORE[kind+W]; return e&&e.tile||null; }
export function hasHi(kind){ return !!HI[kind]; }
/* start fetching a kind (once); returns a promise of the tile; cb(tile) is called when it is there */
export function wantSoil(kind,W,cb){
  const key=kind+W; let e=STORE[key];
  if(!e){ e=STORE[key]={tile:null,cb:[],bad:false,t0:0};
    if(LOOSE[kind]||PACKED[kind]){ /* the loose kinds are built by code now (r3d-dirt-tiles.js looseTile: crumbs of all sizes in clusters; the studio's loose scans read as torn paper): nothing to fetch */
      const W2=W>512?1024:512; setTimeout(()=>{ try{ e.tile=LOOSE[kind]?looseTile(kind,W2):packedTile(kind,W2); e.W=W2; e.cb.splice(0).forEach(f=>{ try{ f(e.tile,W2); }catch(x){} }); }catch(x){ e.bad=true; } },0); return e.tile?e:(cbAdd(e,cb),e); }
    const loose=!!LOOSE[kind], L=loose?LOOSE_M:PACKED_M, go=(n)=>{ Promise.all([px(BASE+"soil-"+kind+"-"+W+"-h.webp"),px(BASE+"soil-"+kind+"-"+W+"-t.webp")]).then(r=>{
        const h=r[0], t=r[1], N=h.w*h.w, hm=new Float32Array(N), tn=new Float32Array(N); for(let i=0;i<N;i++){ hm[i]=h.d[i]/255*0.14-0.03; tn[i]=t.d[i]/128; }
        e.tile=bake(hm,tn,h.w,L/h.w,L/h.w,loose?0.85:1.0,loose?16:9,Math.max(2,Math.round(h.w/(loose?64:70)))); e.W=h.w; e.cb.splice(0).forEach(f=>{ try{ f(e.tile,h.w); }catch(x){} }); },()=>{ if(n<3) setTimeout(()=>go(n+1),[800,2500,7000][n]); else e.bad=true; }); };
    go(0); }
  cbAdd(e,cb);
  return e;
}
function cbAdd(e,cb){ if(cb){ if(e.tile) cb(e.tile,e.W); else e.cb.push(cb); } }
export function soilPending(kind,W){ const e=STORE[kind+W]; return !!e&&!e.tile&&!e.bad; }
/* which kinds a venue's soil asks for: [loose, packed] */
export function soilKinds(look){
  look=look||{}; const s=look.soil; let n=s==="sand"?"sand":s==="clay"?"clay":s==="loam"?"tilled":"tilled", p=s==="sand"?"sandline":s==="clay"?"clayline":"line";
  if(look.trk){ const h=look.trk[1], r=parseInt(h.slice(1,3),16), g=parseInt(h.slice(3,5),16), b=parseInt(h.slice(5,7),16), lum=(r*0.3+g*0.59+b*0.11)/255, sat=(Math.max(r,g,b)-Math.min(r,g,b))/Math.max(1,Math.max(r,g,b));
    if(lum>0.40&&sat<0.38){ n="sand"; p="sandline"; } else if(r>g*1.45&&lum>0.22){ n="clay"; p="clayline"; } else if(lum<0.18){ n=look.wet||look.rain?"loam":"tilled"; } }
  if(look.wet||look.rain) n=n==="sand"?"sand":"loam";
  return [n,p];
}
