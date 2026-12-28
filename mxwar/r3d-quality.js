/* MOTOCROSS WAR 3D — QUALITY (owner: perf): the quality TIERS, the adaptive-resolution ladder, the GPU classification and probe, the level-of-detail and
   texture-budget helpers, and the in-game BENCHMARK (r3d-perf-bench.js). Everything a specialist needs to know about "how much may I spend" is in ONE place:
   Q.options(LO) -> the flags every builder receives, Q.live -> the flags that move at run time (the ladder), V.qualityNames() / V.setQuality(name).
   TIERS (CONTRACT.md section 3 has the full table):  firetv (FIRE TV: Fire TV Stick class, 960x540 up to 1280x720, no real shadows, no post, 30 fps),
   balanced (mid phones / old laptops, 60 fps), high (today's full look; real shadows, bloom + SMAA slots), ultra (big GPUs: 2048 shadows, DoF, 900 particles).
   Legacy names of the capture harness still work: stick = firetv, low = firetv, medium = balanced.
   How a tier is chosen: ?quality= / ?tier= (or ?q= on the capture page) > a stored choice for this GPU > the GPU string + a 40 ms probe. The ladder then holds
   the frame rate (30 fps on a TV, 60 on a phone) by moving the render scale in 7 small steps and shedding effects in a fixed order, with dwell times and
   bans so it never pumps; it stores what it learned.
   Exports: isTV, motionMode, detectWeakGPU, classifyGpu, TIERS, STEPS, tierNames, resolveTier, createLadder, createLod, texBudget, createQuality. */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;
import {setAniso} from "./r3d-util.js";
import {createBench} from "./r3d-perf-bench.js";
import {createWarm} from "./r3d-perf-warm.js";
import {createUpscaler,readUpStore} from "./r3d-upscale.js";   /* N3: the sharp upscale of a picture that is smaller than the screen (the Fire TV) */
const GL=typeof window!=="undefined"?window:globalThis;
/* the REAL clock: the capture harness replaces performance.now with a virtual one, and a GPU probe or a GPU sample must be timed with the wall clock */
const nowMs=(GL.Performance&&GL.Performance.prototype&&GL.Performance.prototype.now&&GL.performance)?()=>GL.Performance.prototype.now.call(GL.performance):()=>Date.now();

/* a TV (the Fire TV app and Party Mode's screen set data-tv on the page) */
export function isTV(){ return document.documentElement.hasAttribute("data-tv"); }
/* "off" = reduced motion, "lo" = Reduce effects, "full" */
export function motionMode(){ const B=GL.BGUI; if(document.documentElement.getAttribute("data-motion")==="reduce"||(B&&B.reducedMotion&&B.reducedMotion())) return "off"; return document.documentElement.getAttribute("data-effects")==="reduced"?"lo":"full"; }

/* ---------------------------------------------------------------- the GPU: what is it, how strong (a prior; the probe and the ladder correct it) */
/* class: 0 weak (Fire TV Stick, old phones, Pi), 1 mid (mid phones, integrated laptop GPUs), 2 strong (new phones, Apple, big integrated), 3 big (discrete desktop GPUs, Apple M);
   -1 = a software rasteriser (never fast). The rules are tested top to bottom; the first match wins. */
const GPU_RULES=[
  [/swiftshader|llvmpipe|softpipe|software rasteri|basic render driver|mesa offscreen|microsoft basic/i,-1,"software"],
  [/Mali-(?:4\d\d|T[6-8]\d\d|G31(?!\d)|G51(?!\d))|Mali-G52 ?MC?1(?!\d)/i,0,"mali-low"],
  [/PowerVR|\bIMG\b|GE8\d\d\d|GX6\d\d\d|SGX|Rogue G/i,0,"powervr"],
  [/VideoCore|Vivante|Tegra (?:2|3|4|K1)(?!\d)|Adreno \(TM\) [2-5]\d\d(?!\d)|Adreno [2-5]\d\d(?!\d)/i,0,"old-mobile"],
  [/Intel.*(?:HD Graphics (?:[2-5]\d\d\d|4[0-1]\d|50[0-5])(?!\d)|GMA|Q\d\d)/i,0,"intel-old"],
  [/Mali-G(?:52|57|68|71|72|76)(?!\d)|Adreno \(TM\) 6[0-3]\d(?!\d)|Adreno 6[0-3]\d(?!\d)/i,1,"mobile-mid"],
  [/Apple M\d|GeForce (?:GTX|RTX)|NVIDIA|Radeon (?:RX|Pro|VII)|Arc\(TM\)|Arc A\d|Quadro|RTX/i,3,"discrete"],
  [/Immortalis|Mali-G(?:77|78|310|510|610|615|620|710|715|720)(?!\d)|Adreno \(TM\) (?:6[4-9]|[7-9]\d)\d(?!\d)|Adreno (?:6[4-9]|[7-9]\d)\d(?!\d)|Xclipse/i,2,"mobile-high"],
  [/Iris Xe|Iris\(R\) Xe|Radeon.*Graphics|Intel.*(?:UHD|Iris|HD Graphics)/i,1,"integrated"],
  [/Apple/i,2,"apple"]
];
export function classifyGpu(s){
  s=String(s||"");
  for(let i=0;i<GPU_RULES.length;i++){ const r=GPU_RULES[i]; if(r[0].test(s)) return {cls:r[1],family:r[2],string:s,software:r[1]<0}; }
  return {cls:1,family:"unknown",string:s,software:false};
}
export function gpuString(gl){
  try{ const d=gl.getExtension("WEBGL_debug_renderer_info"); return String(d?gl.getParameter(d.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)); }catch(e){ return ""; }
}
/* kept for the old callers: a weak GPU (real shadows off) */
export function detectWeakGPU(renderer){
  try{ const g=classifyGpu(gpuString(renderer.getContext())); return g.cls<=0; }catch(e){ return false; }
}

/* ---------------------------------------------------------------- the tiers: THE named flags every specialist reads */
export const STEPS=[1,0.9,0.8,0.75,0.67,0.6,0.5];   /* the render-scale ladder (x the pixel-ratio cap): 7 steps, about 10% apart */
export const TIERS={
  firetv:{id:"firetv",rank:0,label:"FIRE TV",aliases:["stick","low"],fps:30,lo:true,msaa:true,
    note:"Fire TV Stick 4K Max class (the CEO's TV, 2026-10-18: Mali-G52 / G57 MC2 class GPU, 4 x Cortex-A55, 2 GB) and older Sticks: 960x540 up to 1280x720, 4x MSAA (resolved in the tile memory of a Mali: about free), blob shadows, no post chain, the simple world with the lit crowd cards (crowd 0.7)",
    res:{maxPR:1.0,maxPRtv:2.0,capW:1280,tvW:1280,start:0.75,min:0.75,floorW:960},   /* (N3: floorW = the narrowest picture a TV is ever drawn at, 960x540: the ladder stops there and takes the rest from the particles; before it ran down to 0.5 = 640x360) */
    shadow:{real:false,size:512,soft:false},
    post:{on:false,bloom:false,bloomScale:0.5,aa:"none",dof:false,shafts:false},
    fog:{on:true,far:0.75},
    fx:{particles:160,scale:1},
    crowd:{detail:0.7,anim:false},   /* milestone 2 (QD look #5, "dark flat lower stands"): the crowd CARDS on the TV too (0.35 = none): +1 draw call, +28k triangles, +1.3 MB textures; no measurable frame cost here (table/ab-firetv.json). Reduce effects keeps 0.35 (Q.options) */
    scenery:{trees:0.4,terrain:0.5},
    riders:{full:4,mid:6,near:14,far:40},riderHi:3,riderHiMax:14,riderBigPx:100,bikeLod:[10],bikeHi:0,dirtTier:"lo",replay:false,
    stadium:{twinkle:true,roofBanks:8,heroSigns:0,shaftI:0.065},   /* (milestone 2 merge, the stadium's request: the tier owns these; the values are the stadium's own defaults. heroSigns 0: the simple world) */
    tex:{max:512,aniso:1,budgetMB:24},
    budget:{calls:46,tris:150000,geoMB:6}},   /* triangles 110k -> 150k (milestone 2): the target is now a Mali-G52 MC2 class stick (the CEO's 4K Max), not a G31 MP2; 150k x 30 fps is far below its vertex rate. Calls stay 46: the stick's CPU is the limit */
  balanced:{id:"balanced",rank:1,label:"BALANCED",aliases:["medium","mid"],fps:60,fpsTV:30,lo:false,msaa:false,
    note:"mid phones, old laptops, integrated GPUs: real shadows (1024), half-resolution bloom, FXAA-class edges, 60 fps",
    res:{maxPR:1.25,tvW:1280,start:1,min:0.5},
    shadow:{real:true,size:1024,soft:false},
    post:{on:true,bloom:true,bloomScale:0.5,aa:"fxaa",dof:false,shafts:false},
    fog:{on:true,far:0.9},
    fx:{particles:360,scale:1},
    crowd:{detail:0.7,anim:false},
    scenery:{trees:0.7,terrain:0.8},
    riders:{full:8,mid:8,near:22,far:60},riderHi:4,riderHiMax:7,riderBigPx:100,bikeLod:[6,17],bikeHi:2,dirtTier:"hi",replay:true,
    stadium:{twinkle:true,roofBanks:12,heroSigns:22,shaftI:0.065},
    tex:{max:1024,aniso:4,budgetMB:48},
    budget:{calls:60,tris:200000,geoMB:10}},
  high:{id:"high",rank:2,label:"HIGH",aliases:[],fps:60,fpsTV:60,lo:false,msaa:false,
    note:"today's full look: real shadows (1024), full-resolution bloom + SMAA slots, 520 particles, animated crowd",
    res:{maxPR:1.75,tvW:1280,start:1,min:0.5},
    shadow:{real:true,size:1024,soft:false},
    post:{on:true,bloom:true,bloomScale:1,aa:"smaa",dof:false,shafts:true},
    fog:{on:true,far:1},
    fx:{particles:520,scale:1},
    crowd:{detail:1,anim:true},
    scenery:{trees:1,terrain:1},
    riders:{full:12,mid:10,near:30,far:80},riderHi:5,bikeLod:[6,14],bikeHi:3,dirtTier:"hi",replay:true,
    stadium:{twinkle:true,roofBanks:18,heroSigns:22,shaftI:0.065},   /* (twinkle: the phone flashes of a crowd that does not move; an animated crowd has its own) */
    tex:{max:1024,aniso:8,budgetMB:96},
    pieces:{soft:true,casters:true,crumbs:0.45,blades:0.6,mb:false,shafts:true,puddles:false,relief:true,shadowSize:1536},   /* (number 33, the phone's picture: the pieces r3d-phonegfx.js and the ladder's phone cuts switch, one by one) */
    budget:{calls:90,tris:350000,geoMB:16}},
  ultra:{id:"ultra",rank:3,label:"ULTRA",aliases:["max"],fps:60,fpsTV:60,lo:false,msaa:false,
    note:"big GPUs: 2048 soft shadows, 900 particles, every rider detailed, 2x pixel ratio, 1920 wide on a TV",
    res:{maxPR:2.0,tvW:1920,start:1,min:0.5},
    shadow:{real:true,size:2048,soft:true},
    post:{on:true,bloom:true,bloomScale:1,aa:"smaa",dof:false,shafts:true},
    fog:{on:true,far:1},
    fx:{particles:900,scale:1},
    crowd:{detail:1,anim:true},
    scenery:{trees:1,terrain:1},
    riders:{full:22,mid:0,near:60,far:120},riderHi:10,bikeLod:[12,34],bikeHi:8,dirtTier:"hi",replay:true,
    stadium:{twinkle:true,roofBanks:18,heroSigns:22,shaftI:0.065},
    tex:{max:2048,aniso:16,budgetMB:192},
    pieces:{soft:true,casters:true,crumbs:1,blades:1,mb:false,shafts:true,puddles:true,relief:true,shadowSize:2048},
    budget:{calls:140,tris:600000,geoMB:32}}
};
/* L9: "struct" = the phone's film sets every point against what lies round it (r3d-phone-post.js: two small passes and one more read a point): a piece of its own, the ladder takes it out before the light shafts */
TIERS.high.pieces.struct=true; TIERS.ultra.pieces.struct=true;
/* FIRE TV LITE (fix2, 2026-12-19: the CEO's Party TV fell from the 3D race to the 2D map). The step UNDER the FIRE TV floor, for the weakest sticks (a Mali-G31 /
   PowerVR GE8300 class GPU, 1-1.5 GB shared): 960 wide at most (CSS upscales it), 30 fps, no shadows, no post, the smallest dust pools, the crowd as cut-outs
   only, 2 riders in full detail (6 more mid, the rest low), 256 px textures, tighter call and triangle budgets. Never chosen by the GPU string or the probe:
   only by the ladder (Q.demote from FIRE TV when the FIRE TV floor is still too slow), by a stored demotion on this GPU, or by hand (?quality=lite). A TV at
   the LITE floor stays in 3D (Q.tooSlow still fires, the Party TV only reports it). */
