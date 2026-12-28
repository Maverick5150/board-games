/* MOTOCROSS WAR 3D — THE BIKE (owner: bike): a modern 450 cc four-stroke Supercross bike, an ORIGINAL design (no logos, no sponsor marks, no brand
   shapes; the team is the colours). Geometry: r3d-bike-model.js (an aluminium twin-spar frame, engine cases, cylinder and head, shrouds over the
   radiators, tank, seat, side panels, rear fender, the exhaust header into a muffler on the right, a fork with gold lower legs and guards, triple clamps,
   bars with a crossbar pad, grips, levers and a master cylinder, wave brake discs and calipers, chain and sprockets, an aluminium swingarm, the rear shock
   with its coloured coil spring, the linkage, footpegs, knobby tyres with real knobs on the close level of detail). Three levels of detail, drawn through
   InstancedMesh (every rider shares one draw call per part): LOD 0 close (< 12 m), LOD 1 mid (< 38 m), LOD 2 far (one static mesh). One shader: physically
   based (MeshStandardMaterial) with baked per-vertex material (metalness, roughness, which colour, ambient occlusion), the team colours from instance
   attributes, a livery mask for the graphics, a procedural night-stadium environment for the reflections, and MUD that builds up on the lower parts.
   Reduce effects / the Fire TV tier (lo) uses only LOD 1 and 2 and a Lambert version of the same shader.
   Bike local axes: +X forward, +Y up, +Z right (heading th: rotation.y = -th; roll + = lean right; pitch + = nose up; Euler order YZX).
   createBike(n, lo, mk, q) -> M: mk(geo, count, material) is the instancing glue of r3d-riders.js (an InstancedMesh added to the riders' group). M holds every
   InstancedMesh as M["bk<lod>_<part>"] and the bike's own state as M.bk. colorBike(M, i, R): R = {color, accent}. poseBike(M, i, B, st): B = the bike's world
   Matrix4; reads st.compF / compR (suspension compression, m), st.spinF / spinR (wheel spin, rad), st.lodD (distance to the camera, m: picks the level of detail),
   st.mud (0..1), st.steer (rad, + right; when absent it is worked out from the track's curvature st.k). hideBike(M, i). */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;
import {LENS,RIM_FS,bone,canvas,clamp,MAT as KIT,getKitTier,MX_KEEP,MX_MASK,KEEP_VS_DECL,KEEP_VS_SET,KEEP_FS_DECL} from "./r3d-util.js";
import {BIKE,KICK,CTL,kickTip,buildBike,buildFarBike,buildWheel,buildBlurDisc,triCount,UA,A0,ARM} from "./r3d-bike-model.js";
export {BIKE,KICK,kickTip};

import {PLATE} from "./r3d-bike-model.js";
import {rimFS as KEY_RIM,edgeOf,GEAR} from "./r3d-key.js";
import {liveryTexture,hash,BREG,BL} from "./r3d-gear.js";   /* number 30: the printed graphics */
import {period,PAL,packLook,plateOf} from "./r3d-era.js";   /* the older seasons: the makers' colours by year, the frame, seat, rims, engine and fenders of each bike, the plates of the class */
import {sideOf} from "./r3d-era-bike.js";
import {eraLivery} from "./r3d-era-livery.js";

/* ---------------- textures (made once per page, shared by every race) ---------------- */
const TEX={};
/* the night stadium as seen from the track: dark sky, a bright band of lights and crowd round the horizon, four light banks high up, the sun's own spot, a warm dirt floor.
   An equirectangular canvas: three.js turns it into a prefiltered environment on first use. */
function envTexture(size){
  const w=size, h=size/2, c=canvas(w,h), x=c.getContext("2d"), px=u=>u*w, py=v=>(1-v)*h;
  const g=x.createLinearGradient(0,0,0,h); g.addColorStop(0,"#05070d"); g.addColorStop(0.22,"#0b1020"); g.addColorStop(0.40,"#1b2440"); g.addColorStop(0.49,"#3a3350"); g.addColorStop(0.5,"#4a3a2c"); g.addColorStop(0.75,"#3a2b1d"); g.addColorStop(1,"#1d140d");
  x.fillStyle=g; x.fillRect(0,0,w,h);
  /* the crowd and the stand lights: a bright warm band with many small lights */
  const band=x.createLinearGradient(0,py(0.64),0,py(0.50)); band.addColorStop(0,"rgba(255,206,140,0)"); band.addColorStop(0.5,"rgba(255,206,140,0.55)"); band.addColorStop(1,"rgba(120,80,50,0.25)"); x.fillStyle=band; x.fillRect(0,py(0.64),w,py(0.50)-py(0.64));
  let s=7; const rnd=()=>{ s=(s*16807)%2147483647; return s/2147483647; };
  for(let k=0;k<Math.round(w*0.9);k++){ x.fillStyle="rgba(255,"+(200+Math.round(rnd()*50))+","+(120+Math.round(rnd()*90))+","+(0.35+rnd()*0.6).toFixed(2)+")"; x.fillRect(rnd()*w,py(0.50+rnd()*0.14),1+rnd()*2,1+rnd()); }
  /* four light banks high up (the stadium's towers) and a row of ring lights */
  [0.04,0.30,0.56,0.80].forEach(u=>{ x.fillStyle="rgba(255,250,235,1)"; x.fillRect(px(u)-w*0.035,py(0.80),w*0.07,h*0.08); x.fillStyle="rgba(255,244,215,0.55)"; x.fillRect(px(u)-w*0.05,py(0.82),w*0.10,h*0.12); });
  x.fillStyle="rgba(255,240,210,0.9)"; for(let k=0;k<24;k++) x.fillRect(px(k/24+0.01),py(0.665),w*0.016,h*0.012);
  /* the sun's key light (the scene's directional light comes from azimuth 0.918, elevation 0.7175) */
  const sg=x.createRadialGradient(px(0.918),py(0.7175),1,px(0.918),py(0.7175),h*0.10); sg.addColorStop(0,"rgba(255,248,230,1)"); sg.addColorStop(0.35,"rgba(255,236,200,0.85)"); sg.addColorStop(1,"rgba(255,230,190,0)"); x.fillStyle=sg; x.fillRect(px(0.918)-h*0.12,py(0.7175)-h*0.12,h*0.24,h*0.24);
  const t=new THREE.CanvasTexture(c); t.mapping=THREE.EquirectangularReflectionMapping; t.colorSpace=THREE.SRGBColorSpace; t.generateMipmaps=false; t.minFilter=THREE.LinearFilter; t.magFilter=THREE.LinearFilter; return t;
}
/* THE GRAPHICS (number 30, part A; they were three plain areas a side): r3d-gear.js liveryTexture: four designs with the game's own words, both sides, the fenders, the fork guards; the shader finds the place from the model position, so every level of
   detail wears the same. Original art, no real brand. */
/* THE MUD FIELD (milestone 2): one tileable RGBA texture made once per page from a private seeded generator: r = splats flung back off the wheels (ellipses 1.7x longer
   along the bike, each with a "level": a splat shows once st.mud passes its level, and it grows with st.mud: the value is a dome, the shader thresholds it), small satellite
   drops round the big ones; g = smooth noise (6 and 24 cells a tile), b = finer noise (32 and 96 cells). Mipmapped, so a distant bike shows the mean, never a shimmer. */
function mudTexture(S){
  let sd=20261018; const rnd=()=>{ sd=(sd*16807)%2147483647; return sd/2147483647; };
  const R=new Float32Array(S*S);
  const dome=(cx,cy,r,v,ax)=>{ const x0=Math.floor(cx-r*ax), x1=Math.ceil(cx+r*ax), y0=Math.floor(cy-r), y1=Math.ceil(cy+r);
    for(let y=y0;y<=y1;y++) for(let x=x0;x<=x1;x++){ const dx=(x+0.5-cx)/ax, dy=y+0.5-cy, q=(dx*dx+dy*dy)/(r*r); if(q>=1) continue; const val=v*(1-q), k=((y%S+S)%S)*S+((x%S+S)%S); if(val>R[k]) R[k]=val; } };
  const n=Math.round(S*S/420);
  for(let k=0;k<n;k++){ const cx=rnd()*S, cy=rnd()*S, r=(0.006+0.022*Math.pow(rnd(),1.6))*S, v=1-0.97*rnd(); dome(cx,cy,r,v,1.7);
    const nd=Math.floor(rnd()*4); for(let j=0;j<nd;j++){ const a=rnd()*6.2832, dd=r*(1.25+rnd()*1.3); dome(cx+Math.cos(a)*dd*1.7,cy+Math.sin(a)*dd,r*(0.12+0.18*rnd()),v*(0.75+0.25*rnd()),1.3); } }
  const lattice=P=>{ const g=new Float32Array(P*P); for(let i=0;i<P*P;i++) g[i]=rnd(); return g; };
  const vn=(g,P,x,y)=>{ const fx=x*P/S, fy=y*P/S, ix=Math.floor(fx), iy=Math.floor(fy); let tx=fx-ix, ty=fy-iy; tx=tx*tx*(3-2*tx); ty=ty*ty*(3-2*ty);
    const a=g[(iy%P)*P+(ix%P)], b=g[(iy%P)*P+((ix+1)%P)], c=g[((iy+1)%P)*P+(ix%P)], d=g[((iy+1)%P)*P+((ix+1)%P)]; return (a+(b-a)*tx)+((c+(d-c)*tx)-(a+(b-a)*tx))*ty; };
  const g6=lattice(6), g24=lattice(24), g32=lattice(32), g96=lattice(96), D=new Uint8Array(S*S*4);
  for(let y=0;y<S;y++) for(let x=0;x<S;x++){ const k=y*S+x, j=k*4;
    D[j]=Math.round(Math.min(1,R[k])*255); D[j+1]=Math.round((vn(g6,6,x,y)*0.65+vn(g24,24,x,y)*0.35)*255); D[j+2]=Math.round((vn(g32,32,x,y)*0.6+vn(g96,96,x,y)*0.4)*255); D[j+3]=255; }
  const t=new THREE.DataTexture(D,S,S,THREE.RGBAFormat,THREE.UnsignedByteType); t.colorSpace=THREE.NoColorSpace; t.wrapS=t.wrapT=THREE.RepeatWrapping; t.anisotropy=4;
  t.generateMipmaps=true; t.minFilter=THREE.LinearMipmapLinearFilter; t.magFilter=THREE.LinearFilter; t.needsUpdate=true; return t;
}
/* (package 3) THE PLASTICS KEEP THEIR COLOUR IN FULL LIGHT: the floodlight is so strong that every plastic facing it ran into the top of the picture: white fenders and plates glowed, red turned pink and flat, and the clear
   coat's lines of light had no room to show. The plain (diffuse) light on a clean plastic rolls off above 0.45 toward 1.0, all channels together (the hue stays); the coat's highlights are added after it, untouched. The film
   curve and the key light are not changed */
const BK_KNEE='{ vec3 bkDf=reflectedLight.directDiffuse+reflectedLight.indirectDiffuse; float bkDm=max(bkDf.r,max(bkDf.g,bkDf.b)); if(bkDm>0.45){ float bkDn=0.45+(bkDm-0.45)/(1.0+(bkDm-0.45)/0.55); float bkDs=mix(1.0,bkDn/bkDm,bkPl*(1.0-mudK)); reflectedLight.directDiffuse*=bkDs; reflectedLight.indirectDiffuse*=bkDs; } }';
function tex(lo){ const k=lo?"lo":"hi"; if(!TEX[k]) TEX[k]={env:lo?null:envTexture(256),mud:mudTexture(lo?256:512),mudS:lo?256:512}; return TEX[k]; }
export const mudOf=()=>tex(false).mud;   /* (L9: the riders wear the same mud: r3d-rider-apparel.js) */
/* [live] the bike's once-a-page textures made ahead (race3d.js V.prepareWorld calls it in a task of its own, so the first race's riders take less time to build) */
export function warmBike(lo){ tex(!!lo); }

