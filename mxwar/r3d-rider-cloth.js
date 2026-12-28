/* MOTOCROSS WAR 3D — THE RIDERS' CLOTH (owner: rider apparel). ONE sheet, art/rider-cloth.webp (1024 x 768), baked offline from a cloth simulation: a loose
   jersey, a sleeve and a trouser leg as particle meshes of about a centimetre, cut a little larger than this rider (r3d-rider-model.js), the body moving from
   standing into its riding pose (r3d-rider-pose.js: seated, arms on the bar) under gravity and 6 m/s of wind from the front, so the cloth buckles where a joint
   closes (elbow, armpit, waist, hip, the back of the knee) and is pulled smooth where it stretches (the faces package, second bake: the jersey cut looser over the lower
   back and longer there, its hem tucked into the trousers, so it rolls above the belt and falls in folds at the sides; light and dark about the cloth's own middle); then the seams, the cuffs, the ribbed collar, the leather
   inside the knee, the stretch ribs above it, a patch on the hip. Laid out in the shader's own coordinates of each part (r3d-rider-apparel.js: the jersey's
   front and back from the rest pose, the sleeve and the leg round their bone): R and G the normal (along u and along v, 128 = flat), B light and dark (128 =
   as it is). The back of the jersey is there three times: calm, and two moments of its flutter at speed, mixed by the shader. It lies under every layout and
   colour (the gear atlas only paints). Loaded once for the page and kept: the FIRE TV tier keeps half of it (512 x 384, 1 MB with its mipmaps); until it is
   here the folds are off (a flat texel). Plain module. */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;

export const CLOTH_W=1024, CLOTH_H=768;
/* the regions of the sheet (px): x, y, w, h; 512 px a metre (the jersey 0.52 x 0.60 m, the sleeve 0.39 m round x 0.66 m, the leg 0.60 m round x 0.675 m) */
const RG={JF:[0,0,266,307],JB0:[274,0,266,307],JB1:[548,0,266,307],SL:[822,0,200,338],JB2:[0,346,266,307],PT:[274,346,307,346]};
export const CLOTH_R={}; for(const k in RG){ const r=RG[k]; CLOTH_R[k]=[r[0]/CLOTH_W,r[1]/CLOTH_H,r[2]/CLOTH_W,r[3]/CLOTH_H]; }

const SHEET={};
export const FOLDS=[2.0,1.45,1.0,0], BIG=new THREE.Vector4(0,0,0,0);   /* (L9: the phone's picture: folds that read at racing distance: a fold's floor a third darker, its ridge a third lighter; 1.4 and 0.95 before) */
function flat(){ const t=new THREE.DataTexture(new Uint8Array([128,128,128,255]),1,1,THREE.RGBAFormat); t.needsUpdate=true; return t; }
/* the sheet for a set of riders: G.cloth = {value: texture}, G.clothG = {value: (strength of the folds, of the light and dark, of the knit near the lens, 0)}; small = the FIRE TV tier */
export function clothSheet(G,small){
  const key=small?"s":"b", S=SHEET[key]||(SHEET[key]={tex:null,wait:[],busy:false});
  const on=()=>small?[1.25,0.95,0.0,0]:FOLDS;   /* (the folds' normal; their light and dark: a fold's floor 20 % darker, its ridge 20 % lighter; the knit) */
  G.cloth={value:S.tex||flat()}; G.clothG={value:small?new THREE.Vector4(0,0,0,0):BIG}; if(S.tex) G.clothG.value.fromArray(on());
  if(S.tex) return G;
  S.wait.push(G);
  if(!S.busy&&typeof fetch==="function"&&typeof createImageBitmap==="function"){ S.busy=true;
    const url=new URL("./art/rider-cloth.webp?g=143",import.meta.url).href, w=small?CLOTH_W/2:CLOTH_W, h=small?CLOTH_H/2:CLOTH_H;
    fetch(url).then(r=>{ if(!r.ok) throw new Error("cloth "+r.status); return r.blob(); })
      .then(b=>createImageBitmap(b,{colorSpaceConversion:"none",premultiplyAlpha:"none",resizeWidth:w,resizeHeight:h,resizeQuality:"high"}))
      .then(bm=>{ let img=bm;
        if(bm.width!==w){ const c=document.createElement("canvas"); c.width=w; c.height=h; c.getContext("2d").drawImage(bm,0,0,w,h); img=c; if(bm.close) bm.close(); }   /* (a browser that ignores the size: the half is drawn here) */
        const t=new THREE.Texture(img); t.flipY=false; t.colorSpace=THREE.NoColorSpace; t.generateMipmaps=true; t.minFilter=THREE.LinearMipmapLinearFilter; t.magFilter=THREE.LinearFilter;
        t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping; t.anisotropy=small?1:4; t.needsUpdate=true; S.tex=t;
        for(const g of S.wait){ const old=g.cloth.value; g.cloth.value=t; g.clothG.value.fromArray(on()); if(old&&old!==t) old.dispose(); }
        S.wait.length=0; })
      .catch(()=>{ S.busy=false; S.wait.length=0; });   /* (no sheet: the riders keep their flat cloth; a later set of riders tries again) */
  }
  return G;
}