TIERS.lite={id:"lite",rank:0,label:"FIRE TV LITE",aliases:["firetvlite","fire tv lite","firetv-lite","tvlite"],fps:30,lo:true,msaa:true,lite:true,
  note:"the weakest Fire TV Sticks (Mali-G31 / PowerVR GE8300 class, 1-1.5 GB): 960x540 down to 480x270, no shadows, no post, the smallest dust pools, crowd cut-outs, 2 full-detail riders",
  res:{maxPR:1.0,maxPRtv:2.0,capW:960,tvW:960,start:1,min:1,floorW:960},
  shadow:{real:false,size:512,soft:false},
  post:{on:false,bloom:false,bloomScale:0.5,aa:"none",dof:false,shafts:false},
  fog:{on:true,far:0.6},
  fx:{particles:60,scale:0.5,specks:400,spk:0.5,clods:40,puffs:12,haze:0,motes:0,lens:0,rock:4,rate:0.35},   /* (clods set: r3d-fx takes these as its pool sizes) */
  crowd:{detail:0.35,anim:false},
  scenery:{trees:0.2,terrain:0.4},
  riders:{full:2,mid:6,near:10,far:30},riderHi:2,bikeLod:[4],bikeHi:0,dirtTier:"lo",replay:false,
  stadium:{twinkle:false,roofBanks:4,heroSigns:0,shaftI:0.065},
  tex:{max:256,aniso:1,budgetMB:12},
  budget:{calls:38,tris:100000,geoMB:4}};
const ORDER=["firetv","balanced","high","ultra"];
const ALL=["lite"].concat(ORDER);   /* (LITE is below the GPU classes: the probe and the priors never pick it) */
export function tierNames(){ return ORDER.slice(); }
/* a tier id from a name, an alias (stick / low / medium ...) or null */
export function resolveTier(name){
  if(name==null) return null; const s=String(name).toLowerCase().trim();
  if(TIERS[s]) return s;
  for(let i=0;i<ALL.length;i++){ if(TIERS[ALL[i]].aliases.indexOf(s)>=0) return ALL[i]; }
  if(s==="firetv"||s==="fire tv"||s==="fire-tv"||s==="tv") return "firetv";
  return null;
}

/* ---------------------------------------------------------------- the rungs: what the ladder moves along (one integer, small steps, fixed order) */
/* The cuts, in the order they are made when frames run long: resolution first (cheap, hardly visible at 10 feet), then the lightest effects, then the
   shadows, then more resolution, then the crowd's animation and the bloom. A cut that this tier has nothing to cut for is skipped. The first
   rungs of a tier that starts below full scale (FIRE TV starts at 0.75 = 960 of 1280) are "bonus" rungs UP: scale 0.8, 0.9, 1.0.
   Milestone 2: the ladder no longer switches the POST CHAIN itself off mid-race. Drawing the scene to the screen instead of into the chain's HDR target needs another
   program for EVERY material (tone mapping and the colour space move into them): 26-28 programs compiled at once, a 2.3 s freeze on BALANCED and 16 s on HIGH here
   (BG_audit/sprint/mxvis2/perf/before-probe-1280.json), or twice the shaders to compile before the gate. A chain without bloom or depth of field (the scene target +
   one tone-map / grade / FXAA pass) stays as the floor; a device still too slow there is demoted one tier for the next race (Q.demote), whose world is built without a chain. */
const CUTS=[["s"],["s"],["fx",0.6],["dof"],["bloomHalf"],["shadows"],["s"],["crowd"],["fx",0.35],["bloom"],["s"],["s"]];
/* THE PHONE'S CUTS (number 33): a phone that draws for the TV (or a phone / laptop that plays alone on HIGH / ULTRA) is cut in this order: the size of the picture first (the last size
   step is 1280 of 1920: the floor, 720p), then the dear pieces one by one, the cheap-to-see ones first: motion blur, depth of field, the light shafts, the bloom at full size,
   the shadows thrown by fences and blocks, half the dust, half the crumbs and blades near the lens, the shadow map's size. Never cut: the crowd, the dirt, the riders, their shadows (the last rung). */
const PCUTS=[["s"],["s"],["s"],["s"],["mb"],["dof"],["ao"],["shafts"],["bloomHalf"],["casters"],["fx",0.6],["relief"],["crumbs",0.5],["s"],["shsize"],["fx",0.35],["bloom"],["shadows"]];
PCUTS.splice(PCUTS.findIndex(c=>c[0]==="shafts"),0,["struct"]);
function nearestStep(v){ let b=0,bd=9; STEPS.forEach((s,i)=>{ const d=Math.abs(s-v); if(d<bd){ bd=d; b=i; } }); return b; }
/* phone: 0 / false = the ordinary cuts; a number > 0 = the phone's cuts for a picture that many pixels wide at the most (the size steps stop where the picture would get under 1280 wide, the floor: 720p);
   -1 = the phone's cuts relative to the screen (a phone or laptop that plays alone: five size steps) */
export function buildRungs(tier,noBonus,phone,maxSi){
  const s0=Math.min(nearestStep(tier.res.start||1),maxSi==null?9:maxSi), P=tier.pieces||{}, ph=!!(phone&&(tier.pieces||phone>0));
  let floor=4; if(phone>0){ floor=0; STEPS.forEach((v,i)=>{ if(v*phone>=1279) floor=i; }); }
  const st={si:s0,shadows:!!tier.shadow.real,fx:1,dof:!!tier.post.dof,bloom:tier.post.bloom?(tier.post.bloomScale||1):0,post:!!tier.post.on,crowdAnim:!!tier.crowd.anim,
    mb:!!P.mb,ao:tier.post.on&&tier.pieces?true:false,soft:!!P.soft,shafts:!!P.shafts&&!!tier.post.shafts,casters:!!P.casters,relief:!!P.relief,crumbs:P.crumbs||0,shsize:P.shadowSize||tier.shadow.size};
  st.struct=!!(P.struct&&tier.post.on);
  const rungs=[Object.assign({},st)];
  (ph?PCUTS:CUTS).forEach(c=>{
    const n=Object.assign({},st); let did=false;
    switch(c[0]){
      case "s": if(n.si<Math.min(ph?floor:STEPS.length-1,maxSi==null?9:maxSi)){ n.si++; did=true; } break;
      case "mb": if(n.mb){ n.mb=false; did=true; } break;
      case "ao": if(n.ao){ n.ao=false; did=true; } break;
      case "soft": if(n.soft){ n.soft=false; did=true; } break;
      case "struct": if(n.struct){ n.struct=false; did=true; } break;
      case "shafts": if(n.shafts){ n.shafts=false; did=true; } break;
      case "casters": if(n.casters){ n.casters=false; did=true; } break;
      case "relief": if(n.relief){ n.relief=false; did=true; } break;   /* (the lumps of the dirt that stand up near the lens: r3d-track.js GL_REL) */
      case "crumbs": if(n.crumbs>0.2){ n.crumbs*=c[1]; did=true; } break;
      case "shsize": if(n.shsize>1024){ n.shsize=1024; did=true; } break;
      case "fx": if(n.fx>c[1]){ n.fx=c[1]; did=true; } break;
      case "dof": if(n.dof){ n.dof=false; did=true; } break;
      case "bloomHalf": if(n.bloom>0.5){ n.bloom=0.5; did=true; } break;
      case "shadows": if(n.shadows){ n.shadows=false; did=true; } break;
      case "crowd": if(n.crowdAnim){ n.crowdAnim=false; did=true; } break;
      case "bloom": if(n.bloom>0){ n.bloom=0; did=true; } break;
      case "post": if(n.post){ n.post=false; n.bloom=0; n.dof=false; did=true; } break;
    }
    if(did){ Object.assign(st,n); rungs.push(Object.assign({},st)); }
  });
  let bonus=0;
  if(!noBonus) for(let si=s0-1;si>=0;si--){ rungs.unshift(Object.assign({},rungs[0],{si:si})); bonus++; }
  return {rungs:rungs,k0:bonus};
}
/* the relative frame cost of a rung (arbitrary units, from the measured split of the base frame: ~35% fixed calls / triangles, ~40% fill, ~10% shadow pass,
   ~10% post, ~5% particles); only RATIOS are used, to predict whether one rung up would still hold the frame rate */