/* THE NUMBER ON THE SIDE PANELS AND THE FRONT PLATE (milestone 2): a per-race atlas, one cell per rider, two masks: r = the number background, g = the numerals (number 30, second round: nothing but the number, as heavy and as big as the plate
   takes, three quarters of its height; the small name and the border are gone, two bytes a pixel instead of four: half as fine again for the same memory). The shader projects the cell onto both side panels (mirrored on the left so it reads the right way), paints the class colours (PLATE_CLASS: 450 = white
   with black numerals; the points leader's red plate with white numerals from the rider's st.red, no redraw), and the mud and the clear coat go over it like the rest of the plastic. */
const DEC={x0:-0.545,w:0.240,y0:0.819,h:0.120,k:0.20};   /* the side-panel number: on the wedge, its foot rising toward the tail with the seat (k; y0 = at the back end) */
export const PLATE_CLASS={"450":{bg:"#c8c4ba",fg:"#121216"},"250":{bg:"#121216",fg:"#ece9e0"},red:{bg:"#c8101c",fg:"#f4f2ee"}};   /* (package 3: "the white plates glow": an off-white plastic, #f4f1e8 before; on the TV the front plate was still the brightest thing on the bike) */
/* package 3: THE FRAME'S COLOUR by the make (the team colour is the make's own, art.js MK): 0 satin aluminium (Honda, Yamaha, Kawasaki, Suzuki, every other make and every bike before 2000), 1 KTM's orange, 2 GasGas red,
   3 Husqvarna blue (painted chromoly, from 2014): the frame's spars, head tube and cradle are tint 3 (r3d-bike-model.js MAT.frame) */
const FRAME_COL=["#8a8e94","#e0621c","#a3121e","#22408a"], FRAME_MK={"#ff7a1a":1,"#a8101c":2,"#f2f4f8":3};
function frameOf(K,R){ const f=FRAME_MK[String(R.base||R.color||"").toLowerCase()]||0, y=K.year||2025; return y<2000||(f===3&&y<2014)?0:f; }
let plateClass="450", plateOv=null;
/* 2026-12-27 (K2): the number plate of a small-class race (looks.json: 125 = black plate, white numerals; the 250 class of 1994 and later the same; the old 250 class = white, black numerals, as the year's plate has it): null = the year's plate */
export function setPlateOverride(c){ plateOv=c&&PLATE_CLASS[c]?PLATE_CLASS[c]:null; }
export function setPlateClass(c){ plateClass=PLATE_CLASS[c]?String(c):"450"; }
function rrect(x,px,py,w,h,r){ x.beginPath(); x.moveTo(px+r,py); x.lineTo(px+w-r,py); x.quadraticCurveTo(px+w,py,px+w,py+r); x.lineTo(px+w,py+h-r); x.quadraticCurveTo(px+w,py+h,px+w-r,py+h); x.lineTo(px+r,py+h); x.quadraticCurveTo(px,py+h,px,py+h-r); x.lineTo(px,py+r); x.quadraticCurveTo(px,py,px+r,py); x.closePath(); }
function decalAtlas(n,lo){
  const CW=lo?96:192, CH=lo?48:96, cols=8, rows=Math.max(1,Math.ceil(n/cols)), W=cols*CW, H=rows*CH, c=canvas(CW,CH), x=c.getContext("2d",{willReadFrequently:true}), px=new Uint8Array(W*H*2);
  const t=new THREE.DataTexture(px,W,H,THREE.RGFormat,THREE.UnsignedByteType); t.colorSpace=THREE.NoColorSpace; t.anisotropy=4; t.generateMipmaps=true; t.minFilter=THREE.LinearMipmapLinearFilter; t.magFilter=THREE.LinearFilter; t.needsUpdate=true;
  return {c:c,x:x,t:t,px:px,W:W,H:H,CW:CW,CH:CH,cols:cols,rows:rows};
}
function drawDecal(D,i,R){
  const x=D.x, W=D.CW, H=D.CH, num=String(R.num==null?"":R.num);
  x.setTransform(1,0,0,1,0,0); x.globalCompositeOperation="source-over"; x.fillStyle="#000"; x.fillRect(0,0,W,H); x.globalCompositeOperation="lighter";
  x.fillStyle="rgb(255,0,0)"; rrect(x,1,1,W-2,H-2,H*0.13); x.fill();
  x.fillStyle=x.strokeStyle="rgb(0,255,0)"; x.textAlign="center"; x.textBaseline="alphabetic"; x.lineJoin="round"; x.font="italic 900 100px Manrope, system-ui, sans-serif";
  const m=x.measureText(num), w=m.width||1, up=m.actualBoundingBoxAscent||72, sy=H*0.74/up, sx=Math.min(sy*1.12,(W*0.93)/w); x.setTransform(sx,0,-0.0*sy,sy,W/2,H*0.5+up*sy/2); x.lineWidth=5; x.strokeText(num,0,0); x.fillText(num,0,0); x.setTransform(1,0,0,1,0,0);
  const q=x.getImageData(0,0,W,H).data, ox=(i%D.cols)*W, oy=D.H-(Math.floor(i/D.cols)+1)*H;   /* (the texture's first row is its lowest: the shader's v runs up) */
  for(let r=0;r<H;r++) for(let k=0;k<W;k++){ const a=(r*W+k)*4, o=((oy+H-1-r)*D.W+ox+k)*2; D.px[o]=q[a]; D.px[o+1]=q[a+1]; }
  D.t.needsUpdate=true;
}
/* a team's graphic style (0..3: which mask takes which colour, and the fine pattern) from its colour, so a team's bikes match */
function styleOf(col){ let h=43; const s=String(col||"").toLowerCase(); for(let i=0;i<s.length;i++) h=Math.imul(h^s.charCodeAt(i),16777619)>>>0; return (h>>>7)%4; }   /* (the seven modern makes spread over the four styles, at most two a style)

/* ---------------- the material ---------------- */
/* integer hashes (no float hash: frames stay byte-identical), value noise, the mud splats (one splat at most per cell, its size, place and presence from one hash); every high-frequency term fades to its mean where a pixel covers more than a cell (no shimmer on the FIRE TV tier, which has no anti-aliasing) */
const GLSL_LIB=[
"uint bkU(uvec3 v){ v=v*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; v^=v>>16u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; return v.x^v.y^v.z; }",
""].join("\n");
/* brief 100, THE KICK LEVER: the lever (aMat kind 7) is turned about its pivot by the stroke s (0..1 of KICK.DEL) and its foot bar folded about the knuckle (f 0 folded .. 1 out); both are carried in the instance colour of the bike's slot:
   instanceColor.b = mud (below 1) + 2 * code, code 0 = at rest (folded, ready), else 1 + round(s * 63) + 64 * round(f * 3) (r3d-bike.js kickCode) */
const f4=n=>n.toFixed(5);
const C3=h=>{ const c=new THREE.Color(h); return "vec3("+c.r.toFixed(4)+","+c.g.toFixed(4)+","+c.b.toFixed(4)+")"; };   /* a colour of the picture as the shader's own (linear) number */
const KICK_GLSL=["vec3 bkKick(vec3 p,float s,float f,float foot,float pos){ vec3 q=p;",
"  if(foot>0.5){ vec3 T=vec3("+f4(KICK.PX+KICK.ARM*Math.cos(KICK.TH0))+","+f4(KICK.PY+KICK.ARM*Math.sin(KICK.TH0))+","+f4(KICK.ZB)+")*pos, n=vec3("+f4(-Math.sin(KICK.TH0))+","+f4(Math.cos(KICK.TH0))+",0.0), d=q-T; float ps=-(1.0-f)*1.5708, c=cos(ps), sn=sin(ps); q=T+d*c+cross(n,d)*sn+n*dot(n,d)*(1.0-c); }",
"  vec3 P0=vec3("+f4(KICK.PX)+","+f4(KICK.PY)+",0.0)*pos, r=q-P0; float a=s*"+f4(KICK.DEL)+", c2=cos(a), s2=sin(a); r.xy=vec2(c2*r.x-s2*r.y,s2*r.x+c2*r.y); return P0+r; }",""].join("\n");
/* brief 115, THE CONTROLS: instanceColor.g = the wheels' blur (below 1) + 2 * work, work = throttle (0..15) + 16 * front brake (0..7) + 128 * clutch (0..7) + 1024 * rear brake (0..3) + 4096 * gear lever (0 rest, 1 up, 2 down) (workCode below):
   for the levers 0 = the fingers on the grip, 1 = a finger resting on the lever, 2..7 = the pull. The parts are marked by 64 * ctl in aMat.z (r3d-bike-model.js CTL); the mark is taken off before the rest of the shader reads aMat.z (bkMz). */
const v3s=a=>"vec3("+a.map(f4).join(",")+")";
const CTL_GLSL=["vec3 bkCtlR(vec3 p,float c,float wk,float pos){ vec3 P0, u=vec3(0.0,0.0,1.0); float a;",
"  if(c<2.5){ u="+v3s(CTL.AX)+"; P0=vec3("+f4(CTL.LV[0])+","+f4(CTL.LV[1])+",c<1.5?"+f4(CTL.LV[2])+":"+f4(-CTL.LV[2])+"); float q=max(0.0,mod(floor(wk/(c<1.5?16.0:128.0)+0.01),8.0)-1.0)/6.0; a=(c<1.5?-1.0:1.0)*("+f4(CTL.PL[0])+"+q*"+f4(CTL.PL[1])+"); }",
"  else if(c<3.5){ P0=vec3("+f4(CTL.TH[0])+","+f4(CTL.TH[1])+",0.0); a=mod(wk+0.01,16.0)/15.0*"+f4(CTL.TH[2])+"; }",
"  else if(c<4.5){ P0=vec3("+f4(CTL.BP[0])+","+f4(CTL.BP[1])+",0.0); a=mod(floor(wk/1024.0+0.001),4.0)/3.0*"+f4(CTL.BP[2])+"; }",
"  else { P0=vec3("+f4(CTL.GS[0])+","+f4(CTL.GS[1])+",0.0); float g=floor(wk/4096.0+0.0002); a=g<0.5?0.0:(g<1.5?"+f4(CTL.GS[2])+":"+f4(-CTL.GS[2])+"); }",
"  P0*=pos; vec3 d=p-P0; float cs=cos(a), sn=sin(a); return P0+d*cs+cross(u,d)*sn+u*dot(u,d)*(1.0-cs); }",""].join("\n");
/* number 8 (the CEO: "bike damage like in real life"): THE DAMAGE of a bike is one number D (0 = whole), read from how it hit the ground (r3d-crash.js damageOf) and kept until the flag; the shader finds it by the bike's index in uBkA[].w: no extra part, no extra draw call.
   bits 0-2 how far a bar end is bent (0..7), 3 which one (1 = the right), 4 the number plate is gone, 5 the rear fender is broken off behind the seat, 6-7 a lever hangs down (1 the brake's, 2 the clutch's), 8-9 a wheel is out of true (1 front, 2 rear), 10 / 11 the plate / the fender lies on the ground
   (r3d-riders.js looseStep). The replays carry it in the recorded mud number (mud + 4 D): r3d-riders.js poseRider, poseBike below. */