export function rungCost(r,tier){
  const s=STEPS[r.si]; return 0.35+0.40*s*s+(r.shadows&&tier.shadow.real?0.10*((r.shsize||1024)>1024?1.4:1):0)+(r.post?0.10*(0.4+0.6*(r.bloom||0)+(r.dof?0.5:0)):0)+(r.mb?0.30*s*s:0)+0.05*r.fx+(r.soft?0.03:0)+(r.casters?0.025:0)+(r.relief?0.03:0)+0.02*(r.crumbs||0)+(r.shafts?0.02:0);
}

/* ---------------------------------------------------------------- THE LADDER: a pure controller (no GL, no clock: tested on simulated devices in BG_audit/sprint/mxvis/perf/ladder-sim.js
   and BG_audit/sprint/mxvis2/perf/tools/ladder-sim2.js)
   frame(dt, work, js, late) -> null | {from, to, why}.  dt = seconds between frames, work = the frame's own cost in ms when sampled (sim + draw + a GPU finish), else null;
   js = this frame's JavaScript ms (the simulation + issuing the draws; every frame), late = the GPU had NOT finished the previous frame when this one began (a fence; null = unknown).
   T = the frame time to hold (33.3 ms on a TV, 16.7 ms elsewhere; a vsync'd frame lasts a whole number of 16.7 ms, so a 35 ms frame is really 50).
   DOWN: the 1.2 s mean frame time is over T x 1.18 AND its median over T x 1.08 (milestone 2: stalls alone never cut) on two evaluations in a row, AND the frame itself is the slow part
   (milestone 2: its JavaScript median over 70% of T, or the GPU still busy at the start of over 35% of the frames, or its sampled cost over 85% of T): frames that are late for any other
   reason (another process, the browser, a 48 Hz callback rate, a stall) cut nothing, they are counted in S.external. One rung (two when over T x 1.7); the rung left is banned for 3 dwells
   (21 s), and each repeat doubles the ban.
   UP: only after a dwell (7 s; 3 s when there is lots of room; doubling to 90 s after a failed try), the mean on target, 4 samples of the frame's own cost that PREDICT (cost model ratio of the rung
   above) <= 82% of T, and the rung not banned. A try is watched for 3.5 s and undone at once when its own cost samples exceed 97% of T or the mean climbs over T x 1.15. Never pumps: bans double.
   S.wantSample() says when a cost sample (a GPU finish: it stalls the pipeline for that one frame) is worth taking: only while an UP move is near or a try is watched. S.hold(s) postpones
   every decision (a resolution change that waits for a camera cut). */
export function createLadder(cfg){
  const T=cfg.T, n=cfg.rungs.length, costOf=cfg.cost; let k=Math.max(0,Math.min(n-1,cfg.k0|0)), t=0, dwell=cfg.dwell||7;
  const S={T:T,n:n,fails:0,downs:0,ups:0,reverts:0,mean:0,med:0,external:0,why:"",log:[]};
  let peak=0,win=[],wSum=0,samples=[],lastEval=0,slowEvals=0,tChange=-1e9,settle=cfg.warm!=null?cfg.warm:2.5,watch=null,upOk=0;
  const jsW=[], lateW=[];   /* per frame of the window: the JavaScript ms and the GPU-late flag (-1 unknown, 0, 1) */
  let quiet=0, quietUntil=0, quietJs=0;   /* no cost samples for an UP move until then (see wantSample) */
  let longN=0;   /* (fix2) frames over 220 ms in a row */
  function jsMed(){ const a=[]; for(let i=0;i<jsW.length;i++) if(jsW[i]>=0) a.push(jsW[i]); return a.length>=6?med(a):0; }
  const bans={}, banN={}; const WINS=1.2;
  function reset(){ win.length=0; jsW.length=0; lateW.length=0; wSum=0; samples.length=0; slowEvals=0; }
  function med(a){ const s=a.slice().sort((x,y)=>x-y); return s[s.length>>1]; }
  /* is it OUR frame that is slow? own: true (the JavaScript, the GPU or the sampled cost says so), false (none of them: somebody else's delay), null (not known yet: the ladder asks
     for two cost samples, see wantSample). A controller fed with no JS times and no fences (an old caller) behaves as before: slow = ours. */
  let unsure=false;
  function own(){
    let jn=0, ln=0, lc=0; const js=[];
    for(let i=0;i<jsW.length;i++){ if(jsW[i]>=0){ js.push(jsW[i]); jn++; } if(lateW[i]>=0){ ln++; lc+=lateW[i]; } }
    const w3=samples.length>=2?med(samples.slice(-3)):-1;
    if(jn<6&&ln<6) return {own:true,why:"no frame data"};
    const jm=jn>=6?med(js):0, lf=ln>=6?lc/ln:0;
    if(jm>T*0.7) return {own:true,why:"JS "+jm.toFixed(1)+" ms"};
    if(lf>0.35) return {own:true,why:"GPU busy at "+Math.round(lf*100)+"% of frame starts"};
    if(w3<0) return {own:null,why:"JS "+jm.toFixed(1)+" ms, GPU late "+Math.round(lf*100)+"%: sampling the cost"};
    if(w3>T*0.85) return {own:true,why:"frame cost "+w3.toFixed(1)+" ms"};
    return {own:false,why:"JS "+jm.toFixed(1)+" ms, GPU late "+Math.round(lf*100)+"%, cost "+w3.toFixed(1)+" ms"};
  }
  /* the window's MEDIAN frame time: a slow device has most frames slow, a busy machine (another process, a GC, a stall) has a few very slow ones. Milestone 2: the ladder needs BOTH the
     trimmed mean and the median over the line before it cuts anything, so stalls alone can never walk the picture down to the floor (the QD's run walked rung 0 -> 10 on stalls alone) */
  function tmed(){ const c=win.length; if(!c) return 0; const s=win.slice().sort((x,y)=>x-y); return s[c>>1]*1000; }
  /* the window's mean frame time with its slowest 6% left out: one hitch (a GC, a texture upload) is not a slow device */
  function tmean(){ const c=win.length; if(c<12) return wSum/c*1000; const s=win.slice().sort((x,y)=>x-y), drop=Math.max(1,Math.floor(c*0.06)); let sum=0; for(let i=0;i<c-drop;i++) sum+=s[i]; return sum/(c-drop)*1000; }
  function move(to,why){
    const from=k; k=to; quiet=0; quietUntil=0; peak*=costOf(to)/costOf(from); reset(); tChange=t; settle=t+1.6; const e={t:+t.toFixed(1),from:from,to:to,why:why}; S.log.push(e); if(S.log.length>40) S.log.shift(); return e;
  }
  /* a rung that was too slow cannot be tried again for a while, and each repeat doubles the wait (3 dwells, 6, 12 ... up to 10 minutes): a limit cycle dies out in two turns */
  function ban(j,extra){ banN[j]=(banN[j]||0)+1; bans[j]=t+Math.min(600,dwell*(cfg.banK||3)*Math.pow(2,banN[j]-1))+(extra||0); }
  Object.defineProperty(S,"k",{get:()=>k,set:v=>{ k=Math.max(0,Math.min(n-1,v|0)); reset(); tChange=t; settle=t+1.6; }});
  Object.defineProperty(S,"dwell",{get:()=>dwell});
  S.hold=function(sec){ settle=Math.max(settle,t+sec); };
  S.own=function(){ return own().own===true; };
  S.restart=function(){ reset(); settle=Math.max(settle,t+1.6); };   /* the frame changed under the controller (a deferred resolution step was applied): measure afresh */
  /* a cost sample is wanted: while a try up is watched, while a slow window is not known to be ours, or when an UP move is near and fewer than 4 fresh samples exist (after a "no",
     quiet for 7 s, then 14, then 20 s: a steady race at a rung it cannot leave takes 4 finishes every 20 s, not one every 30 frames) */
  S.wantSample=function(){ return !!watch||unsure||(k>0&&t>=quietUntil&&samples.length<4&&t-tChange>=dwell*0.5&&(bans[k-1]||0)<=t+2&&S.mean>0&&Math.min(S.mean,S.med)<=T*1.1); };
  S.frame=function(dt,work,js,late){
    t+=dt;
    /* a hitch (shader compile, tab wake-up): not a slow device. fix2: but a device whose frames ALL run over 220 ms (4 fps: the CEO's slow TV, a 6x-throttled
       software-GL run) was never seen by the ladder at all (mean 0, rung never moved): from the 4th long frame in a row they count, at most 0.5 s each */
    if(dt>0.22){ longN++; if(longN<4) return null; dt=Math.min(dt,0.5); } else longN=0;
    win.push(dt); jsW.push(js!=null&&js>=0?js:-1); lateW.push(late==null?-1:late?1:0); wSum+=dt;
    while(wSum>WINS&&win.length>6){ wSum-=win.shift(); jsW.shift(); lateW.shift(); }
    if(work!=null&&work>=0){ samples.push(work); if(samples.length>6) samples.shift(); peak=Math.max(work,peak); if(samples.length>=4){ const md=med(samples); if(md<peak*0.6) peak=md*1.1; } }   /* four samples all far below the old peak: the load has changed for good (six before milestone 2: the samples are rarer now) */
    peak*=Math.exp(-dt/90);   /* the recent worst frame cost, forgotten over about 90 s: slow swings of the load (a camera cut, the pack bunching up) must not fool a try up */
    if(t<settle||t-lastEval<0.4) return null; lastEval=t;
    if(wSum<0.8) return null;
    const m=tmean(), md=tmed(); S.mean=m; S.med=md;
    if(quietUntil>t&&quietJs>0){ const j=jsMed(); if(j>0&&j<quietJs*0.8){ quietUntil=0; quiet=0; } }   /* the load dropped: look again now */
    if(watch){
      /* a try one rung up is watched for 3.5 s: its own cost samples (3 of them) must fit in 95% of a frame, and the mean frame time must hold */
      const w3=samples.length>=3?med(samples.slice(-3)):null;
      if(t>watch.until){ watch=null; upOk++; if(upOk>=2){ dwell=Math.max(7,dwell*0.7); upOk=0; } }
      else if((m>T*1.15&&md>T*1.08&&win.length>=8)||(w3!=null&&w3>T*0.97)){ const w=watch; watch=null; S.reverts++; S.fails++; ban(w.to,dwell); dwell=Math.min(90,dwell*1.6); return move(w.from,"revert: the try up ran "+(w3!=null?w3.toFixed(1)+" ms of work":m.toFixed(1)+" ms")); }
    }
    if(m>T*1.18&&md>T*1.08){
      const o=own(); S.why=o.why;
      if(o.own===null){ unsure=true; return null; }                         /* (two cost samples first: wantSample) */
      unsure=false;
      if(!o.own){ slowEvals=0; S.external++; return null; }   /* late frames that are not ours: nothing we cut would help (milestone 2) */
      slowEvals++;
      if(slowEvals>=2&&k<n-1){
        /* how far down? the cost model says which rung would fit (at most 3 at once: the model is only a guide) */
        const have=samples.length>=2?Math.max(med(samples),m*0.8):m; let j=k+1; while(j<n-1&&have*costOf(j)/costOf(k)>T*0.95) j++;
        const to=Math.min(n-1,Math.max(k+1,Math.min(k+3,j)));
        if(watch) watch=null;
        ban(k,0); S.downs++;
        return move(to,"slow: "+m.toFixed(1)+" ms mean vs "+T.toFixed(1));
      }
      return null;
    } else { slowEvals=0; unsure=false; }
    if(k>0&&samples.length>=4&&Math.min(m,md)<=T*1.1){
      const w=Math.max(med(samples),peak*0.95), p1=w*costOf(k-1)/costOf(k);
      const dw=p1<=T*0.5?Math.max(3,dwell*0.4):dwell;           /* a lot of room: climb back quicker (after a load spike) */
      if(t-tChange>=dw&&(bans[k-1]||0)<=t&&p1<=T*(cfg.upMargin||0.82)){
        let to=k-1;
        if(k>=2&&(bans[k-2]||0)<=t&&w*costOf(k-2)/costOf(k)<=T*0.7) to=k-2;
        S.ups++; quiet=0; const e=move(to,"headroom: "+w.toFixed(1)+" ms of work predicts "+(w*costOf(to)/costOf(k)).toFixed(1)+" "+(k-to)+" rung(s) up"); watch={from:e.from,to:to,until:t+3.5}; return e;
      }
      if(!watch&&t-tChange>=dw&&(bans[k-1]||0)<=t){ quiet=Math.min(20,quiet?quiet*2:dwell); quietUntil=t+quiet; quietJs=jsMed(); samples.length=0; }   /* fresh samples said no: stop sampling for a while (7, 14, 20 s; sooner when the JavaScript gets 20% lighter) */
    }
    return null;
  };
  return S;
}

/* ---------------------------------------------------------------- level of detail and culling helpers (anyone may use them; the view feeds createLod every frame) */
/* createLod(tier-getter) -> L: L.update(cam, list, n, H) with list[i] = {x, y, z, visible}; fills L.level[i] (0 full, 1 mid, 2 low, 3 not in view), L.dist[i], L.px[i] (the rider's height
   on screen in pixels, 2 m tall) and L.counts. The nearest `full` riders in view are level 0, the next `mid` are level 1, the rest 2; a level only changes after 8 frames of
   asking for it (no popping at a boundary). */
export function createLod(){
  const fr=new THREE.Frustum(), pm=new THREE.Matrix4(), sph=new THREE.Sphere(new THREE.Vector3(),1.8);
  const L={level:new Uint8Array(64),want:new Uint8Array(64),hold:new Uint8Array(64),dist:new Float32Array(64),px:new Float32Array(64),counts:[0,0,0,0],frame:0,order:[]};
  L.inView=(x,y,z,r)=>{ sph.center.set(x,y,z); sph.radius=r||1; return fr.intersectsSphere(sph); };
  L.update=function(cam,list,n,H,t){
    L.frame++; n=Math.min(n,64);
    cam.updateMatrixWorld(); pm.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse); fr.setFromProjectionMatrix(pm);
    const cp=cam.position, th=Math.tan(cam.fov*Math.PI/360)*2, full=t.riders.full, mid=t.riders.mid, ord=L.order; ord.length=0;
    for(let i=0;i<n;i++){
      const s=list[i]; if(!s||!s.visible){ L.want[i]=3; L.dist[i]=1e9; L.px[i]=0; continue; }
      sph.center.set(s.x,s.y+0.9,s.z); const d=cp.distanceTo(sph.center); L.dist[i]=d; L.px[i]=d>0.1?2.0/(d*th)*H:H;
      if(!fr.intersectsSphere(sph)){ L.want[i]=3; continue; }
      ord.push(i);
    }
    ord.sort((a,b)=>L.dist[a]-L.dist[b]);
    for(let r=0;r<ord.length;r++){ const i=ord[r]; L.want[i]=(r<full&&L.dist[i]<t.riders.near)?0:(r<full+mid&&L.dist[i]<t.riders.far)?1:2; }
    L.counts[0]=L.counts[1]=L.counts[2]=L.counts[3]=0;
    for(let i=0;i<n;i++){
      if(L.want[i]===L.level[i]) L.hold[i]=0; else if(++L.hold[i]>=8||L.want[i]===3||L.level[i]===3){ L.level[i]=L.want[i]; L.hold[i]=0; }
      L.counts[L.level[i]]++;
    }
    return L;
  };
  return L;
}

/* ---------------------------------------------------------------- texture budget (estimates; canvas / image textures only) */
export function texBudget(root,tier){
  const seen=new Set(); let bytes=0, count=0, biggest=[];
  const add=t=>{ if(!t||!t.isTexture||seen.has(t.uuid)) return; seen.add(t.uuid); const im=t.image, w=(im&&(im.width||im.videoWidth))||0, h=(im&&(im.height||im.videoHeight))||0;
    const mip=t.generateMipmaps!==false&&t.minFilter!==1003&&t.minFilter!==1006; const b=w*h*4*(mip?4/3:1); bytes+=b; count++; biggest.push([b,w+"x"+h+(t.name?" "+t.name:"")]); };
  root.traverse(o=>{ const ms=o.material?(Array.isArray(o.material)?o.material:[o.material]):[]; ms.forEach(m=>{ for(const k in m){ const v=m[k]; if(v&&v.isTexture) add(v); } if(m.uniforms) Object.values(m.uniforms).forEach(u=>{ if(u&&u.value&&u.value.isTexture) add(u.value); }); }); });
  biggest.sort((a,b)=>b[0]-a[0]);
  const MB=bytes/1048576; return {count:count,MB:+MB.toFixed(1),budgetMB:tier?tier.tex.budgetMB:0,over:tier?MB>tier.tex.budgetMB:false,biggest:biggest.slice(0,4).map(b=>b[1])};
}
/* shrink canvas textures larger than `max` (a safety net for the tier's texture size; async image textures are the builder's business) */
export function fitTextures(root,max){
  let n=0; const seen=new Set();
  root.traverse(o=>{ const ms=o.material?(Array.isArray(o.material)?o.material:[o.material]):[]; ms.forEach(m=>{ for(const k in m){ const t=m[k];
    if(!t||!t.isTexture||seen.has(t.uuid)) continue; seen.add(t.uuid); const im=t.image; if(!im||!(im instanceof GL.HTMLCanvasElement)) continue;
    if(t.userData&&(t.userData.crisp||t.userData.fullSize||t.userData.live)) continue;   /* (r3d-crisp.js: a lettering picture drawn at its tier's size on purpose; the stadium's wall strip: its people and letters keep their size on every tier, r3d-stadium-bake.js; a canvas redrawn while racing, the video boards: a copy would freeze them) */
    const big=Math.max(im.width,im.height); if(big<=max) continue; const f=max/big, c=document.createElement("canvas"); c.width=Math.max(1,Math.round(im.width*f)); c.height=Math.max(1,Math.round(im.height*f));
    const x=c.getContext("2d"); x.imageSmoothingQuality="high"; x.drawImage(im,0,0,c.width,c.height); t.image=c; t.needsUpdate=true; n++; } }); });
  return n;
}

/* ---------------------------------------------------------------- the GPU probe: about 60 ms in all on a good GPU (11 frames). A fixed workload (61k lit triangles + 6 layers of a 32-iteration fragment shader on a 960x540 target),
   timed with gl.finish() on the REAL clock: the median of 8 frames after 3 warm-up frames. Thresholds (ms per frame): under 3 = fast, 3-12 = as the GPU string says, over 12 = one tier down, over 30 = two down.
   Calibration: this laptop's Intel UHD measures the number printed in CONTRACT.md; the bench panel shows it so the Fire TV's number can be added. */
export function probeGpu(renderer){
  const out={ms:0,ok:false};
  try{
    const gl=renderer.getContext(), W=960, H=540, rt=new THREE.WebGLRenderTarget(W,H,{depthBuffer:true});
    const sc=new THREE.Scene(), cam=new THREE.PerspectiveCamera(50,W/H,0.5,200); cam.position.set(0,6,14); cam.lookAt(0,0,0);
    sc.add(new THREE.HemisphereLight(0xffffff,0x443322,1.2)); const dl=new THREE.DirectionalLight(0xffffff,2); dl.position.set(3,8,5); sc.add(dl);
    const geo=new THREE.IcosahedronGeometry(0.5,3), mat=new THREE.MeshPhongMaterial({color:0xc8a070,shininess:60}), N=192, im=new THREE.InstancedMesh(geo,mat,N), m4=new THREE.Matrix4();
    for(let i=0;i<N;i++){ m4.makeTranslation((i%16-7.5)*0.9,Math.floor(i/16)*0.35-1,(Math.floor(i/16)-6)*1.0); im.setMatrixAt(i,m4); } sc.add(im);
    const fm=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{u:{value:0}},vertexShader:"void main(){ gl_Position=vec4(position.xy,0.0,1.0); }",
      fragmentShader:"uniform float u; void main(){ vec2 p=gl_FragCoord.xy*0.01; float a=0.0; for(int i=0;i<32;i++){ a+=sin(p.x*float(i+1)+u)*cos(p.y*float(i+2)-u)+dot(p,p)*0.001; p=p.yx*1.01+a*0.01; } gl_FragColor=vec4(vec3(0.5+0.5*sin(a)),0.18); }"});
    const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),fm); quad.frustumCulled=false; for(let i=0;i<6;i++){ const q=quad.clone(); q.renderOrder=10+i; sc.add(q); }
    const prevRT=renderer.getRenderTarget(), prevAuto=renderer.info.autoReset, ts=[];
    renderer.setRenderTarget(rt);
    for(let i=0;i<11;i++){ const t0=nowMs(); renderer.render(sc,cam); gl.finish(); const d=nowMs()-t0; if(i>=3) ts.push(d); if(i>=4&&d>80) break; }   /* (a hopeless GPU: stop early) */
    renderer.setRenderTarget(prevRT); renderer.info.autoReset=prevAuto; renderer.info.reset();
    rt.dispose(); geo.dispose(); mat.dispose(); fm.dispose(); quad.geometry.dispose();
    ts.sort((a,b)=>a-b); out.ms=+ts[ts.length>>1].toFixed(2); out.best=+ts[0].toFixed(2); out.ok=true;
  }catch(e){ out.error=String(e&&e.message||e); }
  return out;
}