export const DMG={BAR:7,RIGHT:8,PLATE:16,FENDER:32,LEVER:64,WHEEL:256,PLATE_LIES:1024,FENDER_LIES:2048};
const BARP=[0.305,1.180,0.060], BARA=0.060, BART=0.024;   /* where the bar bends, how much a step of the bend is (rad): the end goes down and back, and how far the whole bar is twisted in its clamps */
export const barTwist=D=>{ const b=D&7; return b?(D&8?1:-1)*b*BART:0; };
/* a point of the bars (bike space) where the bent bar has it: o[k..k+2] in place */
export function barBend(D,o,k){ const b=D&7; if(!b) return; const s=D&8?1:-1, z=o[k+2]*s, w=z<=0.05?0:z>=0.17?1:(z-0.05)/0.12; if(w<=0) return; const e=w*w*(3-2*w)*b*BARA, c=Math.cos(e), n=Math.sin(e), y=o[k+1]-BARP[1], q=z-BARP[2]; o[k+1]=BARP[1]+y*c-q*n; o[k+2]=(BARP[2]+y*n+q*c)*s; o[k]-=q*n*0.75; }
/* the grip s (0 left, 1 right) in bike space, where bent and twisted bars have it, the wheel straight: o[k..k+2] (the rider's hands: r3d-rider-pose.js, r3d-getup.js) */
export function gripAt(D,s,o,k){ const g=BIKE.GRIP; o[k]=g.x; o[k+1]=g.y; o[k+2]=s?g.z:-g.z; if(D){ barBend(D,o,k); const w=barTwist(D); if(w) steerXYZ(o[k],o[k+1],o[k+2],w,o,k); } return o; }
/* how much more than the steering the bars are turned: twisted in their clamps, shaken by a front wheel out of true */
export const barShake=(D,st)=>(((D>>8)&3)===1?0.030*Math.sin(st.spinF||0):0);
const BREAK_GLSL=["vec3 bkBreak(vec3 p,float d,float ct,float mz){ float kd=floor((mod(mz+0.01,32.0)+0.5)/4.0), b=mod(d+0.01,8.0), s=mod(floor(d/8.0+0.001),2.0)*2.0-1.0, lv=mod(floor(d/64.0+0.0002),4.0); b=floor(b);",
"  if(mod(floor(d/16.0+0.0005),2.0)>0.5&&((ct>5.5&&ct<6.5)||(kd>5.5&&kd<6.5))) return vec3(0.42,1.0,0.0);",
"  if(mod(floor(d/32.0+0.0003),2.0)>0.5&&kd>2.5&&kd<3.5&&p.x<-0.62){ float j=-0.655+0.028*sin(p.z*63.0); if(p.x<j) p=vec3(j,p.y>0.985?0.985:p.y,p.z); }",
"  if(ct>0.5&&ct<2.5&&abs(lv-ct)<0.5){ vec2 P0=vec2("+CTL.LV[0].toFixed(4)+","+CTL.LV[1].toFixed(4)+"), q=p.xy-P0; p.xy=P0+vec2(0.42*q.x+0.91*q.y,-0.91*q.x*1.0+0.42*q.y); p.y-=0.30*max(0.0,abs(p.z)-"+CTL.LV[2].toFixed(3)+"); }",
"  if(b>0.5&&p.y>1.150&&ct<5.5&&!(kd>5.5&&kd<6.5)){ float z=p.z*s, w=smoothstep(0.05,0.17,z); if(w>0.0){ float e=w*b*"+BARA.toFixed(4)+", c=cos(e), n=sin(e), y=p.y-"+BARP[1].toFixed(3)+", q=z-"+BARP[2].toFixed(3)+"; p=vec3(p.x-q*n*0.75,"+BARP[1].toFixed(3)+"+y*c-q*n,("+BARP[2].toFixed(3)+"+y*n+q*c)*s); } }",
"  return p; }",""].join("\n");
const KICK_VS="float bkDm=floor(uBkA[int(instanceColor.r)].w+0.5); float bkCt=floor(aMat.z*0.015625+0.001), bkMz=aMat.z-64.0*bkCt, bkWk=floor(instanceColor.g*0.5+0.0002);\nfloat bkRr=bkMz-32.0*step(31.5,bkMz); float bkLev=step(27.5,bkRr), bkFt=bkLev*step(0.187,position.z); float bkKc=floor(instanceColor.b*0.5+0.00002), bkKs=0.0, bkKf=0.0;\nif(bkKc>0.5){ float kq=bkKc-1.0, kf=floor(kq/64.0+0.0001); bkKs=(kq-64.0*kf)/63.0; bkKf=kf/3.0; }\n";
const BKPAL="const vec3 bkPAL[16]=vec3[16]("+PAL.map(C3).join(",")+");\n";   /* (the older seasons' small parts) */
const NBK=64;   /* bikes a race at most in the per-bike uniform arrays (a field is 22 to 40) */
function bikeMaterial(lo,D,U,year,outdoor){
  const T=tex(lo), std=!lo, phys=std&&getKitTier()==="high";
  const o={vertexColors:true,roughness:1,metalness:0,envMap:T.env,envMapIntensity:1.7};
  /* the plastics' clear coat comes from the lead's material kit on the high tier (MeshPhysicalMaterial, gloss preset); the shader keeps the coat on the plastics only, off the mud.
     (milestone 2 merge, the lead's request: the coated bike reflects scene.environment, the stadium the look captured (r3d-look.js), at the lead's 1.25, not the bike's own painted map;
     the look's run-time "bikeCoat" stand-in is retired: the bike carries its coat itself) */
  const m=lo?new THREE.MeshLambertMaterial({vertexColors:true}):(phys?KIT.gloss(null,Object.assign(o,{envMap:null,envMapIntensity:0.80,clearcoat:1,clearcoatRoughness:0.07})):new THREE.MeshStandardMaterial(o));
  m.userData.keepMaps=true;
  const cl=plateOv||plateOf(year,outdoor)||PLATE_CLASS[plateClass]||PLATE_CLASS["450"], bg=new THREE.Color(cl.bg), fg=new THREE.Color(cl.fg), SD=sideOf(year);
  m.onBeforeCompile=sh=>{
    const liv=eraLivery(year,lo?1:2)||liveryTexture(year,lo?1:2); sh.uniforms.uDecB={value:new THREE.Vector4().fromArray(SD.dec)}; sh.uniforms.uDecK={value:SD.k}; sh.uniforms.uDecZ={value:new THREE.Vector3().fromArray(SD.z)}; sh.uniforms.uBlm={value:new THREE.Vector4().fromArray(SD.bl)}; sh.uniforms.uLiv={value:liv}; sh.uniforms.uLivL={value:Math.log2(liv.image.width/BL.W)}; sh.uniforms.uDec={value:D.t}; sh.uniforms.uDecG={value:new THREE.Vector4(D.cols,D.rows,0,0)}; sh.uniforms.uBkC={value:U.c}; sh.uniforms.uBkA={value:U.a};
    sh.uniforms.uMxKeep=MX_KEEP;   /* (milestone 2 merge: the chase subject's own bike is never dissolved near the lens: r3d-util.js MX_KEEP, CAMS.keep) */
    sh.uniforms.uMudCol=std?GEAR.dirtC:{value:new THREE.Vector3(0.072,0.044,0.024)}; if(std) sh.uniforms.uMxDirt=GEAR.dirt; sh.uniforms.uMudT={value:T.mud}; sh.uniforms.uPlBg={value:new THREE.Vector3(bg.r,bg.g,bg.b)}; sh.uniforms.uPlFg={value:new THREE.Vector3(fg.r,fg.g,fg.b)};
    sh.vertexShader=sh.vertexShader
      .replace("#include <project_vertex>","#include <project_vertex>"+KEEP_VS_SET)
      .replace("#include <beginnormal_vertex>","#include <beginnormal_vertex>\nif(bkLev>0.5) objectNormal=bkKick(objectNormal,bkKs,bkKf,bkFt,0.0); else if(bkCt>0.5&&bkCt<5.5) objectNormal=bkCtlR(objectNormal,bkCt,bkWk,0.0);\nif(abs(bkRr-13.0)<0.5&&position.y>0.76) objectNormal=normalize(objectNormal+vec3(0.0,0.0,position.z*5.0)); else if(abs(bkRr-1.0)<0.5&&bkCt<0.5&&abs(normal.z)>0.4) objectNormal=normalize(objectNormal+vec3(0.0,(position.y-(position.x>-0.09?0.86:0.88))*4.2,0.0));   /* (number 30: pressed plastic is round) */")
      .replace("#include <begin_vertex>","#include <begin_vertex>\nif(bkLev>0.5) transformed=bkKick(transformed,bkKs,bkKf,bkFt,1.0); else if(bkCt>0.5&&bkCt<5.5) transformed=bkCtlR(transformed,bkCt,bkWk,1.0);\nif(bkDm>0.5) transformed=bkBreak(transformed,bkDm,bkCt,bkMz);")
      .replace("#include <common>","#include <common>\n"+KICK_GLSL+CTL_GLSL+BREAK_GLSL+KEEP_VS_DECL+BKPAL+"attribute vec4 aMat;\nuniform vec4 uBkC["+NBK+"];\nuniform vec4 uBkA["+NBK+"];\nvarying vec4 vMat;\nvarying vec3 vAcc;\nvarying vec4 vMud;\nvarying vec3 vLoc;\nvarying vec3 vNl;")
      .replace("#include <color_vertex>","#include <color_vertex>\n"+KICK_VS+"float bkMt=aMat.x, bkMzF=bkMz;\n{ int bi=int(instanceColor.r); vec4 kc=uBkC[bi], ka=uBkA[bi]; float bkEq=floor(kc.w/1024.0); kc.w-=1024.0*bkEq; float nq=floor(kc.w/16.0+0.001), sw=kc.w-16.0*nq, nd=mod(nq,4.0), fk=floor(nq/4.0+0.001), sty=mod(sw,8.0), red=step(7.5,sw);\n  float wl=step(31.5,bkMz); float rr=bkMz-32.0*wl; float kd=floor((rr+0.5)/4.0); float tn=(rr-4.0*kd)*(1.0-step(6.5,kd));\n"+
        /* (package 3) tint 3 = THE FRAME: satin aluminium (a metal: its tint is taken off, so the fragment shader treats it as metal), or the make's painted steel (no metal: it shades as glossy paint) */
        "  vec3 fc=fk<0.5?"+C3(FRAME_COL[0])+":(fk<1.5?"+C3(FRAME_COL[1])+":(fk<2.5?"+C3(FRAME_COL[2])+":"+C3(FRAME_COL[3])+")); if(tn>2.5){ if(fk<0.5) bkMzF-=3.0; else bkMt=0.0; }\n"+
        "  vec3 tint=tn<0.5?vec3(1.0):(tn<1.5?kc.rgb:(tn<2.5?ka.rgb:fc)); if(bkCt>7.5&&bkCt<12.5){ float ix=bkCt<8.5?fk:(bkCt<9.5?mod(bkEq,16.0):(bkCt<10.5?mod(floor(bkEq/16.0),16.0):(bkCt<11.5?mod(floor(bkEq/256.0),8.0):floor(bkEq/2048.0)))); tint=bkCt>11.5&&ix<0.5?kc.rgb:(bkCt>11.5&&ix>3.5&&ix<4.5?ka.rgb:bkPAL[int(ix+0.5)]); if(bkCt<8.5&&abs(ix-3.0)<0.5) bkMt=0.90; }   /* (the older seasons: frame, seat, rims, engine, fenders by the maker and the year) */\n  vColor.rgb=color.rgb*tint;\n  vAcc=ka.rgb; vMud=vec4(instanceColor.b-2.0*bkKc,sty+8.0*nd,instanceColor.g-2.0*bkWk,float(bi)+0.5*red); if(abs(bkCt-7.0)<0.5) vMud.x*=0.12; }\n"+"vMat=vec4(bkMt,aMat.y,bkMzF,aMat.w); vLoc=position; vNl=normal;");
    let fs=sh.fragmentShader.replace("#include <common>","#include <common>\n"+KEEP_FS_DECL+(std?"uniform vec4 uMxDirt;\n":"")+"uniform sampler2D uLiv;\nuniform float uLivL;\nuniform sampler2D uDec;\nuniform vec4 uDecG;\nuniform vec3 uMudCol;\nuniform sampler2D uMudT;\nuniform vec3 uPlBg;\nuniform vec3 uPlFg;\nuniform vec4 uDecB;\nuniform float uDecK;\nuniform vec3 uDecZ;\nuniform vec4 uBlm;\nvarying vec4 vMat;\nvarying vec3 vAcc;\nvarying vec4 vMud;\nvarying vec3 vLoc;\nvarying vec3 vNl;\n"+GLSL_LIB);
    const f=n=>n.toFixed(4), rv=r=>"vec4("+r.map(f).join(",")+")";
    fs=fs.replace("#include <color_fragment>",[
      "#include <color_fragment>",
      "float bkW=step(31.5,vMat.z); float bkR=vMat.z-32.0*bkW; float bkK=floor((bkR+0.5)/4.0); float bkTn=bkR-4.0*bkK;",
      "float bkIgn=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))));",
      "{ float bkZ=vViewPosition.z; if(bkZ<1.15&&!mxKept()){ if(smoothstep(0.5,1.15,bkZ)<bkIgn) discard; } }",   /* the near-lens fade: no bike ever fills the lens (director note D12) */
      "float bkSpk=step(0.5,bkK)*(1.0-step(1.5,bkK)); if(bkSpk>0.5&&vMud.z>0.02){ if(bkIgn<vMud.z*"+(std?"0.80":"0.62")+") discard; }",   /* the spokes of a fast wheel thin out: the translucent blur disc shows the spinning wheel (package 3: more so with the smooth edges of the high tier: 36 sunlit spokes three pixels apart made a light grey plate of the wheel 13 m away) */
      "vec3 bkN=normalize(vNl); vec3 bkAN=abs(bkN); vec2 bkPP=bkAN.z>max(bkAN.x,bkAN.y)?vLoc.xy:(bkAN.y>bkAN.x?vLoc.xz:vLoc.zy); float bkFW=length(fwidth(bkPP));",
      /* the printed graphics, on the team plastics (tint 1): kind 0 the shrouds and the side panels from the side, kind 3 the fenders from above and the fork guards round the leg; one read, its mip level worked out here (no seam where two views meet) */
      /* (round 12: the guard begins on the fork's foot now, 5 cm over the axle: the art from its 30th hundredth up is laid on it, so its foot block and the stripe over it, white on most bikes, are left off: "fork feet as white combs") */
      "vec3 b0=diffuseColor.rgb; float bkNd=floor((vMud.y+0.5)/8.0), sty=vMud.y-8.0*bkNd;",
      "vec3 bkDx=dFdx(vLoc), bkDy=dFdy(vLoc); float bkMp=sqrt(max(length(bkDx)*length(bkDy),1e-12));",
      "if(bkTn>0.5&&bkTn<1.5&&(bkK<0.5||(bkK>2.5&&bkK<3.5))){ vec4 rg; vec2 q; float den=200.0;",
      "  if(bkK<0.5){ q=vec2((vLoc.x-uBlm.x)/uBlm.y,(uBlm.z-vLoc.y)/uBlm.w); if(vLoc.z<0.0){ q.x=1.0-q.x; rg="+rv(BREG.L)+"; } else rg="+rv(BREG.R)+"; }",
      "  else if(vLoc.x<-0.42){ q=vec2((-0.480-vLoc.x)/0.570,0.5-vLoc.z*4.4); rg="+rv(BREG.RF)+"; }",
      "  else if(vLoc.y>0.76){ q=vec2((vLoc.x-0.330)/0.665,0.5+vLoc.z*4.4); rg="+rv(BREG.FF)+"; }",
      "  else { vec2 d2=vLoc.xy-vec2("+f(BIKE.FA.x)+","+f(BIKE.FA.y)+"); q=vec2((dot(d2,vec2("+f(UA.x)+","+f(UA.y)+"))+0.0807)/0.4357,0.5+(vLoc.z<0.0?1.0:-1.0)*(abs(vLoc.z)-0.112)*9.0); rg="+rv(BREG.GU)+"; den=400.0; }",
      "  float dd=clamp(bkMp*den,1.0,8.0); vec2 e=min(vec2(0.5*dd),rg.zw*0.45); vec2 px=rg.xy+clamp(q*rg.zw,e,rg.zw-e)+vec2(0.0,"+f(BL.H)+"*floor(sty+0.5));",
      "  vec4 g=textureLod(uLiv,px*vec2("+(1/BL.W).toFixed(9)+","+(1/(BL.H*4)).toFixed(9)+"),log2(dd)+uLivL); vec3 tc=diffuseColor.rgb;",
      "  b0=tc*g.r+vAcc*g.g*0.92+(tc*0.16+vec3(0.006,0.007,0.010))*g.b+vec3(0.72,0.73,0.75)*g.a+vec3(0.007); if(bkK>2.5&&bkN.y<-0.15&&vLoc.y>0.76) b0=tc*0.34; }",
      /* the side-panel number: the rider's cell projected on both panels */
      "vec2 bkDu=vec2((vLoc.x-uDecB.x)/uDecB.y,(vLoc.y+(vLoc.x-uDecB.x)*uDecK-uDecB.z)/uDecB.w);",   /* (the side number's place by the year: r3d-era-bike.js sideOf) */
      "float bkDin=step(0.0,bkDu.x)*step(bkDu.x,1.0)*step(0.0,bkDu.y)*step(bkDu.y,1.0)*step(0.5,bkAN.z)*step(0.5,bkTn)*(1.0-step(1.5,bkTn))*(1.0-step(0.5,bkK));",
      "bkDu=clamp(bkDu,0.0,1.0); if(vLoc.z<0.0) bkDu.x=1.0-bkDu.x; bkDu.x=0.5+(bkDu.x-0.5)*(bkNd<1.5?uDecZ.x:(bkNd<2.5?uDecZ.y:uDecZ.z));",
      "float bkCi=floor(vMud.w+0.01), bkRed=step(0.25,vMud.w-bkCi), bkCol=mod(bkCi,uDecG.x), bkRow=floor(bkCi/uDecG.x+0.001);",
      /* (the front plate's face, kind 6: the same cell in the plate's own frame (across = -z, up leaning back with the fork: PLATE in r3d-bike-model.js), stretched tall over the plate as real front numbers are; one fetch for both) */
      "vec3 bkFr=vLoc-vec3("+f(PLATE.X)+","+f(PLATE.Y)+",0.0); vec2 bkFu=vec2((-bkFr.z/"+f(PLATE.W)+"+0.5-0.04)/0.92,(dot(bkFr.xy,vec2(-0.45399,0.89101))/"+f(PLATE.H)+"+0.5+0.06)/0.98);",
      "float bkFin=step(5.5,bkK)*(1.0-step(6.5,bkK))*step(0.0,bkFu.x)*step(bkFu.x,1.0)*step(0.0,bkFu.y)*step(bkFu.y,1.0); bkDu=mix(bkDu,clamp(bkFu,0.0,1.0),step(5.5,bkK)); if(bkK>5.5) bkDu.x=0.5+(bkDu.x-0.5)*(bkNd<1.5?0.44:(bkNd<2.5?0.76:1.0));",
      "vec2 bkD=texture2D(uDec,vec2((bkCol+bkDu.x)/uDecG.x,1.0-(bkRow+1.0-bkDu.y)/uDecG.y),-0.7).rg*max(bkDin,bkFin);",
      "b0=mix(b0,mix(uPlBg,vec3(0.578,0.005,0.012),bkRed),bkD.r); b0=mix(b0,mix(uPlFg,vec3(0.86),bkRed),bkD.g);",
      "{ float wmx=max(b0.r,max(b0.g,b0.b)), wL=dot(b0,vec3(0.30,0.60,0.10)), wS=1.0-smoothstep(0.18,0.50,(wmx-min(b0.r,min(b0.g,b0.b)))/max(wmx,1e-4)); if(wL>0.2) b0*=mix(1.0,(0.2+0.17*(wL-0.2))/wL,wS); }",   /* (verdict 6: white plastic as a camera takes it: 0.83 in the sun, its edges and highlights show) */
      "diffuseColor.rgb=b0;"+(std?" diffuseColor.rgb*=(1.0-bkSpk*(0.45+0.35*vMud.z))*(1.0-0.36*vMat.x);":" diffuseColor.rgb*=1.0-0.97*vMat.x;"),   /* (package 3: 0.45 before: under the TV's plain light the frame, the swing arm, the fork and the silencer were one light grey plastic: a metal shows little light of its own, its look is what it mirrors, below) */   /* (brief 116: the Fire TV's plain light knows no metal: bare aluminium came out as white plastic; the metals are darker there and keep their highlight, below) */
      "float bkPl=step(0.5,bkTn); float bkMk=0.0;",
      /* the seat cover: gripper ribs across it */
      "float bkRib=0.0; if(bkK>4.5&&bkK<5.5){ bkRib=(1.0-smoothstep(0.30,0.55,abs(fract(vLoc.x/0.026)-0.5)*2.0))*(1.0-smoothstep(0.4,0.9,bkFW/0.026)); diffuseColor.rgb*=0.80+0.55*bkRib; }",
      /* the tyres (brief: wheels): the sidewall near black (#1c1a1a), the knobs\' tops dark brown (#3d271d), the gaps between the knobs nearly black-brown (#120c08) */
      /* (package 3: the far bike's tyres are part of its one mesh, round its axles: their radius is taken from the nearer axle; a near wheel's own tyre is built round its axle and never reaches 0.37 m) */
      "vec2 bkTq=vLoc.xy; if(bkK>1.5&&bkK<2.5&&abs(vLoc.x)>0.37) bkTq-=vec2(sign(vLoc.x)*"+f(BIKE.WB/2)+","+f(BIKE.WR)+"); float bkRt=length(bkTq);",
      "if(bkK>1.5&&bkK<2.5){ diffuseColor.rgb=mix(mix("+C3("#1c1a1a")+","+C3("#120c08")+",smoothstep(0.300,0.320,bkRt)),"+C3("#291a13")+",smoothstep(0.327,0.335,bkRt)); }",   /* (package 3: the knobs' tops: the owner's #3d271d is what they look like in the light; at that albedo they came out tan in the floodlight) */
      /* the tyres: moulded marks and a raised ring on the sidewalls (the physically based tiers) */
      std?"if(bkK>1.5&&bkK<2.5){ float r=bkRt, sd=abs(vLoc.z), th=atan(bkTq.y,bkTq.x); float inG=step(fract(th*0.3183099+0.08),0.30);":"",
      std?"  uint h=bkU(uvec3(uint(floor((th+3.1415927)*r*88.0))+7u,uint(step(0.284,r)),5u)); float lt=step(0.32,float(h&255u)*(1.0/255.0))*inG*step(0.272,r)*(1.0-step(0.297,r));":"",
      std?"  bkMk=max(lt,1.0-smoothstep(0.0009,0.0022,abs(r-0.2995)))*step(0.02,sd)*(1.0-smoothstep(0.6,1.2,bkFW*150.0)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.075,0.070,0.064),bkMk*0.9); }":"",
      /* MUD: splats flung back off the wheels (stretched along the bike) at two sizes, and a caked coat that creeps up from the lower parts, the rear, the undersides,
         the skid plate and the tyres as st.mud grows; wet (dark, glossy) and dry (light, rough) patches */
      /* rubber that has touched the dirt: the knobs' tops and the crown are brown from the first metre on (number 30) */
      "float mudK=0.0, bkWet=0.5;",
      "if(vMud.x>0.002){ float mud="+(std?"min(1.0,vMud.x*uMxDirt.x)":"vMud.x")+"; float low=1.0-smoothstep(0.28,0.86,vLoc.y), rear=smoothstep(0.15,-0.95,vLoc.x)*0.35, under=smoothstep(0.15,-0.7,bkN.y)*0.55;",
      "  float w=mix(clamp(low*0.85+rear+under,0.0,1.4),0.80,bkW); if(bkK>3.5&&bkK<4.5) w=max(w,1.15); float bkTy=step(1.5,bkK)*(1.0-step(2.5,bkK)), bkSw=bkTy*(1.0-smoothstep(0.300,0.322,bkRt)), bkKt=bkTy*smoothstep(0.327,0.335,bkRt); if(bkTy>0.5) w=mix(mix(0.95,0.20,bkSw),0.16,bkKt);",
      "  float bkSc="+(std?"mix(1.25,1.9,bkPl)":"mix(2.5,6.5,bkPl)")+"; if(bkPl>0.5&&bkK>2.5&&bkK<3.5&&vLoc.x<-0.42) w=0.12+0.85*smoothstep(-1.02,-0.52,vLoc.x)+under;",
      "  vec2 sp=bkPP*vec2(mix(bkAN.y>0.8?1.0:0.55,0.24,bkPl),1.0); float d1=clamp(mud*(0.28+1.25*w),0.0,0.94), d2=clamp(mud*(0.36+1.4*w),0.0,0.97);",
      "  vec4 bkM1=texture2D(uMudT,sp*bkSc); float nz=bkM1.g;",   /* a 0.40 m tile: the big splats, the coat's noise */
      std?"  vec4 bkM2=texture2D(uMudT,sp*7.7+0.37); nz=nz*0.62+bkM2.b*0.38;":"",   /* a 0.13 m tile: the drops, the finer noise */
      "  float thr=1.0-mud*w*1.30; float coat=smoothstep(thr-0.13,thr+0.13,nz);",
      "  float c1=mix(smoothstep(0.965-d1,1.035-d1,bkM1.r),d1*0.30,smoothstep("+(std?"3.0,8.0":"1.0,3.0")+",bkFW*bkSc*"+(lo?"256.0":"512.0")+"));",
      std?"  float c2=mix(smoothstep(0.965-d2,1.035-d2,bkM2.r),d2*0.30,smoothstep(1.0,3.0,bkFW*7.7*512.0));\n  mudK=max(coat,max(c1,c2*0.9)); bkWet=bkM1.b;"
         :"  mudK=max(coat,c1);",
      "  mudK*=mix(1.0,0.45,bkSw); mudK=min(mudK,bkTy>0.5?mix(mix(1.0,0.25,bkSw),0.10,bkKt):"+(std?"0.60+0.22*vMud.x":"0.60")+");   /* (the sidewall: a quarter dirty at most; package 3: the knobs' tops wear dark rubber, the mud packs between them; the other parts keep their own colour under the mud: 60 % cover at most) */",
      std?"  mudK*=1.0-0.80*max(bkDin,bkFin); { float df=mud*clamp(0.15+w,0.0,1.0)*(0.35+0.75*bkM2.g)*(1.0-0.80*max(bkDin,bkFin))*(1.0-0.75*bkTy)*(1.0-0.7*uMxDirt.y); diffuseColor.rgb=mix(diffuseColor.rgb,uMudCol*2.0,df*0.34); }":"",   /* (L9: a film of dust under the splats, the numbers kept clean) */
      "  diffuseColor.rgb=mix(diffuseColor.rgb,uMudCol*(0.58+0.85*nz)*mix(1.25,0.75,bkWet)"+(std?"*(1.0-0.35*uMxDirt.y)":"")+",mudK); }",
      "float bkRm=(1.0-0.88*smoothstep(0.25,0.75,vMat.y))*(1.0-mudK);",   /* (package 3: how much white an edge of this material may show) */
      ""].join("\n"));
    /* number 30f: EDGES THAT CATCH THE LIGHT: where the surface turns sharply (a plastic's rolled edge, a bolt, a fork cap) the normal changes fast from pixel to pixel: a thin bright line on the plastics, worn bare metal on the metal; no extra pass */
    fs=fs.replace("#include <emissivemap_fragment>","#include <emissivemap_fragment>\n{ float bkFn=length(fwidth(normal)), bkEd=smoothstep(0.20,0.65,bkFn*2.2)*(1.0-mudK), bkCv=bkFn/max(length(fwidth(vViewPosition)),1e-6), bkNr=1.0-smoothstep(7.0,14.0,length(vViewPosition)), bkUe=clamp(dot(normal,(viewMatrix*vec4(0.0,1.0,0.0,0.0)).xyz)*0.5+0.6,0.0,1.0);"+
      " totalEmissiveRadiance+=(diffuseColor.rgb*0.42+vec3(0.030,0.032,0.036))*bkEd*bkPl*0.5*(1.0-bkNr)+(diffuseColor.rgb*0.12+vec3(0.200,0.200,0.210)"+(std?"*uMxEdge.w":"")+")*bkEd*bkPl*bkNr*bkUe+vec3(0.055,0.055,0.058)*bkEd*smoothstep(70.0,160.0,bkCv)*step(0.5,vMat.x); }   /* (bare metal: a thin line of light on a true edge, no glow on every round tube; package 3: judged by the bend per metre (the normal's change over the surface's own change), not per pixel: a 57 mm fork tube 3 or 13 pixels wide is the same tube and stays dark, a bend under about 1 cm radius catches the line; package 3: on the near bikes the plastic's clear coat draws ONE sharp white line along each rolled edge and crease, brightest where the edge faces the lights above) */");
    if(std){
      /* (package 3) THE METAL IN THE BIKE'S OWN SHADE: the captured stadium the metals mirror has its lit floor dimmed (r3d-look.js, for the light banks), so a satin frame, swing arm or silencer in shade mirrored
         a dark bowl and turned black. A bright metal also sees the floodlit floor, the lit stands and the roof round it, in its own colour, by where its mirror points; dark anodised parts do not */
      fs=fs.replace("#include <emissivemap_fragment>","#include <emissivemap_fragment>\n{ vec3 bkSV=normalize(vViewPosition), bkSR=reflect(-bkSV,normal); float bkSU=dot(bkSR,(viewMatrix*vec4(0.0,1.0,0.0,0.0)).xyz);"+
        " vec3 bkSu=mix(mix(vec3(0.15,0.11,0.08),vec3(0.50,0.47,0.42),smoothstep(-0.30,0.04,bkSU)),vec3(0.13,0.14,0.18),smoothstep(0.28,0.75,bkSU)); bkSu=mix(bkSu,vec3(0.30,0.28,0.25),vMat.y*0.5);"+
        " totalEmissiveRadiance+=bkSu*vMat.w*(1.0-mudK)*vMat.x*vColor.rgb*smoothstep(0.05,0.25,dot(vColor.rgb,vec3(0.2126,0.7152,0.0722)))*0.45*(1.0-0.8*bkSpk); }");
      fs=fs.replace("#include <roughnessmap_fragment>","float roughnessFactor=mix(mix(mix(mix(vMat.y,"+(phys?"0.62":"0.40")+",bkPl),0.62,bkMk*0.5),0.55,bkRib*0.6),mix(0.96,0.50,bkWet),mudK);")
           .replace("#include <metalnessmap_fragment>","float metalnessFactor=vMat.x*(1.0-mudK)*mix(1.0,0.94,(1.0-bkSpk)*smoothstep(0.10,0.22,dot(vColor.rgb,vec3(0.2126,0.7152,0.0722))));");   /* (package 3: BRIGHT SATIN METAL is part diffuse: the frame, the swing arm, the silencer, the steel; a pure metal shows only what it mirrors, and a night bowl mirrored from the side is dark dirt and a dim crowd: they were one black mass between the wheels on the physically based tiers; the magnesium cases, black rims and anodised fork tubes stay pure metal) */
      if(phys) fs=fs.replace("#include <lights_physical_fragment>","#include <lights_physical_fragment>\nmaterial.clearcoat*=bkPl*(1.0-mudK);");
      fs=fs.replace("#include <lights_fragment_maps>",THREE.ShaderChunk.lights_fragment_maps.replace("iblIrradiance += getIBLIrradiance( geometryNormal );",""));
      /* (package 3, measured with single light terms switched off: the key is about 9 in a stadium, and on a rough surface its highlight is as wide as the part: black rubber turned grey and satin aluminium white. The rougher the surface,
         the less of that broad highlight it keeps: a third on rubber, half to three quarters on satin metal, all of it on polished metal and on the plastics; a dark anodised metal half of that again: one line of light down the fork tube, not a white tube) */
      fs=fs.replace("#include <aomap_fragment>","reflectedLight.directSpecular*=(1.0-0.66*clamp((vMat.y-0.25)/0.35,0.0,1.0))*(1.0-0.60*vMat.x*(1.0-smoothstep(0.08,0.22,dot(vColor.rgb,vec3(0.2126,0.7152,0.0722)))));\nreflectedLight.indirectDiffuse*=vMat.w;\n"+BK_KNEE+"\n#ifdef USE_ENVMAP\nreflectedLight.indirectSpecular*=mix(vMat.w,1.0,0.35);\n#endif\n"+(std?"reflectedLight.indirectSpecular*=mix(1.0,uMxDirt.z,bkPl);\n#ifdef USE_CLEARCOAT\nclearcoatSpecularIndirect*=mix(1.0,uMxDirt.z,bkPl);\n#endif\n":"")+   /* (L9: a fender under the open sky was mint, not green: its coat mirrored a sky three times brighter than the one in the picture) */

        /* milestone 2 polish (director note D3): a soft knee on the bike's specular. The captured stadium's HDR bulbs spread over a satin lobe and the rim light's broad
           highlight made the muffler, the pipes and the white plastics glow like neon tubes under the bloom (polish p0 H1, H4); below 0.8 (1.2 direct) nothing changes,
           above it a highlight rolls off towards about 2.5 (it still blooms a little: the cover's hot speculars) */
        "{ vec3 e=max(reflectedLight.indirectSpecular-0.8,0.0); reflectedLight.indirectSpecular=min(reflectedLight.indirectSpecular,vec3(0.8))+e/(1.0+e*0.6);\n"+
        "  e=max(reflectedLight.directSpecular-1.2,0.0); reflectedLight.directSpecular=min(reflectedLight.directSpecular,vec3(1.2))+e/(1.0+e*0.5); }\n"+
        "#ifdef USE_CLEARCOAT\n{ vec3 e=max(clearcoatSpecularIndirect-0.8,0.0); clearcoatSpecularIndirect=min(clearcoatSpecularIndirect,vec3(0.8))+e/(1.0+e*0.6);\n"+
        "  e=max(clearcoatSpecularDirect-1.2,0.0); clearcoatSpecularDirect=min(clearcoatSpecularDirect,vec3(1.2))+e/(1.0+e*0.5); }\n#endif\n");
    } else { fs=fs.replace("#include <aomap_fragment>","reflectedLight.indirectDiffuse*=vMat.w;\n"+BK_KNEE+"\n");
      /* the Fire TV tier (Lambert, no environment map): a cheap Blinn highlight of the key light on the plastics and the metal, so the bikes still read glossy on the TV */
      sh.uniforms.uLensRim=LENS.rim; fs="uniform float uLensRim;\n"+fs.replace("#include <emissivemap_fragment>",["#include <emissivemap_fragment>"+RIM_FS.replace("*0.75+0.05)","*0.75+0.05*bkRm)"),   /* (number 30 C: the rim of floodlight; A: the mirror of metal and plastic) */
        "{ vec3 bkV=normalize(vViewPosition); float bkNv=clamp(dot(normal,bkV),0.0,1.0), bkFr=1.0-bkNv; bkFr*=bkFr*bkFr; float bkDry=1.0-mudK;",
        "#if NUM_DIR_LIGHTS > 0",
        " vec3 bkH=normalize(directionalLights[0].direction+bkV); float bkNh=max(dot(normal,bkH),0.0), bkSn=max(8.0,256.0*pow(1.0-vMat.y,3.0)), bkSk=0.30*(bkSn+8.0)/72.0; totalEmissiveRadiance+=directionalLights[0].color*(bkDry*(bkPl*(pow(bkNh,480.0)*0.85+pow(bkNh,24.0)*0.008)+vMat.x*(pow(bkNh,bkSn)*bkSk+pow(bkNh,10.0)*0.025)*(0.14+0.86*vColor.rgb)*0.18));",   /* (package 3: each metal its own shine: the lobe narrows and brightens as the metal gets smoother, so a cast swing arm's flat side shows a broad dim sheen and not a white flash; the plastics' coat is a narrow bright line (it was a wide lobe that washed a whole red fender to pink), a fork tube or a polished header a narrow bright line;
           the key is about 9 here (three.js divides the diffuse by pi), so the metal's lobe is a quarter of what it was and the plastic's broad sheen half: the side of a front-lit bike was one white flash;
           and a metal's highlight has the metal's own colour: a dark anodised fork tube shows a dim line of light, the steel disc and the bright aluminium a clear one) */
        "#endif",
        /* number 30: what the plastics and the metal mirror, without a texture: dark dirt below, a bright band of lights at the horizon, a dim sky (metal shows it whole, plastic at its edges) */
        " vec3 bkRf=reflect(-bkV,normal); float bkUp=dot(bkRf,(viewMatrix*vec4(0.0,1.0,0.0,0.0)).xyz); vec3 bkEn=mix(vec3(0.050,0.032,0.019),vec3(0.060,0.072,0.100),smoothstep(-0.06,0.10,bkUp))+vec3(0.62,0.58,0.50)*smoothstep(0.02,0.14,bkUp)*(1.0-smoothstep(0.20,0.46,bkUp));",
        /* (package 3) the metal mirrors a RING OF LAMPS: a band at the horizon, narrow on smooth metal and wide and dim on a rough casting, its lamps fixed in the world (they slide over the tubes as the bike moves); dark dirt below, a dim roof above */
        " vec3 bkRw=(vec4(bkRf,0.0)*viewMatrix).xyz; float bkRg=vMat.y, bkBd=smoothstep(0.0,0.08+0.24*bkRg,bkUp)*(1.0-smoothstep(0.14+0.22*bkRg,0.36+0.34*bkRg,bkUp))*(1.3-bkRg), bkLp=0.28+1.15*pow(0.5+0.5*cos(atan(bkRw.z,bkRw.x)*13.0),5.0);",
        " vec3 bkEm=mix(mix(vec3(0.15,0.11,0.08),vec3(0.50,0.47,0.42),smoothstep(-0.30,0.04,bkUp)),vec3(0.13,0.14,0.18),smoothstep(0.28,0.75,bkUp)); bkEm=mix(bkEm,vec3(0.30,0.28,0.25),bkRg*0.5)+vec3(0.43,0.41,0.36)*bkBd*bkLp;",   /* (package 3: what a metal sees all round: the lit stands and their lamps at the horizon, the warm lit floor below, a dim roof above; a rough casting sees them blurred together. Before, only the band of lamps lit a metal and the rest was black: frame, swing arm, silencer and rims were one dark mass) */
        " totalEmissiveRadiance+=bkEn*vMat.w*bkDry*bkPl*(0.040+0.42*bkFr)+bkEm*vMat.w*bkDry*vMat.x*(0.02+0.98*vColor.rgb)*smoothstep(0.05,0.25,dot(vColor.rgb,vec3(0.2126,0.7152,0.0722))); }",   /* (package 3: a metal mirrors in its own colour: satin aluminium and steel clearly; a dark anodised fork tube, the magnesium cases or a black rim are a dark coat over the metal and mirror almost nothing) */
        ""].join("\n")); }
    fs=fs.replace("#include <opaque_fragment>","#include <opaque_fragment>\n if(uMxMask>1.5||uMxMask>0.5&&mxKept()) gl_FragColor.a=0.0;"); sh.uniforms.uMxMask=MX_MASK;   /* (polish: the chase subject's own bike is never smeared by the camera motion blur: the crumb mask, as the rider; 2 = every bike) */
    /* (light and shadow team: the bright edge toward the key light, r3d-key.js. Package 3: on the bike its white part goes by the surface: all of it on glossy rounded plastic, an eighth on rough rubber and matt black, none on a
       flat wall, which has no edge to catch the light: seen from behind, the tyres' sides, the airbox, the sprocket and the swing arm all stood at a slant to the lens and turned one pale grey plastic) */
    sh.fragmentShader=KEY_RIM(fs).replace(/mix\(diffuseColor\.rgb,vec3\(1\.0\),0\.55\)(\+diffuseColor\.rgb\*\()?/,(m,a)=>"mix(diffuseColor.rgb,vec3(1.0),0.55*bkRm*smoothstep(0.012,0.05,length(fwidth(normal))))"+(a?(std?"+diffuseColor.rgb*(1.0-0.80*vMat.x*(1.0-mudK))*(":a):""));   /* (its light on the shaded face is for paint and rubber: (L9) a bare metal takes a fifth of it, or spokes, silencer and swing arm turn white on the physically based tiers; the TV's metals are dark already) */
    if(std) sh.fragmentShader=edgeOf(sh.fragmentShader,sh);   /* (L9: the phone's picture: a thinner, less white edge) */
  };
  m.customProgramCacheKey=()=>"mxbike7-"+(phys?"phys":std?"std":"lam");
  m.addEventListener("dispose",()=>{ D.t.dispose(); });
  return m;
}
/* the wheel's blur disc (milestone 2, director note: "airborne and fast-spinning wheels are hollow hoops"): a translucent, lit disc in each plane of spokes, densest at the hub
   (where the spokes crowd), as the spokes thin out; one instanced draw per level of detail for both wheels of every bike, no shadow, faded near the lens like the bike */
function blurMaterial(){
  const m=new THREE.MeshLambertMaterial({color:0x2b2624,transparent:true,depthWrite:false,side:THREE.DoubleSide}); m.forceSinglePass=true;   /* (a transparent double-sided material is two draws in three.js; the disc has no inside to sort) */
  m.onBeforeCompile=sh=>{
    sh.uniforms.uMxKeep=MX_KEEP;   /* (milestone 2 merge: the chase subject's own wheels keep their blur disc near the lens, like his bike) */
    sh.vertexShader=sh.vertexShader.replace("#include <common>","#include <common>\n"+KEEP_VS_DECL+"varying float vBl;\nvarying vec2 vRd;").replace("#include <begin_vertex>","#include <begin_vertex>\nvBl=instanceColor.r; vRd=position.xy;").replace("#include <project_vertex>","#include <project_vertex>"+KEEP_VS_SET);
    sh.fragmentShader=sh.fragmentShader.replace("#include <common>","#include <common>\n"+KEEP_FS_DECL+"varying float vBl;\nvarying vec2 vRd;").replace("#include <color_fragment>",
      "#include <color_fragment>\ndiffuseColor.rgb=diffuse;\n{ float r=length(vRd), an=atan(vRd.y,vRd.x); float a=vBl*(0.060+0.022*pow(0.19/max(r,0.19),1.35))*(0.90+0.10*cos(an*9.0));   /* (two plates together 12 to 18 % of the dark veil #2b2624 at the fastest; none below 15 km/h) */\n"+
      " a*=smoothstep(0.19,0.25,r)*(1.0-smoothstep(0.93,1.0,r))*(mxKept()?1.0:smoothstep(0.5,1.15,vViewPosition.z)); diffuseColor.a*=a; }");
  };
  m.customProgramCacheKey=()=>"mxbike3-blur";
  return m;
}

/* ---------------- createBike: the level-of-detail sets, one InstancedMesh per part ---------------- */
/* Each level of detail is a SET of instanced meshes. Bikes are packed into the slots 0..count-1 of the set their distance picks (the count is what is drawn, so
   a mid-distance bike costs nothing in the close set and the draw counters stay honest): slot, colour, accent and mud are rewritten every frame.
   Per slot only the instance matrix and the instance COLOUR change (both are what the replay records): instanceColor = (the bike's index + 0.5, the wheels' blur 0..0.9, mud 0..1);
   the team colour, the accent, the team's graphic style and the red plate are per bike in two uniform arrays (U.c, U.a) the shader reads by that index (a replay shows every bike in its own colours and numbers). */
const PARTS=["body","steer","fork","swing","shock","wheelF","wheelR"];
const _Z=new THREE.Matrix4().makeScale(0,0,0);
function instGeo(src){
  const g=new THREE.BufferGeometry(); g.setIndex(src.index); Object.keys(src.attributes).forEach(k=>g.setAttribute(k,src.attributes[k])); return g;
}
/* the blur discs' radius: the spokes' rim ends (front 21 inch, rear 19 inch rims) */
const BLUR_R=[0.2667-0.016,0.2413-0.016];
/* mk(geo, count, material): the instancing glue of r3d-riders.js; q = the quality options (optional) */
export function createBike(n,lo,mk,q){
  q=q||{}; const D=decalAtlas(n,lo), U={c:new Float32Array(NBK*4).fill(1),a:new Float32Array(NBK*4).fill(1)}, mat=bikeMaterial(lo,D,U,q.year,q.ser==="mx"), bmat=blurMaterial(), M={}, sets=[], d2=lo?null:buildBike(2), d1=buildBike(1,lo);   /* the Fire TV tiers (lo) get the lighter middle bike */
  const mkSet=(lod,src,far)=>{
    const S={lod:lod,cnt:0,meshes:[],parts:{},far:null,blur:null,col:new THREE.InstancedBufferAttribute(new Float32Array(n*3),3)};
    S.col.setUsage(THREE.DynamicDrawUsage);
    const one=(name,geo)=>{ const m=mk(instGeo(geo),n,mat); m.instanceColor=S.col; m.castShadow=true; m.receiveShadow=!far&&!lo; m.count=0; m.visible=false; M["bk"+lod+"_"+name]=m; S.meshes.push(m); return m; };
    if(far) S.far=one("far",src); else { PARTS.forEach(k=>{ S.parts[k]=one(k,src[k]); });
      /* the wheels' blur discs: two instances a bike (front, rear), translucent, drawn after the opaque scene */
      S.blur=mk(buildBlurDisc(lod===0?32:20),n*2,bmat); S.blur.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(n*2*3),3); S.blur.instanceColor.setUsage(THREE.DynamicDrawUsage); S.blur.castShadow=false; S.blur.receiveShadow=false; S.blur.count=0; S.blur.visible=false; S.blur.renderOrder=3; M["bk"+lod+"_blur"]=S.blur; }
    sets.push(S); return S;
  };
  if(!lo) mkSet(0,d2); mkSet(1,d1); mkSet(2,buildFarBike(),true);
  /* SHADOW PROXIES (milestone 2 polish, director notes D6 / N7: the shadow pass drew every bike a second time at its full level of detail, about 230k of HIGH's 630k triangles at the
     cover chase). The key's shadow map is 1024 px over 32-104 m: a bike's shadow needs no knobs, spokes or chain links. The close bikes (LOD 0) cast through LOD 1's parts (7.0k
     triangles instead of 26.9k) on LOD 0's own instance matrices, the mid bikes (LOD 1) through the far bike (778) on their body matrix. A proxy lives on layer 1 only: the key
     light's shadow camera sees it (r3d-look.js), no scene camera does; it follows its set's count (S.meshes). The far set casts as before. */
  { const prox=(S,geo,src)=>{ const m=mk(instGeo(geo),n,mat); m.instanceMatrix=src.instanceMatrix; m.castShadow=true; m.receiveShadow=false; m.layers.set(1); m.count=0; m.visible=false; S.meshes.push(m); return m; };
    const s0=sets.find(S=>S.lod===0), s1=sets.find(S=>S.lod===1), far=buildFarBike();
    if(s0&&s1){ PARTS.forEach(k=>{ const src=s0.parts[k]; M["bk0_shadow_"+k]=prox(s0,d1[k],src); src.castShadow=false; }); }
    if(s1){ M.bk1_shadow=prox(s1,far,s1.parts.body); PARTS.forEach(k=>{ s1.parts[k].castShadow=false; }); } }
  M.bk={n:n,lo:!!lo,sets:sets,cur:new Int8Array(n).fill(-1),lastI:1e9,hiMax:q.bikeHi!=null?q.bikeHi:(lo?0:4),nearMax:lo?11:0,   /* (number 30: 14 before; it pays for the gear: 40 riders outdoors are over the worst case the TV may draw) */
    cutN:1e9,fdt:1/30,tl:0,dist:new Float32Array(n).fill(1e9),bl:new Float32Array(n),cutD:1e9,kc:new Int32Array(n),dm:new Int32Array(n),gr:new Float32Array(n).fill(1),pc:new Float32Array(n*3).fill(1),ac:new Float32Array(n*3).fill(1),
    /* the distances at which a bike leaves one level for the next (m): hysteresis of 8% */
    th:lo?[q.bikeLod&&q.bikeLod[0]||8]:(q.bikeLod&&q.bikeLod.length>1?q.bikeLod:[9.5,36]),sp:new Float32Array(n*2),
    /* milestone 2: the side-panel number atlas, each team's graphic style */
    dec:D,style:new Uint8Array(n),nd:new Uint8Array(n).fill(2),U:U,
    /* package 3: the season's year and each bike's frame (frameOf) */
    year:q.year|0,fk:new Float64Array(n),mono:new Uint8Array(n),noRed:(q.year|0)>0&&(q.year|0)<2000};   /* (fk: frame, seat, rims, engine, fenders in one number: r3d-era.js packLook; no red plate for the leader before 2000) */
  return M;
}
/* the team colours of rider i's bike: the plastics in the team colour, the graphics in the accent colour (written into the sets' instance attributes as the bikes are posed);
   milestone 2: the team's graphic style and the rider's number and name on the side panels */
const _col=new THREE.Color();
export function colorBike(M,i,R){
  const K=M.bk; _col.set(R.color||"#888"); K.pc[i*3]=_col.r; K.pc[i*3+1]=_col.g; K.pc[i*3+2]=_col.b;
  _col.set(R.accent||"#f2f2f6"); K.ac[i*3]=_col.r; K.ac[i*3+1]=_col.g; K.ac[i*3+2]=_col.b;
  K.style[i]=R.look?R.look.sty:(parseInt(R.num,10)||999)<100?styleOf(R.color):hash((R.name||i)+"|b")%4;   /* (number 30: the known riders of a make carry one design, the others their own) */ K.nd[i]=clamp(String(R.num==null?"":R.num).length,1,3); if(K.dec) drawDecal(K.dec,i,R);
  K.fk[i]=R.look?packLook(R.look,period(K.year)>4?frameOf(K,R):null):64*frameOf(K,R); K.mono[i]=R.look&&R.look.mono?1:0;   /* (package 3; an older season: r3d-era.js) */
  if(i<NBK){ const c=K.U.c, a=K.U.a; c[i*4]=K.pc[i*3]; c[i*4+1]=K.pc[i*3+1]; c[i*4+2]=K.pc[i*3+2]; c[i*4+3]=K.style[i]+(R.red?8:0)+16*K.nd[i]+K.fk[i]; a[i*4]=K.ac[i*3]; a[i*4+1]=K.ac[i*3+1]; a[i*4+2]=K.ac[i*3+2]; a[i*4+3]=0; }
}
/* the front number plate's face in the riders' atlas (milestone 2): the team-coloured plastic plate with a dark rim, the rider's name across its top, the number background
   in the class colours (PLATE_CLASS: 450 white with black numerals; the points leader red with white numerals), a gold ring for the person's own rider.
   x = the atlas canvas context, rr = rounded-rect path helper, fit = shrink the font to the plate, (px, py) = the cell's corner */