/* ---------------------------------------------------------------- the quality object */
const STORE="mxwar.quality.v2";   /* v2 (2026-12-26, photos of the CEO's Fire Stick: 640 x 360, no smooth edges, 256 px textures: it had been put on FIRE TV LITE once, weeks ago, and the store kept it there although the game is far lighter now): every TV starts at FIRE TV again */
function readStore(){ try{ return JSON.parse(GL.localStorage.getItem(STORE)||"null"); }catch(e){ return null; } }
function writeStore(o){ try{ GL.localStorage.setItem(STORE,JSON.stringify(o)); }catch(e){} }
function urlParam(k){ try{ return new GL.URLSearchParams(GL.location.search).get(k); }catch(e){ return null; } }

export function createQuality(env){
  env=env||{};
  const LO0=!!env.lo;
  const ua=(GL.navigator&&navigator.userAgent)||"";
  const dev={mobile:/Android|iPhone|iPad|iPod|Mobile/i.test(ua),dpr:GL.devicePixelRatio||1,cores:(GL.navigator&&navigator.hardwareConcurrency)||0,mem:(GL.navigator&&navigator.deviceMemory)||0};
  Object.defineProperty(dev,"tv",{get:isTV,enumerable:true});   /* live: the app may set data-tv after the view is made */
  /* 1. what GPU: a throwaway context, so the renderer can be made with the right attributes (MSAA cannot be changed later) */
  let gpu0={cls:1,family:"unknown",string:"",software:false}, hdrOK=true, gl2ok=false;
  try{ const c=document.createElement("canvas"), g=c.getContext("webgl2")||c.getContext("webgl"); if(g){ gl2ok=!!(GL.WebGL2RenderingContext&&g instanceof GL.WebGL2RenderingContext); gpu0=classifyGpu(gpuString(g)); hdrOK=!!(GL.WebGL2RenderingContext&&g instanceof GL.WebGL2RenderingContext&&(g.getExtension("EXT_color_buffer_float")||g.getExtension("EXT_color_buffer_half_float"))); const lc=g.getExtension("WEBGL_lose_context"); if(lc) lc.loseContext(); } }catch(e){}
  /* 2. which tier: an explicit request > a stored choice for this GPU > the GPU class (then the probe) */
  let source="gpu", want=null;
  const req=urlParam("quality")||urlParam("tier")||(GL.DEMO?urlParam("q"):null)||document.documentElement.getAttribute("data-quality");
  if(req&&req!=="auto"&&resolveTier(req)){ want=resolveTier(req); source="url"; }
  const stored=readStore();
  /* fix2: the Party TV asks for FIRE TV as ITS automatic choice (data-quality-src="auto"), not as a person's pick: the ladder may then demote it to LITE, and a
     LITE that this GPU needed before is taken again at once */
  const autoReq=source==="url"&&!urlParam("quality")&&!urlParam("tier")&&document.documentElement.getAttribute("data-quality-src")==="auto";
  if(autoReq){ source="tv-class"; if(want==="firetv"&&stored&&stored.gpu===gpu0.string&&stored.tier==="lite"){ want="lite"; source="stored"; } }
  if(!want&&stored&&stored.gpu===gpu0.string&&stored.tier&&TIERS[stored.tier]&&stored.src!=="url"){ want=stored.tier; source="stored"; }
  const prior=gpu0.cls<=0?"firetv":gpu0.cls===1?"balanced":gpu0.cls===2?"high":"ultra";
  /* a TV stick (a TV with at most 4 cores and 2 GB, or memory unknown) is the FIRE TV tier whatever its GPU string says (a Mali-G52 MC2 reads as a mid phone GPU): decided BEFORE the
     renderer is made (its MSAA follows the tier) and never probed (milestone 2: the rule used to run after the probe, so a stick paid for the probe and got the BALANCED renderer's attributes) */
  const tvStick=!!dev.tv&&(dev.cores||4)<=4&&(!dev.mem||dev.mem<=2);
  if(!want&&tvStick) source="tv-class";
  let tierId=want||(tvStick?"firetv":prior);
  /* MSAA (fixed when the renderer is made): only where the frame is drawn straight to the screen. Under the post chain (BALANCED and up) the chain's own FXAA does the edges and a multisampled
     canvas would only add a 4x buffer and a resolve to a full-screen pass (milestone 2, measured in BG_audit/sprint/mxvis2/perf/). A GPU without half-float targets runs no chain: MSAA then. */
  const msaaQ=urlParam("msaa");
  const upQ=urlParam("up"), upWanted=gl2ok&&upQ!=="0"&&(upQ==="1"||!TIERS[tierId].post.on||tierId==="firetv"||tierId==="lite");   /* (N3: a tier without the post chain draws into a target of the ladder's size and the sharp pass puts it on the full-size canvas: its anti-aliasing is the target's own 4x multisampling, the canvas needs none) */
  const upStored=(upWanted&&upQ!=="1")?readUpStore(gpu0.string):null, upOn0=upWanted&&(upQ==="1"||!!(upStored&&upStored.level!=="off"));   /* (the answer of the self-test on this GPU: the canvas needs no multisampling of its own when the pass is on; until a device has answered, the canvas is the plain way's) */
  const msaaWanted=upOn0?false:msaaQ==="0"?false:msaaQ==="1"?true:(!LO0&&(TIERS[tierId].msaa||!hdrOK));
  const renderer=new THREE.WebGLRenderer({antialias:msaaWanted,powerPreference:"high-performance",alpha:false,stencil:false,preserveDrawingBuffer:false});
  const maxAniso=renderer.capabilities.getMaxAnisotropy()||1;
  const Q={renderer:renderer,dev:dev,gpu:gpu0,fixed:false,stats:{prDrops:0,prRaises:0,shadowDrop:false,sheds:0,upMoves:0,reverts:0,probeMs:0},events:[]};
  Q.weakGPU=gpu0.cls<=0;
  const UP=upWanted?createUpscaler(renderer,{gpu:gpu0.string,fake:parseFloat(urlParam("upfake"))||0,fakeLight:parseFloat(urlParam("upfakel"))||0}):null; Q.up=UP; renderer.__mxUp=UP;
  if(UP&&UP.ok){
    const sq=parseFloat(urlParam("sharp")); if(sq>=0&&sq<=1) UP.sharp=sq; const mq=urlParam("upmode"); if(mq!=null&&mq!=="") UP.modeForce=+mq|0;
    { const ul=String(urlParam("uplim")||"").split(",").map(parseFloat); if(ul.length===3&&ul.every(x=>x>0)) UP.lim={extra:ul[0],frame:ul[1],budget:ul[2]}; }
    if(upQ==="1"){ UP.forced=true; UP.setLevel("full","forced by ?up=1"); }
    else if(upStored){ UP.fromStore=true; UP.setLevel(upStored.level,"remembered for this GPU: "+upStored.why); UP.upMs=upStored.extra||0; }
    else UP.why="not tested yet";
  }
  /* 3. the probe: only when nobody decided and the GPU is not known to be weak (the probe may move the prior one tier either way) */
  Q.probe=null;
  if(!want&&!tvStick&&gpu0.cls>=1&&env.probe!==false&&!gpu0.software){
    Q.probe=probeGpu(renderer); Q.stats.probeMs=Q.probe.ms;
    if(Q.probe.ok){ const ms=Q.probe.ms, r=ORDER.indexOf(tierId); let nr=r; if(ms>30) nr=Math.max(0,r-2); else if(ms>12) nr=Math.max(0,r-1); else if(ms<3&&gpu0.cls>=2&&!dev.mobile) nr=Math.min(3,r+1); tierId=ORDER[nr]; if(nr!==r) source="probe"; else source="gpu+probe"; }
  } else if(!want&&!tvStick&&gpu0.cls<=0) source="gpu";
  let tier=TIERS[tierId];
  /* number 33: a software rasteriser (a test bench: no phone and no TV draws HIGH in software) asked for a tier with the phone's pieces by the address keeps the picture that tier promises:
     its ladder stays at the top (?ladder=on: it moves as on a phone) */
  const benchHold=!!gpu0.software&&!!want&&source==="url"&&urlParam("ladder")!=="on";
  const autoTier=want?(tvStick?"firetv":prior):tierId, autoSource=want?(tvStick?"tv-class":"gpu"):source;   /* what the system alone would choose here ("auto") */
  Q.source=source; Q.autoTier=autoTier;
  /* anisotropy follows the tier (r3d-util caps it at 8) */
  const applyAniso=()=>setAniso(Math.min(maxAniso,(LO0?TIERS.firetv:tier).tex.aniso));
  applyAniso();

  /* ---- the ladder: rungs of this tier, the current render scale, the live flags ---- */
  let LOcur=LO0, pr=1, prCap=1, RG=null, ladder=null, rung=null, lastW=0, lastH=0, fixedPR=false;
  let pendPR=0, pendT=0, pendMax=0, pendWhy="", floorSi=STEPS.length-1;   /* a resolution step waiting for a camera cut (applyRung) */
  let phoneOn=false, phoneFps=30, phoneW=0;
  const live={pieces:{soft:false,casters:false,crumbs:0,blades:0,mb:false,ao:false,shafts:false,puddles:false,relief:false,shsize:1024},tier:tierId,shadows:false,shadowSize:1024,particleScale:1,crowdAnim:true,scale:1,pr:1,post:{on:false,bloom:false,bloomScale:1,aa:"none",dof:false,shafts:false}};
  Q.live=live; renderer.__mxLive=live;   /* (the phone's film reads its own piece, "struct", from here) */
  const listeners=[];
  Q.onChange=fn=>{ listeners.push(fn); return ()=>{ const i=listeners.indexOf(fn); if(i>=0) listeners.splice(i,1); }; };
  const emit=(what,info)=>{ Q.events.push({t:+(nowMs()/1000).toFixed(1),what:what,info:info}); if(Q.events.length>60) Q.events.shift(); for(let i=0;i<listeners.length;i++){ try{ listeners[i](what,info,live); }catch(e){} } };
  const eff=()=>LOcur&&tierId!=="lite"?TIERS.firetv:tier;   /* (fix2: LITE is lighter than the Reduce-effects flags: it stays) */           /* Reduce effects / reduced motion = the FIRE TV flags whatever the tier */
  const targetFps=()=>{ const e=eff(); return (dev.tv&&e.fpsTV)?e.fpsTV:e.fps; };
  function setRung(){
    const e=eff(); RG=buildRungs(e,LOcur,phoneOn&&!LOcur?(phoneW>0?phoneW:-1):0,floorSi);
    ladder=createLadder({T:phoneOn&&phoneW>0?1000/(phoneFps||30):1000/targetFps(),rungs:RG.rungs,k0:RG.k0,cost:k=>rungCost(RG.rungs[k],e),upMargin:phoneOn&&(phoneW>0||e.pieces)?0.7:0,dwell:phoneOn&&(phoneW>0||e.pieces)?10:(isTV()&&e.res.floorW?4:0),banK:(!phoneOn&&isTV()&&e.res.floorW)?2:0});   /* (N3: a TV that stepped down climbs back sooner: a step is tried again after 4 s, not 7, and a rung that failed rests 2 dwells, not 3) */   /* (a phone that draws for the TV keeps 30 % of the frame free: it must not grow hot in 20 minutes) */
    rung=RG.rungs[ladder.k]; recompute(); if(UP) UP.setOn(!e.post.on);
  }
  /* what the pieces are at a rung (live.pieces; the warm-up asks for every rung's too) */
  function piecesOf(r,e){ const P=e.pieces; return {soft:!!(r.soft&&P),casters:!!(r.casters&&P),crumbs:P?(r.crumbs||0):0,blades:P?Math.min(P.blades||0,r.crumbs||0):0,mb:!!(r.mb&&P),ao:!!(r.ao&&P),shafts:!!(r.shafts&&P),puddles:!!(P&&P.puddles&&r.crumbs>=0.5),relief:!!(r.relief&&P),shsize:r.shsize||e.shadow.size}; }
  function recompute(){
    const e=eff(), r=rung||RG.rungs[RG.k0];
    live.tier=e.id; live.shadows=!!(e.shadow.real&&r.shadows); live.shadowSize=e.shadow.size; live.particleScale=r.fx; live.crowdAnim=!!(e.crowd.anim&&r.crowdAnim);
    live.scale=STEPS[r.si]; live.pieces=piecesOf(r,e);
    if(r.shsize&&e.pieces) live.shadowSize=r.shsize;
    live.pieces.struct=!!(r.struct&&e.pieces);
    Object.assign(live.post,{on:!!(e.post.on&&r.post),bloom:!!(e.post.bloom&&r.bloom>0),bloomScale:r.bloom||e.post.bloomScale,aa:r.post?e.post.aa:"none",dof:!!(e.post.dof&&r.dof),shafts:!!(e.post.shafts&&r.post)});
  }
  setRung();
  if(gpu0.cls===0&&source!=="url"&&!LO0&&RG.k0>0){ ladder.k=ladder.k+1; rung=RG.rungs[ladder.k]; recompute(); }   /* a GPU known to be weak starts one step lower (853x480 of 1280): climbing is invisible, dropping is a stutter */
  if(stored&&stored.gpu===gpu0.string&&stored.tier===tierId&&stored.rung!=null&&!LO0&&source!=="url"){ try{ ladder.k=Math.max(0,Math.min(RG.rungs.length-1,stored.rung|0)); rung=RG.rungs[ladder.k]; recompute(); }catch(e){} }

  Object.defineProperty(Q,"pr",{get:()=>pr}); Object.defineProperty(Q,"prCap",{get:()=>prCap});
  Object.defineProperty(Q,"tier",{get:()=>tier}); Object.defineProperty(Q,"tierName",{get:()=>tierId});
  Object.defineProperty(Q,"effTier",{get:()=>eff()});
  Object.defineProperty(Q,"rung",{get:()=>ladder.k}); Object.defineProperty(Q,"ladder",{get:()=>ladder}); Object.defineProperty(Q,"targetFps",{get:()=>targetFps()});
  /* the names of the tiers; indexOf also knows the old names and "auto" (the capture harness checks DEMO.quality(name) against this list) */
  Q.names=function(){ const a=tierNames(); Object.defineProperty(a,"indexOf",{value:function(x){ const id=resolveTier(x)||(String(x).toLowerCase()==="auto"?this[0]:x); return Array.prototype.indexOf.call(this,id); }}); return a; };
  /* number 33: THE PHONE DRAWS FOR THE TV (or plays alone on a phone / laptop): Q.phoneDraw(true, {fps:30, w:1920}) puts the ladder on the phone's cuts (r3d-quality.js PCUTS) at the frame rate to hold and a picture of w wide at the most */
  Q.phoneDraw=function(on,o){ o=o||{}; on=!!on; const ch=on!==phoneOn||(o.fps&&o.fps!==phoneFps)||(o.w!=null&&o.w!==phoneW); phoneOn=on; if(o.fps) phoneFps=o.fps; if(o.w!=null) phoneW=o.w; if(ch){ setRung(); if(o.k>=0&&on) ladder.k=Math.min(ladder.n-1,o.k|0); if(lastW){ Q.resize(lastW,lastH,env.W(),env.H(),LOcur); applyRung("phone",false); } } return phoneOn; };
  /* a move the link asked for (the encoder, the line or the TV's decoder is the limit): d rungs cheaper (+) or dearer (-), at the next camera cut where it can wait */
  Q.nudge=function(d,why){ const k=Math.max(0,Math.min(ladder.n-1,ladder.k+(d|0))); if(k===ladder.k) return false; ladder.k=k; applyRung(why||"nudge",true); if(ladder.restart) ladder.restart(); return true; };
  Object.defineProperty(Q,"phone",{get:()=>phoneOn});
  Q.resolve=resolveTier; Q.TIERS=TIERS;
  Q.label=name=>{ const id=resolveTier(name); return id?TIERS[id].label:null; };

  /* ---- options for the builders ---- */
  Q.options=function(LO){
    const e=LO&&tierId!=="lite"?TIERS.firetv:tier;
    return {lo:!!(LO||e.lo),tier:e.id,rank:e.rank,label:e.label,shadow:e.shadow,post:e.post,fog:e.fog,fx:e.fx,crowd:e.crowd,scenery:e.scenery,riders:e.riders,tex:e.tex,res:e.res,budget:e.budget,
      particles:e.fx.particles,texMax:e.tex.max,aniso:e.tex.aniso,crowdDetail:LO?Math.min(0.35,e.crowd.detail):e.crowd.detail,crowdAnim:e.crowd.anim,trees:e.scenery.trees,terrainDetail:e.scenery.terrain,riderLod:e.riders,riderHi:e.riderHi,riderHiMax:e.riderHiMax,riderBigPx:e.riderBigPx,bikeLod:e.bikeLod,bikeHi:e.bikeHi,dirtTier:e.dirtTier,replay:e.replay!==false,
      /* the stadium's milestone 2 flags (r3d-stadium-bowl.js reads them): Reduce effects / reduced motion ask for a still, simpler world: no phone flashes, nobody gets up */
      twinkle:LO?false:e.stadium.twinkle,roofBanks:e.stadium.roofBanks,heroSigns:e.stadium.heroSigns,shaftI:e.stadium.shaftI,
      live:live,key:e.id+(LO?"+lo":"")};
  };
  /* what makes a world new for the cache: the tier's build flags (a tier switch rebuilds the world on the next race) */
  Q.buildKey=function(LO){ return Q.options(LO).key; };
  Q.shadowsWanted=function(LO){ return !LO&&live.shadows; };

  /* ---- the pixel ratio: a cap per device and tier, then the ladder's scale on top ---- */
  function applyPR(p){
    pr=p; live.pr=p; try{ renderer.setPixelRatio(p); renderer.setSize(env.W(),env.H(),false); if(env.resized) env.resized(env.W(),env.H(),p); }catch(e){}
  }
  let lastTV=isTV();
  Q.resize=function(w,h,W,H,LO){
    if(!!LO!==LOcur){ LOcur=!!LO; applyAniso(); setRung(); }
    else if(isTV()!==lastTV){ lastTV=isTV(); setRung(); }   /* a TV flag that came late: the frame-rate target changes (30 on a TV) */
    const dpr=GL.devicePixelRatio||1, e=eff();
    if(!Q.fixed){
      let cap=Math.min(dpr,(dev.tv&&e.res.maxPRtv)||e.res.maxPR); if(e.res.capW) cap=Math.min(cap,e.res.capW/w); if(dev.tv&&e.res.tvW) cap=Math.min(cap,e.res.tvW/w);
      if(phoneOn&&phoneW>0) cap=phoneW/w;   /* (a phone that draws for the TV: the size of the picture is a fixed width, whatever this phone's pixel ratio is) */
      /* (maxPRtv, milestone 2: a TV WebView may report 960 x 540 CSS pixels at a device pixel ratio of 2; with the old cap of 1.0 the FIRE TV tier started at 720x405 there instead of 960x540) */
      prCap=Math.max(0.5,cap);
      { const fw=isTV()?(e.res.floorW||0):Math.min(w,e.res.floorW||960); let fs=STEPS.length-1; if(fw){ fs=0; STEPS.forEach((v,i)=>{ if(prCap*v*w>=fw-0.5) fs=i; }); } if(fs!==floorSi){ floorSi=fs; setRung(); } }   /* (N3: the floor of a TV picture: the last step that is still 960 px wide; the tester: a phone's picture is never drawn smaller than it stands on the screen: at 0.75 it was the blurriest picture of the game) */
      pr=Math.max(0.5,prCap*STEPS[rung.si]); live.pr=pr; pendPR=0;   /* (a resolution step that waited for a cut is part of this new size) */
      /* the ladder's steps are relative to the cap; a cap that is itself small leaves the steps alone, it never goes below half of it */
    }
    lastW=w; lastH=h;
    return pr;
  };
  Q.fix=function(p,W,H){ prCap=p; pr=p; live.pr=p; renderer.setPixelRatio(p); renderer.setSize(W,H,false); Q.fixed=true; };

  /* ---- applying a rung ---- */
  let shadowSizeApplied=0;
  Q.bindLook=function(LOOK){ Q._look=LOOK; applyShadowMap(); };
  function applyShadowMap(){
    const L=Q._look; if(!L||!L.sun||L.setTier) return;   /* (a look with its own tier table, r3d-look.js of the lead, sets its own shadow map size) */
    const want=live.shadowSize||1024, sh=L.sun.shadow;
    if(shadowSizeApplied===want||want<=0) return; shadowSizeApplied=want;
    if(sh.mapSize.x!==want){ sh.mapSize.set(want,want); if(sh.map){ sh.map.dispose(); sh.map=null; } }
  }
  /* A RESOLUTION STEP WAITS FOR A CAMERA CUT (milestone 2). A new drawing-buffer size re-allocates the canvas and the post chain's targets (tens of ms on this laptop, more on a TV): mid-shot
     that is a visible hitch, at a cut nobody sees it. So a ladder move applies its effect flags at once and keeps the new size pending until the director cuts (the camera jumps), at
     most 2 s for a step down and 6 s for a step up; it is then applied at the START of the next frame (before it is drawn: no second draw, no blank frame). The ladder waits meanwhile. */
  function applyRung(why,deferOK){
    rung=RG.rungs[ladder.k]; recompute();
    if(live.shadows!==env.shadowsOn()){ env.setShadows(live.shadows&&!LOcur); }
    Q.stats.shadowDrop=!live.shadows&&eff().shadow.real;
    const np=Math.max(0.5,prCap*STEPS[rung.si]);
    if(!Q.fixed&&Math.abs(np-pr)>1e-3){
      if(deferOK&&env.redraw){ pendPR=np; pendT=0; pendMax=np<pr?2:6; pendWhy=why; ladder.hold(pendMax+0.5); Q.stats.deferred=(Q.stats.deferred||0)+1; }
      else { pendPR=0; if(np<pr) Q.stats.prDrops++; else Q.stats.prRaises++; applyPR(np); if(env.redraw) env.redraw(); }   /* a new size clears the canvas: draw this frame again at once, so no blank frame is ever shown */
    } else pendPR=0;
    emit("rung",{k:ladder.k,why:why,scale:live.scale,shadows:live.shadows,fx:live.particleScale,post:live.post.on,pr:+(pendPR||pr).toFixed(2),pending:!!pendPR});
  }
  /* at the start of a frame that will be drawn: the pending size, when its moment has come (cut seen in the last frame, or waited long enough) */
  let cutSeen=false;
  function applyPending(){
    if(!pendPR||Q.fixed) return;
    if(!(cutSeen||pendT>=pendMax)) return;
    const np=pendPR; pendPR=0; if(np<pr) Q.stats.prDrops++; else Q.stats.prRaises++;
    if(cutSeen) Q.stats.atCut=(Q.stats.atCut||0)+1;
    applyPR(np); ladder.restart(); emit("size",{pr:+np.toFixed(2),atCut:cutSeen,waited:+pendT.toFixed(2),why:pendWhy});
  }
  /* the camera cut detector (the view's camera: a jump of more than 2.5 m, a turn of more than 25 degrees or a new lens in one frame) */
  const camP=new THREE.Vector3(), camD=new THREE.Vector3(), tmpD=new THREE.Vector3(); let camFov=0, camOK=false;
  function watchCut(){
    cutSeen=false; const c=view&&view.cam; if(!c) return;
    c.getWorldDirection(tmpD);
    if(camOK){ const jump=c.position.distanceTo(camP), turn=tmpD.dot(camD); if(jump>2.5||turn<0.906||Math.abs((c.fov||0)-camFov)>4) cutSeen=true; }
    camP.copy(c.position); camD.copy(tmpD); camFov=c.fov||0; camOK=true;
  }

  /* tests and tools: Q.stepTo(k) moves the ladder to rung k at once (what a ladder move does, without the controller's timing: the step-cost probe walks every rung with it),
     Q.rungTable() lists the rungs of this tier */
  Q.stepTo=function(k,why){ const t0=nowMs(); ladder.k=Math.max(0,Math.min(ladder.n-1,k|0)); applyRung(why||"test",false); return {k:ladder.k,ms:+(nowMs()-t0).toFixed(1)}; };
  Q.rungTable=function(){ return RG.rungs.map((r,i)=>Object.assign({k:i},r,{scale:STEPS[r.si]})); };
  /* the live flags rung k would give (nothing is applied) and every state the ladder of this tier can reach: what the warm-up (r3d-perf-warm.js) compiles while the gate shows */
  Q.liveOf=function(k){ const e=eff(), r=RG.rungs[Math.max(0,Math.min(RG.rungs.length-1,k|0))];
    return {k:k,pieces:piecesOf(r,e),scale:STEPS[r.si],shadows:!!(e.shadow.real&&r.shadows&&!LOcur),crowdAnim:!!(e.crowd.anim&&r.crowdAnim),fx:r.fx,post:{on:!!(e.post.on&&r.post),bloom:!!(e.post.bloom&&r.bloom>0),bloomScale:r.bloom||e.post.bloomScale,dof:!!(e.post.dof&&r.dof)}}; };
  Q.warmPlan=function(){ const lives=RG.rungs.map((r,k)=>Q.liveOf(k)), u=a=>a.filter((x,i)=>a.indexOf(x)===i); return {lives:lives,shadows:u(lives.map(l=>l.shadows)),crowd:u(lives.map(l=>l.crowdAnim)),post:u(lives.map(l=>l.post.on))}; };
  /* the warm-up: Q.warm(ctx, async) -> the report (async: a Promise of it); Q.warmer.last = the last report (programs, keepers, ms per slice) */
  const WARM=createWarm(renderer); Q.warmer=WARM;
  Q.warm=function(ctx,async){ return async?WARM.runAsync(ctx):WARM.run(ctx); };

  /* ---- the frame: the ladder, the benchmark, the level of detail, the GPU sample ---- */
  /* THE GPU SAMPLE (milestone 2). The frame's own cost used to be sampled with gl.finish() every 30th frame: a finish stalls the CPU until the GPU is done, so on a device where the CPU and
     the GPU overlap (a Fire TV: about 20 ms of each in a 33 ms frame) every sampled frame missed its vsync: a dropped frame every second. Now:
       - a FENCE after every frame's draws (WebGL2 fenceSync), read at the start of the next drawn frame (never waited on): late = the GPU had not finished the last frame when this one
         began, i.e. the GPU is the slow part. With the frame's JavaScript ms that tells the ladder whether a slow frame is OURS (CPU or GPU) or somebody else's.
       - the finish only while the ladder is about to try a rung up (it needs the cost to predict) or watches such a try: a few frames every dwell, never in a steady race. */
  let frameNo=0, lastWork=0, view=null, lod=createLod(), calmSince=0, persistT=0, fence=null, lateFlag=null, sinceSample=0;
  const gl2=!!(renderer.capabilities&&renderer.capabilities.isWebGL2);
  Q.lod=lod; Q.work=()=>lastWork;
  Q.stats.gpuLate=0; Q.stats.finishes=0;
  Q.attach=function(v){ view=v; if(!Q.bench) Q.bench=createBench(Q,v); return Q; };
  function pollFence(){
    if(!fence) return;
    try{ const gl=renderer.getContext(); const st=gl.getSyncParameter(fence,gl.SYNC_STATUS); lateFlag=st!==gl.SIGNALED; if(lateFlag) Q.stats.gpuLate++; gl.deleteSync(fence); }catch(e){ lateFlag=null; }
    fence=null;
  }
  Q.adapt=function(dt,ms){
    frameNo++; sinceSample++; if(UP&&UP.ok&&UP.on&&!UP.failed&&UP.level!=="off") UP.watch(dt,ms);
    if(!GL.DEMO) Q.frameCost(ms);   /* (fix2: the frame spacing of skipFrame; the capture harness keeps its own pace) */
    const benchRunning=Q.bench&&Q.bench.running();
    if(fence) pollFence();   /* (no frame-start poll happened: a loop without the shadowed requestAnimationFrame) */
    const late=lateFlag; lateFlag=null;
    let work=null;
    if(!Q.fixed&&!benchRunning&&dt<0.1&&((ladder.wantSample()&&sinceSample>=12)||sinceSample>=900)){ try{ const gl=renderer.getContext(), t0=nowMs(); gl.finish(); work=(ms||0)+(nowMs()-t0); lastWork=work; sinceSample=0; Q.stats.finishes++; }catch(e){} }
    else if(!Q.fixed&&gl2){ try{ const gl=renderer.getContext(); fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0); }catch(e){ fence=null; } }
    if(view){ try{ if(view.lodList){ const l=view.lodList(); lod.update(view.cam,l,view.count(),view.H(),eff()); for(let i=0;i<l.length&&i<64;i++){ l[i].lod=lod.level[i]; } } }catch(e){} }
    if(Q.bench) Q.bench.frame(dt,ms,work);
    if(Q.fixed||(benchHold&&tier.pieces)) return;
    watchCut(); if(pendPR) pendT+=dt;
    let a=ladder.frame(dt,work,ms,late);
    /* (N3 safety net) the ladder would step DOWN while the sharp pass is on: the pass goes first (it may be the cost), the picture keeps its size, and the ladder measures afresh */
    if(a&&a.to>a.from&&UP&&UP.ok&&UP.on&&UP.level!=="off"&&UP.active()){ UP.request("off","the ladder wanted a step down ("+a.why+")"); ladder.k=a.from; Q.stats.upOff=(Q.stats.upOff||0)+1; emit("up",{off:true,why:a.why}); a=null; }
    if(a){ if(a.why.indexOf("revert")===0) Q.stats.reverts++; else if(a.to>a.from) Q.stats.sheds++; else Q.stats.upMoves++; applyRung(a.why,true); calmSince=0; }   /* sheds = every step down the chain (resolution or an effect), upMoves = every step back up, reverts = a try up that was undone */
    else { calmSince+=dt; if(calmSince>20&&nowMs()-persistT>15000){ persistT=nowMs(); Q.save(); calmSince=0; } }
    /* the ladder is at the bottom and OUR frames still run long: the tier itself is too high for this device (an automatic choice only): drop it now, the world follows with the next race */
    /* (fix2) FIRE TV demotes too: to FIRE TV LITE (an automatic FIRE TV only; a person's pick holds) */
    const canDemote=source!=="url"&&source!=="manual"&&(tier.rank>0||tierId==="firetv");
    if(ladder.k>=ladder.n-1&&canDemote&&ladder.mean>ladder.T*1.25&&ladder.med>ladder.T*1.15&&ladder.own()){ lowT+=dt; if(lowT>10){ lowT=0; if(UP&&UP.ok&&UP.on&&UP.level!=="off"&&UP.active()){ UP.request("off","the ladder is at its floor and frames still run long"); emit("up",{off:true,why:"floor"}); } else Q.demote("the ladder is at its floor and frames still run "+ladder.mean.toFixed(0)+" ms"); } } else lowT=0;
    /* (milestone 2 merge) THE DEVICE IS TOO SLOW FOR 3D: the lowest tier it may use (LITE; or a FIRE TV picked by hand) at the bottom of its ladder and OUR frames still run long for 10 s.
       Q.tooSlow is set once and the "slow" event fires (race3d.js: V.tooSlow(), hooks.slow(info)): a phone or desktop game may run the 2D track from the next race; the
       Party TV only reports it and stays in 3D (fix2). The view never switches itself off mid-race. */
    if(!Q.tooSlow&&ladder.k>=ladder.n-1&&tier.rank===0&&!canDemote&&ladder.mean>ladder.T*1.25&&ladder.med>ladder.T*1.15&&ladder.own()){ slowT+=dt; if(slowT>10){ Q.tooSlow={why:tier.label+" at its floor and frames still run "+ladder.mean.toFixed(0)+" ms (target "+ladder.T.toFixed(0)+" ms)",ms:+ladder.mean.toFixed(1),w:env.W(),h:env.H(),pr:+pr.toFixed(2),tier:tierId,tv:!!dev.tv}; emit("slow",Q.tooSlow); } } else slowT=0;
  };
  let lowT=0, slowT=0;
  Q.tooSlow=null;
  /* THE START OF A FRAME (the view's shadowed requestAnimationFrame calls this first, every callback): true = skip this callback.
     A frame cap for a 30 fps target: on a 60 Hz TV it gives an even 33.3 ms cadence instead of a 16 / 33 / 50 ms mix, and the GPU idles half the time (a Fire TV Stick throttles when it runs hot).
     A frame that will be drawn first reads the last frame's fence and applies a resolution step that waited for a camera cut. */
  let lastDraw=-1e9;
  /* fix2: A FRAME THAT COSTS MORE THAN 40 ms OF JAVASCRIPT leaves the page no time for anything else (the TV's race clock, the beat's lock, the phones' messages):
     measured on the Party TV under a 6x CPU throttle, the clock sat at its limit waiting for the lock and the race ran at 0.6 of real time. Then a frame is only
     started 1.5 x its own cost after the last one (a third of the time stays free). The riders still stand where the race clock says (the picture catches up,
     never slow motion); only the frame rate drops. */
  let jsEma=0;
  Q.spacing=false;   /* (lead, 2026-12-19) OFF until measured on a real Fire TV: spacing frames to 1.5 x their JS cost can drop a borderline TV to about 4 fps, and it gained little in the stand-in test (clock ratio 0.61 -> 0.68 at x6 CPU + software GL) */
  Q.frameCost=ms=>{ if(ms>0&&ms<5000) jsEma=jsEma?jsEma*0.85+ms*0.15:ms; return jsEma; };
  Q.skipFrame=function(t){
    if(!Q.fixed&&Q.spacing&&dev.tv&&jsEma>40){   /* (a TV only: a phone keeps its frames) */ if(t-lastDraw<jsEma*1.5) return true; lastDraw=t; }
    else if(Q.hold30||!(targetFps()>30||Q.fixed)){ if(t-lastDraw<28.3) return true; lastDraw=t; }   /* (hold30: a phone that draws for the TV and cannot keep 60 gives 30 at an even beat: firestick/games/mxwar-remote.js) */
    pollFence(); applyPending();
    return false;
  };
  Q.save=function(){ if(source==="url"||source==="guard") return;   /* (guard: r3d-guard.js stepped down for this visit only) */ const w=Q.owed&&Q.owed.src!=="guard"?Q.owed:null; writeStore({gpu:gpu0.string,tier:w?w.to:tierId,rung:w?0:ladder.k,src:w?w.src:source,t:Date.now()}); };

  /* ---- choosing a tier by hand / by the system ---- */
  /* Q.set(name, src) -> {id, changed, buildChanged}: the run-time flags change at once, the build flags (crowd, textures, particle count ...) with the next race (or at once when the view rebuilds) */
  Q.set=function(name,src){
    let id=resolveTier(name);
    if(String(name).toLowerCase()==="auto"){ id=autoTier; src=autoSource; }   /* "auto" = the system's own choice for this GPU (forgets a manual one) */
    if(!id) throw new Error("no quality '"+name+"' (tiers: "+ORDER.join(", ")+", auto; aliases stick, low, medium)");
    const buildChanged=Q.buildKey(LOcur)!==(TIERS[id].id+(LOcur?"+lo":""));
    const changed=id!==tierId; Q.owed=null;
    if(!phoneOn&&TIERS[id].pieces){ phoneOn=true; phoneW=dev.tv?1280:0; phoneFps=dev.tv?30:targetFps(); }   /* (number 33: a phone or laptop that plays alone gets the phone's cuts when it moves up to HIGH / ULTRA; a TV page draws as the phone does for it) */
    tierId=id; tier=TIERS[id]; source=src||"manual"; Q.source=source; applyAniso(); setRung();
    shadowSizeApplied=0; applyShadowMap();
    if(env.shadowsOn()!==(live.shadows&&!LOcur)) env.setShadows(live.shadows&&!LOcur);
    if(lastW) Q.resize(lastW,lastH,env.W(),env.H(),LOcur);
    if(lastW&&!Q.fixed) applyPR(pr);
    if(source!=="url"&&source!=="guard") Q.save();
    emit("tier",{id:id,source:source});
    return {id:id,changed:changed,buildChanged:buildChanged};
  };
  /* (release 144) A STEP DOWN NEVER STANDS IN THE PICTURE. BALANCED -> FIRE TV / LITE (and HIGH -> BALANCED on a laptop) is another light rig and another post chain: every material needs another program,
     and changed over at once, in the middle of a race or a show, that was ONE frame of 94 seconds on the test laptop (2 to 20 on slow phones). Such a step is OWED now (Q.owed): the view makes the new
     programs beside the running picture and changes over when they are ready, or the next race, whose world is built anew under its card, pays it (race3d.js: softStep, setRace, prepareWorld).
     A step that keeps the look (FIRE TV -> LITE on a stick: Q.keepsLook) is made at once, as before. The store names the lower tier from the start: a page opened again begins there. */
  Q.owed=null; Q.keepsLook=null;
  Q.stepDown=function(id,src,why){
    if(Q.owed||!TIERS[id]||id===tierId) return null;
    if(Q.keepsLook&&!Q.keepsLook(id)){ Q.owed={to:id,src:src,why:why||""}; if(src!=="guard") Q.save(); emit("owed",Q.owed); return Q.owed; }
    emit("demote",{from:tierId,to:id,why:why}); const o=Q.set(id,src); Q.pendingBuild=true; return o;
  };
  Q.payOwed=function(){ const w=Q.owed; if(!w) return null; Q.owed=null; emit("demote",{from:tierId,to:w.to,why:w.why}); const o=Q.set(w.to,w.src); Q.pendingBuild=true; return o; };
  Q.demote=function(why){ const r=ORDER.indexOf(tierId); if(r<0) return null; return Q.stepDown(r===0?"lite":ORDER[r-1],"auto-demote",why); };
  Q.summary=function(){ const e=eff(); return {tier:tierId,label:TIERS[tierId].label,effective:e.id,source:source,gpu:gpu0.string,gpuClass:gpu0.cls,family:gpu0.family,probeMs:Q.probe?Q.probe.ms:null,
    target:targetFps(),rung:ladder.k,rungs:ladder.n,scale:live.scale,pr:+pr.toFixed(2),prCap:+prCap.toFixed(2),shadows:live.shadows,tv:dev.tv,mobile:dev.mobile,dpr:dev.dpr,lo:LOcur,msaa:!!msaaWanted,
    up:UP&&UP.ok?UP.status().up:"off",upMs:UP&&UP.ok?UP.upMs:0,upWhy:UP?(UP.why||UP.failed||""):"no WebGL2 or ?up=0",upLevel:UP&&UP.ok?UP.level:"off",ladderMean:+(ladder.mean||0).toFixed(1),ladderMed:+(ladder.med||0).toFixed(1),external:ladder.external,why:ladder.why,gpuLate:Q.stats.gpuLate,finishes:Q.stats.finishes,deferred:Q.stats.deferred||0,atCut:Q.stats.atCut||0,frames:frameNo}; };

  /* ---- memory ---- */
  Q.memory=function(scene){ const t=texBudget(scene,eff()), i=renderer.info.memory, h=GL.performance&&performance.memory; return {textures:t.count,texMB:t.MB,texBudgetMB:t.budgetMB,texOver:t.over,biggest:t.biggest,geometries:i.geometries,glTextures:i.textures,heapMB:h?+(h.usedJSHeapSize/1048576).toFixed(1):null}; };
  Q.fitTextures=function(root){ return fitTextures(root,eff().tex.max); };
  Q.budgetCheck=function(calls,tris){ const b=eff().budget; return {calls:calls,callsBudget:b.calls,tris:tris,trisBudget:b.tris,ok:calls<=b.calls&&tris<=b.tris}; };
  return Q;
}