export function drawPlate(x,rr,fit,px,py,cell,R,t){
  const cl=R.red?PLATE_CLASS.red:(PLATE_CLASS[R.cls]||PLATE_CLASS[plateClass]||PLATE_CLASS["450"]), k=cell/128;
  x.fillStyle="#0b0b0e"; rr(px+2*k,py+4*k,cell-4*k,cell-8*k,19*k); x.fill();
  x.fillStyle=R.color||"#444"; rr(px+5*k,py+7*k,cell-10*k,cell-14*k,16*k); x.fill();
  const g=x.createLinearGradient(0,py+7*k,0,py+cell-7*k); g.addColorStop(0,"rgba(255,255,255,.16)"); g.addColorStop(0.45,"rgba(255,255,255,0)"); g.addColorStop(1,"rgba(0,0,0,.22)"); x.fillStyle=g; rr(px+5*k,py+7*k,cell-10*k,cell-14*k,16*k); x.fill();
  x.fillStyle=cl.bg; rr(px+11*k,py+20*k,cell-22*k,cell-34*k,11*k); x.fill();
  x.lineWidth=2.5*k; x.strokeStyle=R.me?"#f0c040":"rgba(0,0,0,.55)"; rr(px+11*k,py+20*k,cell-22*k,cell-34*k,11*k); x.stroke();
  x.textAlign="center"; x.textBaseline="middle";
  x.fillStyle=cl.fg; fit(t,cell-28*k,Math.round(92*k)); x.fillText(t,px+cell/2,py+cell/2+6*k);
  x.fillStyle="#2a2a2e"; [[px+15*k,py+15*k],[px+cell-15*k,py+15*k]].forEach(p=>{ x.beginPath(); x.arc(p[0],p[1],2.4*k,0,Math.PI*2); x.fill(); });
}

/* ---------------- posing ---------------- */
const _a=new THREE.Vector3(), _b=new THREE.Vector3(), _c=new THREE.Vector3(), _q1=new THREE.Quaternion(), _q2=new THREE.Quaternion(), _s1=new THREE.Vector3(1,1,1);
const _m1=new THREE.Matrix4(), _m2=new THREE.Matrix4(), _m3=new THREE.Matrix4(), _S=new THREE.Matrix4(), _F=new THREE.Matrix4(), _fw=new THREE.Vector3();
/* the number plates' fixed local matrices: the front plate (on the bars: it turns with them) and the two side plates */
const PLATE_F=new THREE.Matrix4().compose(new THREE.Vector3(PLATE.X,PLATE.Y,0),new THREE.Quaternion().setFromEuler(new THREE.Euler(0,Math.PI/2,27*Math.PI/180,"ZYX")),new THREE.Vector3(PLATE.W,PLATE.H,1));   /* brief 99: parallel to the fork (27 deg), above the fender */
export const PLATE_L=[PLATE_F,
  new THREE.Matrix4().compose(new THREE.Vector3(-0.42,0.835,0.1505),new THREE.Quaternion().setFromEuler(new THREE.Euler(0,0,-0.03)),new THREE.Vector3(0.30,0.205,1)),
  new THREE.Matrix4().compose(new THREE.Vector3(-0.42,0.835,-0.1505),new THREE.Quaternion().setFromEuler(new THREE.Euler(0,Math.PI,0.03)),new THREE.Vector3(0.30,0.205,1))];
/* the steering: a turn of the front end about the steering axis (+ = to the right), as a matrix in bike space */
const _R=new THREE.Matrix4(), _T=new THREE.Matrix4();
export function steerMatrix(delta,out){
  out=out||new THREE.Matrix4(); out.makeTranslation(-A0.x,-A0.y,-A0.z); out.premultiply(_R.makeRotationAxis(UA,-delta)); out.premultiply(_T.makeTranslation(A0.x,A0.y,A0.z)); return out;
}
/* where a point of the bike's bars ends up when they are turned by delta (the grips: the rider's hands) */
export function steerPoint(p,delta,out){ out=out||new THREE.Vector3(); return out.copy(p).applyMatrix4(steerMatrix(delta,_m3)); }
BIKE.steerGain=1;   /* how much of the track's steering the bars show: all of it now that the rider's hands follow the grips (steerXYZ in r3d-rider-pose.js; it was 0.6 while the hands did not) */
/* the same turn of the bars for a plain point (no THREE objects: the rider's pose is plain arrays): (x, y, z) in bike space -> o[k], o[k+1], o[k+2] */
export function steerXYZ(x,y,z,delta,o,k){
  const c=Math.cos(-delta), s=Math.sin(-delta), px=x-A0.x, py=y-A0.y, pz=z-A0.z, d=UA.x*px+UA.y*py+UA.z*pz, u=1-c;   /* Rodrigues: a turn of -delta about the steering axis UA through A0 (steerMatrix) */
  o[k]=A0.x+px*c+(UA.y*pz-UA.z*py)*s+UA.x*d*u; o[k+1]=A0.y+py*c+(UA.z*px-UA.x*pz)*s+UA.y*d*u; o[k+2]=A0.z+pz*c+(UA.x*py-UA.y*px)*s+UA.z*d*u;
}
/* the kick lever's state as the code the shader reads: s (0 ready .. 1 the bottom of the stroke), f (0 folded .. 1 out); 0 = at rest */
export function kickCode(s,f){ if(!(s>0)&&!(f>0)) return 0; return 1+Math.round(clamp(s,0,1)*63)+64*Math.round(clamp(f,0,1)*3); }
/* brief 115: the controls' state as the number the shader reads (KICK_VS above) and the replays keep (st.kc = the kick lever's code + 512 * this): thr 0..1, the levers fr / cl (0 = off, > 0 = a finger on it, up to 1 = pulled in), the pedal br 0..1, the gear lever gs -1 / 0 / 1 */
export function workCode(thr,fr,cl,br,gs){ const lv=x=>x>0.02?1+Math.round(clamp((x-0.12)/0.88,0,1)*6):0; return Math.round(clamp(thr,0,1)*15)+16*lv(fr)+128*lv(cl)+1024*Math.round(clamp(br,0,1)*3)+4096*(gs>0.35?1:gs<-0.35?2:0); }
export function steerOf(st){ return steerAngle(st)*BIKE.steerGain; }
export function steerAngle(st){ if(st.steer!=null) return st.steer; const k=st.k||0; return clamp(Math.atan(BIKE.WB*k)*(st.air?0.25:1)*0.9,-BIKE.STEER_MAX,BIKE.STEER_MAX); }
function lodOf(K,i,d){
  if(d==null||!isFinite(d)) return 0;
  const nset=K.sets.length; let l=K.cur[i];
  if(l<0){ l=0; while(l<nset-1&&d>K.th[l]) l++; return l; }
  while(l<nset-1&&d>K.th[l]*1.08) l++;
  while(l>0&&d<K.th[l-1]*0.92) l--;
  return l;
}
/* the close level of detail (LOD 0, 21.8k triangles a bike, drawn twice with the shadow pass) is for the nearest q.bikeHi bikes only: the cut distance is the N-th nearest of the last frame (polish step, director note D6: the tier flag the bike never read) */
function capHi(K,l,d,i){ if(K.lo) return (l===0&&K.nearMax>0&&d>K.cutN*(K.cur[i]===0?1:0.9))?1:l;   /* (brief 91 round 1: the Fire TV tier draws the nearest K.nearMax bikes with the real wheels, the rest with the far bike: a crash shot with the whole field inside 10 m cost 22 mid bikes) */
  return (l===0&&K.sets[0].lod===0&&(d>K.cutD||K.hiMax<=0))?1:l; }
/* every frame starts with the first bike posed or hidden again (the riders are posed in order, each once a frame): the sets are emptied */
function newFrame(K,i,relod){ if(i<=K.lastI){ if(!relod){ const tn=(typeof performance!=="undefined"?performance.now():Date.now())*0.001; K.fdt=clamp(tn-K.tl,0.004,1); K.tl=tn; } for(const S of K.sets){ S.cnt=0; for(const m of S.meshes){ m.count=0; m.visible=false; } if(S.blur){ S.blur.count=0; S.blur.visible=false; } }
    const n=K.n, hm=K.hiMax, nm=K.lo?K.nearMax:0;   /* the cut distances = the hm-th / nm-th nearest of the last frame: one typed buffer made once, sorted in place (no array made per frame, round 2) */
    if((hm>0&&hm<n)||(nm>0&&nm<n)){ const sb=K.sb||(K.sb=new Float32Array(n)); sb.set(K.dist); sb.sort(); K.cutD=hm>0&&hm<n?sb[hm-1]+0.001:1e9; K.cutN=nm>0&&nm<n?sb[nm-1]+0.001:1e9; } else { K.cutD=1e9; K.cutN=1e9; }
    K.dist.fill(1e9); }
  K.lastI=i; }
/* the bike's pose: B = the bike's world matrix; st = the per-frame state (compF, compR, spinF, spinR, lodD, mud, steer, k) */
/* number 9: a flat tyre (D bit 12 the front's, 13 the rear's: the model says it, r3d-crash.js damageOf): the wheel sags, its rim near the dirt (the matrix m, a wheel's in the world, pressed down in the bike's own frame about the ground) */
const FLAT=0.62;
function flatTyre(B,m){ _m3.copy(B).invert().multiply(m); _m3.elements[1]*=FLAT; _m3.elements[5]*=FLAT; _m3.elements[9]*=FLAT; _m3.elements[13]*=FLAT; m.multiplyMatrices(B,_m3); }
export function poseBike(M,i,B,st,dm){
  const K=M.bk; newFrame(K,i,st.relod);
  /* the damage: given (the live race) or taken out of the mud number (a replay's sample, the second pass of a frame: mud + 4 D; between two samples of a replay the number can fall between two codes for one picture: the last good one stands) */
  let mud=st.mud||0, D=dm; if(D==null){ D=0; if(mud>=3.5){ D=Math.floor(mud/4+0.0005); mud-=4*D; if(mud>1.01||mud<-0.01||D>16383){ D=K.dm[i]; mud=0.5; } } } K.dm[i]=D;
  if(st.lodCut) K.cur[i]=-1;
  K.dist[i]=(st.lodD!=null&&isFinite(st.lodD))?st.lodD:1e9;
  const li=capHi(K,lodOf(K,i,st.lodD),st.lodD,i); K.cur[i]=li;
  const S0=K.sets[li], slot=S0.cnt++, cf=st.compF||0, cr=st.compR||0;
  /* how far the wheels turned since the last frame: past a spoke's spacing the spokes alias, so they fade (screen-door dither) as the wheel blurs */
  /* (brief 99: st.relod = the second pass of the frame, after the camera is placed (r3d-riders.js relod): the wheels' blur is the first pass's, the spin is not counted twice) */
  let blur;
  if(st.relod) blur=K.bl[i]; else { const dsp=Math.max(Math.abs((st.spinR||0)-K.sp[i*2+1]),Math.abs((st.spinF||0)-K.sp[i*2])); K.sp[i*2]=st.spinF||0; K.sp[i*2+1]=st.spinR||0;
    const dn=dsp*(1/30)/K.fdt; blur=dn>6?0:clamp((dn-0.42)/0.5,0,0.9); K.bl[i]=blur; }   /* (the turn per frame is worked out for a frame of 1/30 s whatever the machine draws: 15 km/h = 0.42 rad, none below; full from 31 km/h) */
  for(const m of S0.meshes){ m.count=S0.cnt; m.visible=true; }
  /* this bike's colours and mud in its slot */
  const kc=(st.kc|0)>0?(st.kc|0):0; K.kc[i]=kc;   /* (brief 115: the low 9 bits are the kick lever's, the rest the controls') */
  S0.col.setXYZ(slot,Math.min(i,NBK-1)+0.5,blur+2*(kc>>9),Math.min(Math.max(mud*K.gr[i],0.05),0.999)+2*(kc&511)); S0.col.needsUpdate=true;   /* (number 30: nearly clean on the gate, then the race makes it dirty) */
  if(i<NBK){ K.U.c[i*4+3]=K.style[i]+(st.red&&!K.noRed?8:0)+16*K.nd[i]+K.fk[i]; K.U.a[i*4+3]=D; }   /* the red plate follows st.red (V.setRed) */
  let delta=0;
  if(S0.far){ S0.far.setMatrixAt(slot,B); } else {
    const P=S0.parts, wob=(D>>8)&3; delta=steerOf(st)+barShake(D,st);   /* (a front wheel out of true shakes the bars) */
    /* the steered frame S = B * steer; the lower fork slides up the fork axis by the compression */
    if(Math.abs(delta)>1e-4){ steerMatrix(delta,_m1); _S.multiplyMatrices(B,_m1); } else _S.copy(B);
    P.body.setMatrixAt(slot,B); if(D&7){ steerMatrix(delta+barTwist(D),_m1); _m2.multiplyMatrices(B,_m1); P.steer.setMatrixAt(slot,_m2); } else P.steer.setMatrixAt(slot,_S);   /* (bars twisted in their clamps: they stand askew while the wheel runs straight) */
    _a.copy(UA).multiplyScalar(cf); _m2.makeTranslation(_a.x,_a.y,_a.z); _F.multiplyMatrices(_S,_m2); P.fork.setMatrixAt(slot,_F);
    /* the front wheel: at the axle on the sliding fork, spinning about z */
    _q1.setFromAxisAngle(_c.set(0,0,1),-(st.spinF||0)); if(wob===1) _q1.multiply(_q2.setFromAxisAngle(_c.set(1,0,0),0.085)); _a.copy(BIKE.FA).addScaledVector(UA,cf); _m1.compose(_a,_q1,_s1); _m2.multiplyMatrices(_S,_m1); if(D&4096) flatTyre(B,_m2); P.wheelF.setMatrixAt(slot,_m2);
    if(S0.blur){ S0.blur.count=S0.cnt*2; S0.blur.visible=true; S0.blur.instanceColor.setXYZ(slot*2,blur,0,0); _m3.makeScale(BLUR_R[0],BLUR_R[0],1); _m1.multiplyMatrices(_m2,_m3); S0.blur.setMatrixAt(slot*2,_m1); }
    /* the swingarm pivots; the rear axle rides its arc */
    const sn=clamp((BIKE.RA.y+cr-BIKE.PIVOT.y)/ARM,-0.97,0.97), ang=-Math.asin(sn), rax=BIKE.PIVOT.x-ARM*Math.sqrt(1-sn*sn), ray=BIKE.PIVOT.y+sn*ARM;
    _q1.setFromAxisAngle(_c.set(0,0,1),ang); _m1.compose(BIKE.PIVOT,_q1,_s1); _m2.multiplyMatrices(B,_m1); P.swing.setMatrixAt(slot,_m2);
    _q1.setFromAxisAngle(_c.set(0,0,1),-(st.spinR||0)); if(wob===2) _q1.multiply(_q2.setFromAxisAngle(_c.set(1,0,0),0.085)); _a.set(rax,ray,0); _m1.compose(_a,_q1,_s1); _m2.multiplyMatrices(B,_m1); if(D&8192) flatTyre(B,_m2); P.wheelR.setMatrixAt(slot,_m2);
    if(S0.blur){ S0.blur.instanceColor.setXYZ(slot*2+1,blur,0,0); _m3.makeScale(BLUR_R[1],BLUR_R[1],1); _m1.multiplyMatrices(_m2,_m3); S0.blur.setMatrixAt(slot*2+1,_m1); S0.blur.instanceColor.needsUpdate=true; S0.blur.instanceMatrix.needsUpdate=true; }
    /* the shock: from the linkage (it rises as the wheel does) to the frame mount */
    _a.copy(BIKE.SHOCK_TOP).sub(BIKE.SHOCK_BOT).normalize(); _b.copy(BIKE.SHOCK_BOT).addScaledVector(_a,clamp(cr/BIKE.TRAVEL,-0.45,1)*BIKE.SHOCK_STROKE).applyMatrix4(B); _c.copy(BIKE.SHOCK_TOP).applyMatrix4(B); if(BIKE.TWIN){ P.swing.getMatrixAt(slot,_m2); _b.copy(BIKE.TWIN).applyMatrix4(_m2); }   /* (twin shocks: their lower eyes ride on the swing arm) */
    _fw.set(1,0,0).transformDirection(B); bone(P.shock,slot,_b,_c,1,_fw); if(BIKE.TWIN&&K.mono[i]) P.shock.setMatrixAt(slot,_Z);   /* (one maker's single shock was hidden under the tank from 1975 on) */
  }
  /* (number 8: the plates' own meshes are only for plates that lie on the ground now: r3d-riders.js looseStep; the ones on the bikes are painted: below) */
  /* (milestone 2: the numbers are part of the bike now: the side panels and the curved front plate (steer group) are painted by the bike's shader from the rider's cell, with the mud,
     the clear coat and the near-lens fade of the bike) */
}
export function hideBike(M,i){
  const K=M.bk; newFrame(K,i); K.cur[i]=-1; K.dist[i]=1e9;
}
/* the Fire TV budget: a bike wholly outside the picture, left out of the second pass of the frame (r3d-riders.js relod): no slot this frame, its frame clock untouched */
export function cullBike(M,i,d,cut){ const K=M.bk; newFrame(K,i,true); if(cut) K.cur[i]=-1; K.dist[i]=(d!=null&&isFinite(d))?d:1e9; K.cur[i]=capHi(K,lodOf(K,i,d),d,i); }   /* (its level of detail and its distance go on as if it were drawn: the cut distances, and so the levels of the bikes in the picture, are as before) */
/* how many bikes each level of detail holds this frame (tests, the viewer) */
export function lodCounts(M){ return M.bk.sets.map(S=>S.cnt); }
/* the front plate (milestone 2): curved round the fork, its edges 2 cm back (the plate quad's local x across, z its face) */
export function plateGeo(){ const g=new THREE.PlaneGeometry(1,1,8,1), P=g.attributes.position; for(let i=0;i<P.count;i++){ const x=P.getX(i); P.setZ(i,-0.022*4*x*x); } g.computeVertexNormals(); return g; }
/* the old geometry names (the model is r3d-bike-model.js now): the close body and the wheels */
export function chassisGeo(){ return buildBike(1).body; }
export function wheelGeo(){ return buildWheel(1,true); }
export function plasticsGeo(){ return buildBike(1).body; }
export function trimGeo(){ return buildBike(1).steer; }
export function forkGeo(){ return buildBike(1).fork; }
export function swingGeo(){ return buildBike(1).swing; }
const V3=(x,y,z)=>new THREE.Vector3(x,y,z);
export {V3};
export function tube(a,b,r,c,seg,capped){ const d=new THREE.Vector3().subVectors(b,a), len=d.length(), g=new THREE.CylinderGeometry(r,r,len,seg||6,1,!capped); g.translate(0,len/2,0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize())); g.translate(a.x,a.y,a.z); return g; }
export {triCount};
