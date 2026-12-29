/* MOTOCROSS WAR 3D — THE CAMERAS (owner: cams): a TV broadcast of a supercross night. THE HERO CHASE (milestone 2, the default chase: the cover's
   framing, low behind and to the left of the rider, 2.6 m back, 1.1 m up, 72 degrees, the rider big in the right third, the pack ahead in the left
   two thirds and the lit bowl above; mounts chosen by what fills the lens), the wide chase (3.5 m / 1.5 m / 70 degrees, the old default), THE
   BROADCAST (milestone 2: a TV platform in the lower stands, a long lens panning and zooming with the pack: the camera button and the director's
   once-a-lap establishing shot), trackside long lenses that pan with the pack, the corner camera low inside a berm, the jump camera low at the landing, the high stadium-wide
   from the grandstand, the onboard (82 degrees, stabilised), the replay (slow motion from recorded frames, render time only), the gate,
   the holeshot, the crash with the marshal's yellow flag, the line. THE DIRECTOR cuts every 4-8 s between them (reserved shots: the gate
   drop, the holeshot, a featured pass, a crash and the yellow flag, the leader at the line, the white and checkered flags), follows the ACTION
   and not the person (fix 7, 2026-12-20: the ACTION LAYER, actScan: every pair of neighbours scored by closeness, how long they have run together, place, a pass or a
   closing rider, side by side in a turn, air; the best stories become TV shots of the type "act": a trackside long lens beside or ahead of the
   pair, at a corner or a jump, the camera bike behind, the high shot for a pack; the person's rider gets no bonus but a tie-break when he is in it) and never films an empty track. Every camera is a damped rig (critically damped springs: no jitter, no
   snapping), keeps clear of the dirt, the berms and the walls, and rolls a little with the bike, shakes a little on a landing.
   createCams(VIEW) -> CAMS. VIEW = the view's LIVE state (getters; race3d.js owns it, read-only here, never assign): cam (the THREE camera),
   C, world, rs (the riders' records), st (the per-rider state), R, FX (the riders' and particles' meshes: the replay), gate, marshal, T (the
   race clock), lapNo, lenLaps, mode ("gate" | "race" | "idle"), holdInfo, yellow, lapPlan, meSeats, W, H, flag, finished, tv, leaderIdx().
   CAMS.director(dt), CAMS.camera(dt) (every frame, in that order); CAMS.shot, setShot(s), pickShot(force), force(spec) (tests), shotLog, featLog,
   target (the aim point: the shadow box follows it), focus (the subject: where a depth of field would focus), keep (a Vector4: the chase subject's
   hip and a radius, w = 0 when there is none: what the riders' near-lens fade should spare), camS, snap(), buildGrid() (a new
   course), reset() (a new race), modes() / mode(id) / nextMode() (the presets for the remote and the phone button), replayNow(), state();
   spots and tests: sees, safeCam, dirtTop, terrainAt, inFloor, trackCam, featCam, cornerCam, lineCam, crashCam, yellowCam, gateCam, turn1Cam, spotCam, secPt. */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;
import {clamp,sstep,now,clear,clearDist} from "./r3d-util.js";
import {motionMode} from "./r3d-quality.js";
import {createPreGate} from "./r3d-pregate.js";
import {createPyro} from "./r3d-pyro.js";
import {eraPyro} from "./r3d-era-looks.js";   /* (no flames, no darkened house before 2008) */
import {createLot} from "./r3d-lot.js";   /* the party in the lot outside the stadium */   /* the flames and the dark house of the opening show */   /* the gate's own cameras of the wait (the walk, the faces, the place) */
import {commit,PB,NB,BIKE} from "./r3d-riders.js";   /* brief 72: the LITE replay ring re-poses the live riders' meshes from its samples */
import {poseBike,hideBike} from "./r3d-bike.js";
import {createGuard,liftLens,bikeLift,bikeUp,craneY,craneKeep,CRANE_AIM} from "./r3d-camfix.js";   /* (2026-12-28: the low and the high camera: liftLens, bikeLift, bikeUp, craneY, craneKeep, CRANE_AIM) */
import {CALM,createMemory,createAhead,createHand,zoomStep,shotRiders,isWide,isShort} from "./r3d-calm.js";   /* the calm cameraman (the owner, 2026-12-28): the stay, the story ahead, the hand, the zoom */   /* the audit of broken pictures: the framing guard (the rider out from under the page's panels) */
const GLB=typeof window!=="undefined"?window:globalThis;
const MX=GLB.MXWar;
const PI=Math.PI, TAU=PI*2, R2D=180/PI;
const motion=motionMode;
const lerp=(a,b,t)=>a+(b-a)*t;
const wrapA=a=>{ a%=TAU; if(a>PI) a-=TAU; else if(a<-PI) a+=TAU; return a; };
/* a critically damped follower (smooth-damp): x closes on the target with time constant tau, never overshoots, its velocity is continuous */
class Sd{
  constructor(x){ this.x=x||0; this.v=0; }
  snap(x){ this.x=x; this.v=0; return x; }
  step(target,tau,dt){ if(!(dt>0)) return this.x; const om=2/Math.max(0.02,tau), e=om*dt, k=1/(1+e+0.48*e*e+0.235*e*e*e), ch=this.x-target, tmp=(this.v+om*ch)*dt; this.v=(this.v-om*tmp)*k; this.x=target+(ch+tmp)*k; return this.x; }
  stepA(target,tau,dt){ return this.step(this.x+wrapA(target-this.x),tau,dt); }   /* an angle: the short way round (x may leave -PI..PI, only its sin / cos are used) */
}
/* the stadium bowl's profile (distance back from the wall, height): the stadium builds the stands from it (r3d-world.js stadium(), `prof`); a venue may
   publish its own as world.ctx.bowl = {prof}. The high cameras stand just above it. */
const BOWL=[[0,1.6],[2,3.0],[30,18],[31,18.4],[32,22.5],[34,23],[62,42],[64,44]];
/* the presets of the remote / phone button */
const MODES=[{id:"auto",name:"Director"},{id:"chase",name:"Chase"},{id:"broadcast",name:"Broadcast"},{id:"trackside",name:"Trackside"},{id:"stadium",name:"Stadium"},{id:"onboard",name:"Onboard"}];
/* the WIDE chase (11_SKIN_DESIGN_TOKENS.json cinematic_chase: 3.5 m behind, 1.5 m up, 70 degrees vertical): milestone 1's default, kept for a chase with shot.wide */
const CHASE={back:3.5,up:1.5,side:-1.1,fov:70};
/* THE HERO CHASE (milestone 2, the cover's framing; the default chase): 2.6 m behind the rider and 1 m to his left, 1.1 m up, 72 degrees vertical, the rider big in the
   right third (his hip point at NDC x +0.42, y -0.28: helmet to tyres over about half the frame's height), the riders ahead in the left two thirds, the stands and the floodlights
   in the upper frame. (2.6 m, not the cover's 2 m: the riders' and bikes' near-lens fade (r3d-riders.js / r3d-bike.js, D12) dissolves whatever is nearer than 1.7 m to the lens,
   and at 2.1 m it ate the subject's own rear wheel and fender; at 2.6 m his tyre's back edge is 1.5 m from the lens. With the fade off for the chased subject (a REQUEST) b = 2.1.) The rig keeps the subject exactly where the mount wants him (the eye rides his own heading, smoothed: a hairpin swings it round behind him, never ahead),
   and chooses between MOUNTS by cost (a rival filling the lens now or in 0.35 s, the track's edge, a berm under the lens) with hysteresis, gliding between them (critically damped):
   b = metres back, s = metres to his right (- = left), u = metres up, x / y = where his hip point sits on screen (NDC), pref = the mount's cost when nothing is in the way */
/* (scale, 2026-10-19: the CEO, "it looks like everything is going too slow") Measured on the harness race (seat 12, the director, T 8-150 s): the person's rider was filmed from the
   "high" mount 33% of his screen time and from the cover mount 5%, the eye a median 3.8 m over the dirt, with a 72 degree lens: the dirt streams slowly through a frame shot from that
   high and that wide, and the bike is small in it. Now: the cover mount lower and closer (2.45 m back, 0.95 m up), the crane retired to a RAISED chase (3.0 m back, 2.0 m up, the last
   choice: pref 1.2, as the milestone 3 plan's C1), the lens 66 degrees opening with his speed (+0.6 a m/s over 8 m/s, at most +9: 69.6 at 14 m/s, 72 at 18 m/s, 75 from 23 m/s: the scenery rushes past the edges faster the faster he goes), the eye easing back a little as he
   goes faster and as he accelerates (closing in on the brakes): the rig keeps up with him the way a camera bike would, never a rigid mount */
const HERO={fov:67,fovV:0.9,fovMax:10,mounts:[   /* (brief 60, 2026-12-21: 66 / 0.6 / 9 -> 67 / 0.9 / 10: the chase lens opens up with speed, the dirt streams past the lower frame faster) */
  {id:"cover",b:2.45,s:-0.95,u:0.95,x:0.42,y:-0.28,pref:0},
  {id:"mirror",b:2.45,s:0.95,u:0.95,x:-0.42,y:-0.28,pref:0.55},   /* (the cover puts him in the RIGHT third: the mirror only when the cover's side is really in the way; at 0.30 it took half of the chase time) */
  {id:"high",b:3.0,s:-0.8,u:2.0,x:0.30,y:-0.24,pref:1.2},   /* (scale: the 3.4 m crane looked down on the toy angle 33% of his time; a raised chase over a rival's roost, the last choice) */
  {id:"wide",b:3.6,s:-1.2,u:1.6,x:0.32,y:-0.22,pref:0.62}],
  crash:{id:"crash",b:7,s:-2.4,u:2.8,x:0,y:-0.1,pref:0}};
const heroFov=v=>HERO.fov+clamp(((v||0)-8)*HERO.fovV,0,HERO.fovMax);
/* the lens of a frame: a phone held upright gets a wider vertical field (the sides crop, the riders stay big); not the gate, the crash or the broadcast, which frame their scene's width for the frame's shape themselves */
function lensFov(fov,asp,sh){ return asp<1&&sh!=="gate"&&sh!=="crash"&&sh!=="bcast"&&sh!=="act"&&sh!=="show"?clamp(2*Math.atan(Math.tan(fov*PI/360)/Math.max(0.78,Math.pow(asp,0.55)))*R2D,10,84):fov; }

export function createCams(VIEW){
  /* ---------------- the cameras' own state ---------------- */
  let shot=null, shotLog=[], featLog=[], HG=null, mode="auto", CORN=[], share=0.5, lapWide=-1, launched=false, onbCool=0, cornLog=[], wideSide=0, youOut=0, earlyT=-1e9;   /* youOut: seconds the person's rider has been out of the frame; earlyT: the race time of the last early cut back to him */
  /* THE STORY LAYER (the CEO, 2026-12-19: "the camera goes where the announcers talk and where something happens"): story = what the picture is about now (the booth's line
     subject through CAMS.focus, or an event the director saw itself); dLog = every cut with its reason (the decision log the tests read); recent = the last shots (never cut back to
     a shot just shown); crashShown = the crashes the picture has had (a crash that begins at T is shown once); evT = the director's own event scan */
  let story=null, dLog=[], recent=[], crashShown=new Map(), evT=-1e9, ordPrev=null, leadPrev=-1, evDeb={}, evPend={}, lastEvT=-1e9, storyId=0, storyAlt=0, lastBoothT=-1e9, styleLog=[], lastBlimpT=-1e9, dirT=null;
  const GUARD=createGuard();
  const MEM=createMemory(), SOON=createAhead(), HAND=createHand(), ZG={d:0,last:50}; let calmLeadT=0;   /* r3d-calm.js: the last shots (A, B, A), the passes coming, the hand on the lens, the zoom of the shot */
  const camS={pos:new THREE.Vector3(),look:new THREE.Vector3(),fov:50,snap:true,roll:0};
  const tmpO={}, v3=new THREE.Vector3();   /* scratch */
  const cam=VIEW.cam;   /* the THREE.PerspectiveCamera (race3d.js owns it; these functions move it) */
  const cTarget=new THREE.Vector3(), cFocus=new THREE.Vector3(), E=new THREE.Vector3(), T=new THREE.Vector3(), tv3=new THREE.Vector3(), tv4=new THREE.Vector3(), tv2=new THREE.Vector3();
  let camShifted=false;
  const RG={fov:50,roll:0,near:0.5,clr:1.2,follow:false,sx:0,sy:0};   /* what the rig of this frame asks for */
  const FS=new Sd(50), ROLL=new Sd(0);   /* the lens and the roll, smoothed across shots' frames */
  const KEEP=new THREE.Vector4(0,0,0,0);   /* the chase subject's hip and a radius (CAMS.keep; w = 0: none) */

  /* the highest dirt in every 2 m cell (the track, its berms and shoulders, the start path): no camera ever sits inside a jump or under a
     landing (polish: a chase camera behind a rider who had just landed could end up under the jump's face, and the screen showed the
     dirt's underside as a black wedge) */
  function heightGrid(){
    let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9; const S=VIEW.C.S&&VIEW.C.S.n?VIEW.C.S:null;
    const grow=(x,z)=>{ if(x<x0) x0=x; if(x>x1) x1=x; if(z<z0) z0=z; if(z>z1) z1=z; };
    for(let i=0;i<VIEW.C.N;i++) grow(VIEW.C.x[i],VIEW.C.z[i]); if(S) for(let i=0;i<S.n;i++) grow(S.x[i],S.z[i]);
    const cs=2, m=16; x0-=m; z0-=m; x1+=m; z1+=m;
    const nx=Math.ceil((x1-x0)/cs)+1, nz=Math.ceil((z1-z0)/cs)+1, H=new Float32Array(nx*nz).fill(-1e9), DK=!!VIEW.C.deck, B=DK?new Float32Array(nx*nz).fill(1e9):null, U=DK?new Float32Array(nx*nz).fill(-1e9):null, D=[]; let slab=1e9;   /* (a real track's bridge, course.js decks(): B = the underside of the slab over a cell, U = the highest dirt of the lane below it, D = the slab's own rows, one a metre: x, z, the way it runs, half its width, its top) */
    const put=(x,z,y)=>{ const i=Math.floor((x-x0)/cs), j=Math.floor((z-z0)/cs); if(i<0||j<0||i>=nx||j>=nz) return; const k=j*nx+i; if(y>H[k]) H[k]=y; if(DK){ if(slab<1e8){ if(slab<B[k]) B[k]=slab; } else if(y>U[k]) U[k]=y; } };
    const o={};
    const out=VIEW.C.kind!=="stadium";
    for(let i=0;i<VIEW.C.N;i++){ const s=i*VIEW.C.ds, f=MX.Course.frame(VIEW.C,s,o), ax=-Math.sin(f.th), az=Math.cos(f.th), hw=f.hw; slab=DK&&f.y>1.4?f.y-0.3:1e9; if(slab<1e8&&(i%Math.max(1,Math.round(1/VIEW.C.ds)))===0) D.push(f.x,f.z,Math.cos(f.th),Math.sin(f.th),hw,MX.Course.ground(VIEW.C,s,0));
      for(let l=-hw;l<=hw+0.01;l+=1) put(f.x+ax*l,f.z+az*l,MX.Course.ground(VIEW.C,s,l));
      /* the shoulders as the dirt is drawn (r3d-world trackMesh): from the edge down to the ground, wider beside a tall jump outdoors */
      for(const sd of [-1,1]){ const edge=MX.Course.ground(VIEW.C,s,sd*hw), eh=edge-f.y, sw=out&&eh>=0.45?2.6*(1+Math.min(eh,4)*0.55):2.6, ext=0.85*sw;
        for(let e=0;e<=ext+1.01;e+=1){ const y=edge+(f.y-(out?0.55:0.3)-edge)*sstep(0,1,e/ext), l=sd*(hw+e); put(f.x+ax*l,f.z+az*l,y); } } }
    slab=1e9; if(S) for(let i=0;i<S.n;i++){ const ax=-Math.sin(S.th[i]), az=Math.cos(S.th[i]); for(let l=-S.hw[i]-1;l<=S.hw[i]+1.01;l+=1) put(S.x[i]+ax*l,S.z[i]+az*l,(S.y[i]||0)+0.1); }
    return {x0:x0,z0:z0,cs:cs,nx:nx,nz:nz,H:H,B:B,U:U,D:D,t1:DK?Math.max.apply(null,VIEW.C.deck.map(w=>w[2])):0};
  }
  function dirtTop(x,z){
    if(!HG) return -1e9; const i=Math.floor((x-HG.x0)/HG.cs), j=Math.floor((z-HG.z0)/HG.cs), B=HG.B; let y=-1e9, lo=-1e9, dk=false;
    for(let b=j-1;b<=j+1;b++){ if(b<0||b>=HG.nz) continue; for(let a=i-1;a<=i+1;a++){ if(a<0||a>=HG.nx) continue; const k=b*HG.nx+a, v=HG.H[k]; if(v>y) y=v; if(B){ const s=B[k]<1e8, w=s?HG.U[k]:v; if(s) dk=true; if(w>lo) lo=w; } } }
    return dk&&deckTop(x,z,1)<-1e8?lo:y;   /* (beside a bridge, a metre clear of its slab: the ground is the lane and the floor: a lens may stand low there and look under it) */
  }
  /* the dirt's height in the one cell under (x, z) (no neighbours: for sight lines and the close chase) */
  function dirtCell(x,z){ if(!HG) return -1e9; const i=Math.floor((x-HG.x0)/HG.cs), j=Math.floor((z-HG.z0)/HG.cs); if(i<0||j<0||i>=HG.nx||j>=HG.nz) return -1e9; return HG.H[j*HG.nx+i]; }
  /* A BRIDGE (brief 84; 18 of the 160 real Supercross tracks lead one lane over another): ceilAt = the underside of the slab over the 2 m cell of (x, z), 1e9 where there is none; under = the cell's height is the slab's, y there is over the lane below: free (the slab itself: slabHit).
     (With the top of the dirt alone a bridge was a wall down to the floor: a rider seen clearly under it or behind it counted as hidden, and the lens left him for a worse place) */
  function ceilAt(x,z){ if(!HG||!HG.B) return 1e9; const i=Math.floor((x-HG.x0)/HG.cs), j=Math.floor((z-HG.z0)/HG.cs); return i<0||j<0||i>=HG.nx||j>=HG.nz?1e9:HG.B[j*HG.nx+i]; }
  const lowAt=(x,z)=>HG.U[Math.floor((z-HG.z0)/HG.cs)*HG.nx+Math.floor((x-HG.x0)/HG.cs)];   /* (only where ceilAt has a slab) */
  function under(x,z,y){ return ceilAt(x,z)<1e8&&y>lowAt(x,z)+0.04; }
  function deckTop(x,z,m){ const D=HG.D, w=2.2+m; for(let q=0;q<D.length;q+=6){ const dx=x-D[q], dz=z-D[q+1], al=dx*D[q+2]+dz*D[q+3]; if(al>0.75+m||al<-0.75-m) continue; const e=Math.abs(dz*D[q+2]-dx*D[q+3])-D[q+4]; if(e<w) return e<=0?D[q+5]:D[q+5]-0.75*sstep(0,1,e/2.2); } return -1e9; }   /* the top of the slab over (x, z) or within m metres of it, its shoulders too (as r3d-track.js draws them); -1e9: no slab there */
  /* does the line from (ex, ey, ez) along (dx, dy, dz) go through a slab? Only the piece of it at the slab's own height is looked at, metre by metre, right up to the rider (a lens high over him looks through it at the very end) */
  function slabHit(ex,ey,ez,dx,dy,dz){ if(!HG||!HG.B) return false; let a=0, b=1; const h1=HG.t1+0.15, h0=HG.t1-1.0; if(Math.abs(dy)<1e-3){ if(ey<h0||ey>h1) return false; } else { a=(h1-ey)/dy; b=(h0-ey)/dy; if(a>b){ const q=a; a=b; b=q; } a=Math.max(0,a); b=Math.min(1,b); if(a>=b) return false; }
    const n=Math.max(1,Math.ceil(Math.sqrt(dx*dx+dz*dz)*(b-a)/0.7)); for(let k=0;k<=n;k++){ const u=a+(b-a)*k/n, x=ex+dx*u, z=ez+dz*u; if(ceilAt(x,z)<1e8&&ey+dy*u<=deckTop(x,z,0.3)+0.15) return true; } return false; }   /* (a hand's breadth round it: he is a body, not a point) */
  /* a camera that rides along with a rider goes under the bridge with him: below the slab from the moment he is under it (a fifth of a second), until it is out itself */
  function duck(K,S,dt){ if(!HG||!HG.B) return; const be=ceilAt(E.x,E.z), b=Math.min(be,ceilAt((E.x+S.x)/2,(E.z+S.z)/2),ceilAt(S.x,S.z)), on=b<1e8&&S.y<b-0.3; K.dk=clamp((K.dk||0)+(on?5:-5)*Math.max(0,dt),0,1); if(on) K.dkY=b-0.45; if(K.dk>0&&E.y>K.dkY) E.y+=(K.dkY-E.y)*(on&&be<1e8?1:K.dk); }
  /* the ground under (x, z): the dirt cell, the outdoor terrain, a stadium's floor (yS: the height of the rider this camera follows: when he rides under a bridge it is the lane below) */
  function floorFine(x,z,yS){ const hf=VIEW.world&&VIEW.world.ctx.hf; if(yS!==undefined){ const b=ceilAt(x,z); if(b<1e8&&yS<b-0.3) return Math.max(lowAt(x,z),-0.16); } return Math.max(dirtCell(x,z),hf?hf(x,z):-1e9,VIEW.C&&VIEW.C.kind==="stadium"?-0.16:-1e9); }
  /* can a camera at a see b over the dirt (a jump, a landing, a berm in between)? the far end's own cell doesn't count */
  function sees(a,b,margin){
    const d=Math.hypot(b.x-a.x,b.z-a.z), n=Math.max(2,Math.ceil(d/1.2)), m=margin!=null?margin:0.25;
    const hf=VIEW.world&&VIEW.world.ctx.hf;
    if(slabHit(a.x,a.y,a.z,b.x-a.x,b.y-a.y,b.z-a.z)) return false;
    if(a.y<8&&(legInSight(a,b,0.75)||legInFrame(a,b))) return false;   /* a finish-arch leg across the sight line (milestone 2), or standing inside the frame near the lens (the merge) */
    for(let k=1;k<n;k++){ const t=k/n; if(t*d>d-2.2) break; const x=a.x+(b.x-a.x)*t, z=a.z+(b.z-a.z)*t, y=a.y+(b.y-a.y)*t; if(dirtCell(x,z)>y-m&&!under(x,z,y)) return false; if(hf&&hf(x,z)>y-m-0.3) return false; }   /* the dirt, and outdoors the hills */
    return true;
  }
  /* a camera at p stays at least clr above the dirt and the ground under it */
  function safeCam(p,clr){ const y=Math.max(dirtTop(p.x,p.z),VIEW.world&&VIEW.world.ctx.hf?VIEW.world.ctx.hf(p.x,p.z):-1e9,VIEW.C&&VIEW.C.kind==="stadium"?-0.16:-1e9); if(p.y<y+clr) p.y=y+clr; return p; }
  /* the same for a lens that rides along with somebody at the height yS: where his lane goes under a bridge it goes under it with him (it was lifted onto the bridge, and the picture was a metre of dirt for a second and a half: the winner at Anaheim) */
  function safeWith(p,clr,yS){ const d=HG&&HG.B?deckTop(p.x,p.z,1.5):-1e9; if(d<-1e8||yS>d-1) return safeCam(p,clr); const f=floorFine(p.x,p.z,yS), b=ceilAt(p.x,p.z); p.y=Math.max(p.y,f+clr); if(b<1e8) p.y=Math.max(f+0.35,Math.min(p.y,b-0.45)); return p; }

  /* ================ brief 84: NOTHING IN FRONT OF THE RIDERS ================
     (the CEO, 2026-12-24: banners, people's backs, the arch's legs and hills stand in front of the riders) Every fixed lens is looked through BEFORE the cut: where the rider (and the one he fights with) will be over
     the next seconds is known well enough from the course's own speed (wayOf), and the line from the lens to him is tested against what is solid: the dirt and the hills (SG: a grid of the ground's tops, filled as it
     is asked) and the steel (the arch's legs and banner, the gate, the flagger's stand, the marshal). A place that loses him, or shows him smaller than about an eighth of the picture, is not taken: another place
     (goodSpot), another look, or the chase. While a shot is on the same test runs every frame, the other riders included (seenNow): hidden for 0.4 s = a cut to a clear look (director()). Trees, people, fences and tents
     between the lens and the riders' way are taken out of the picture at the cut (r3d-outdoor.js after(), which asks way()). Nothing here is allocated per frame. */
  const szK=()=>clamp(VIEW.W/Math.max(1,VIEW.H)/1.5,0.55,1);   /* (an eighth of the height is the TV's measure: a picture held upright is narrow, there the second rider of a pair counts more than the size of the first) */
  const SGC=4, SG={x0:0,z0:0,nx:0,nz:0,G:null,i:0}, STEEL={P:[],B:[],T:-1e9};
  function sightGrid(){ const C=VIEW.C, S=C.S&&C.S.n?C.S:null, m=66; let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9; const g=(x,z)=>{ if(x<x0) x0=x; if(x>x1) x1=x; if(z<z0) z0=z; if(z>z1) z1=z; };
    for(let i=0;i<C.N;i+=2) g(C.x[i],C.z[i]); if(S) for(let i=0;i<S.n;i+=2) g(S.x[i],S.z[i]);
    SG.x0=x0-m; SG.z0=z0-m; SG.nx=Math.ceil((x1-x0+2*m)/SGC); SG.nz=Math.ceil((z1-z0+2*m)/SGC); SG.G=VIEW.world.ctx.hf?new Float32Array(SG.nx*SG.nz).fill(NaN):null; SG.i=0; STEEL.T=-1e9; }
  function sgAt(i,j){ const k=j*SG.nx+i; let y=SG.G[k]; if(y!==y) y=SG.G[k]=VIEW.world.ctx.hf(SG.x0+i*SGC,SG.z0+j*SGC); return y; }
  function topAt(x,z){ const d=dirtCell(x,z); if(!SG.G) return VIEW.C.kind==="stadium"&&d<-0.16?-0.16:d; const u=(x-SG.x0)/SGC, v=(z-SG.z0)/SGC, i=Math.floor(u), j=Math.floor(v); if(i<0||j<0||i>=SG.nx-1||j>=SG.nz-1) return Math.max(d,VIEW.world.ctx.hf(x,z));
    const a=u-i, b=v-j, h=(sgAt(i,j)*(1-a)+sgAt(i+1,j)*a)*(1-b)+(sgAt(i,j+1)*(1-a)+sgAt(i+1,j+1)*a)*b; return d>h?d:h; }
  /* the ground along the whole course, 32 m to either side, n points a frame (camera()): done in a few seconds at the gate, so that no cut has to wait for it */
  function sightFill(n){ if(!SG.G||SG.i<0) return; const C=VIEW.C, N=Math.ceil(C.L/4)*17; while(n-->0){ if(SG.i>=N){ SG.i=-1; return; } const f=MX.Course.frame(C,Math.floor(SG.i/17)*4,tmpO), l=(SG.i%17-8)*4, i=Math.round((f.x-Math.sin(f.th)*l-SG.x0)/SGC), j=Math.round((f.z+Math.cos(f.th)*l-SG.z0)/SGC); SG.i++; if(i>=0&&j>=0&&i<SG.nx&&j<SG.nz) sgAt(i,j); } }
  /* the steel: posts [x, z, radius, top] (the arch's legs, the gate's ends, the marshal) and what hangs between two of them [x, z, x, z, bottom, top] (the finish and the start banner: riders and lines pass under) */
  function steelOf(P,B){ P.length=0; B.length=0; const lg=archLegs(), fin=VIEW.world.fin, g=VIEW.gate, m=VIEW.marshal;
    if(lg){ const y=fin.grp?fin.grp.position.y:0; for(let q=0;q<2;q++) P.push(lg[q].x,lg[q].z,0.4,y+7.6); B.push(lg[0].x,lg[0].z,lg[1].x,lg[1].z,y+5.6,y+7.7); }
    if(g&&g.grp){ const y=g.y+(g.steel?g.steel.position.y:0); if(y>g.y-7){ const c=Math.cos(g.th), s=Math.sin(g.th), w=g.gw/2+1.1, x=g.x-0.35*c, z=g.z-0.35*s; P.push(x-s*w,z+c*w,0.4,y+7.2,x+s*w,z-c*w,0.4,y+7.2); B.push(x-s*w,z+c*w,x+s*w,z-c*w,y+4.5,y+7.4); } }   /* (brief 91: the START tower as it stands now: it sinks with the drop, and in a stadium it stays down) */
    if(m&&m.grp.visible){ const p=m.grp.position; P.push(p.x,p.z,0.5,p.y+2.5); B.push(p.x-1.4,p.z,p.x+1.4,p.z,p.y+2,p.y+3.6,p.x,p.z-1.4,p.x,p.z+1.4,p.y+2,p.y+3.6); } }   /* (and his yellow flag, waved from side to side over his head: 1.25 m of cloth that covered the fallen rider) */
  function steelNow(){ const t=+VIEW.T||0; if(Math.abs(t-STEEL.T)<0.5) return; STEEL.T=t; steelOf(STEEL.P,STEEL.B); const fa=VIEW.world.fin&&VIEW.world.fin.flagAt; if(fa) STEEL.P.push(fa.x,fa.z,0.95,fa.y+1.9); }
  /* 1 = nothing solid between the lens and a point (the last 1.9 m before it do not count: it is on that dirt) */
  function clearTo(ex,ey,ez,px,py,pz){
    const dx=px-ex, dy=py-ey, dz=pz-ez, L2=dx*dx+dz*dz||1, d=Math.sqrt(L2), n=Math.ceil(d/1.4), P=STEEL.P, B=STEEL.B; if(slabHit(ex,ey,ez,dx,dy,dz)) return 0;
    for(let k=1;k<n;k++){ const u=k/n; if((1-u)*d<1.9) break; if(topAt(ex+dx*u,ez+dz*u)>ey+dy*u-0.04&&!under(ex+dx*u,ez+dz*u,ey+dy*u)) return 0; }
    for(let q=0;q<P.length;q+=4){ const u=((P[q]-ex)*dx+(P[q+1]-ez)*dz)/L2; if(u<0.01||u>0.99) continue; const a=ex+dx*u-P[q], b=ez+dz*u-P[q+1]; if(a*a+b*b<P[q+2]*P[q+2]&&ey+dy*u<P[q+3]) return 0; }
    for(let q=0;q<B.length;q+=6){ const bx=B[q+2]-B[q], bz=B[q+3]-B[q+1], den=dx*bz-dz*bx; if(Math.abs(den)<1e-6) continue; const wx=B[q]-ex, wz=B[q+1]-ez, u=(wx*bz-wz*bx)/den, v=(wx*dz-wz*dx)/den; if(u>0&&u<1&&v>0&&v<1){ const y=ey+dy*u; if(y>B[q+4]&&y<B[q+5]) return 0; } }
    return 1; }
  /* 1 = another rider (his wheels, his body, his helmet) is on that line now */
  function inWay(ex,ey,ez,px,py,pz,me){
    const rs=VIEW.rs, dx=px-ex, dy=py-ey, dz=pz-ez, L2=dx*dx+dz*dz||1, L3=L2+dy*dy, d=Math.sqrt(L3);
    for(let j=0;j<rs.length;j++){ const o=rs[j]; if(j===me||!o.pos||(o.gone&&!o.crash)) continue; const jx=o.pos.x-ex, jz=o.pos.z-ez, u=(jx*dx+jz*dz)/L2; if(u<0.02||u>1.02) continue; const a=jx-dx*u, b=jz-dz*u; if(a*a+b*b>1.7) continue;
      const dn=!!o.crash, c=Math.cos(o.th||0), s=Math.sin(o.th||0), np=dn?1:4; for(let p=0;p<np;p++){ const q=p*3, qx=jx+(dn?0:c*BOD[q]), qy=o.pos.y-ey+(dn?-0.3:BOD[q+1]), qz=jz+(dn?0:s*BOD[q]), t=(qx*dx+qy*dy+qz*dz)/L3; if(t<0||(1-t)*d<0.45) continue; const rx=qx-dx*t, ry=qy-dy*t, rz=qz-dz*t; if(rx*rx+ry*ry+rz*rz<(dn?0.16:BOD[q+2])) return 1; } }
    return 0; }
  /* how much of rider j shows from the lens now, 0 to 1 (his helmet, his hip, the wheels; down on the dirt: the man) */
  function seenNow(ex,ey,ez,j){ const r=VIEW.rs[j], p=r.pos, one=(y)=>clearTo(ex,ey,ez,p.x,y,p.z)&&!inWay(ex,ey,ez,p.x,y,p.z,j)?1:0; steelNow(); return r.crash?0.5*one(p.y-0.15)+0.5*one(p.y+0.25):0.4*one(p.y+0.55)+0.35*one(p.y)+0.25*one(p.y-0.6); }
  /* where rider r will be over the next T seconds: n points of his hip (x, y, z) into W, at the pace the course is ridden (his own now, over a jump on its arc) */
  const WN=9, WA=new Float32Array(WN*3), WB=new Float32Array(WN*3), wO={};
  function wayOf(r,T,W,n){ const C=VIEW.C, D0=Math.max(0,r.D||0); n=n||WN;
    if(W===WA) WT.t=T/(n-1);
    if(r.crash||VIEW.mode!=="race"){ for(let i=0;i<n;i++){ W[i*3]=r.pos.x; W[i*3+1]=r.pos.y; W[i*3+2]=r.pos.z; } return; }
    if(W===WA) WT.t=T/(n-1);
    const t0=MX.Course.tOfD(C,D0), k=clamp((r.v||8)/Math.max(4,MX.Course.vOfD(C,D0)),0.7,1.1);
    for(let i=0;i<n;i++){ const t=T*i/(n-1); pathAt(i?MX.Course.dOfT(C,t0+t*(t<1.2?k:0.5*(1+k))):D0,r.lat||0,wO); let y=wO.g; if(!wO.onStart){ const a=MX.Course.airAt(C,wO.s); if(a&&a.y>y) y=a.y; } W[i*3]=wO.x; W[i*3+1]=y+1.0; W[i*3+2]=wO.z; } }
  /* a lens at (ex, ey, ez) looked through before the cut: v = the share of the way in WA it sees him, a = of the first second and a half, b = the second rider's (WB) */
  const VW={v:0,a:0,b:1,w:0}, WT={t:0.7};   /* (w = the fastest the lens must turn in the first six steps of the way, radians a second; WT.t = the seconds between two points of the way) */
  function viewFrom(ex,ey,ez,two){ let v=0, a=0, b=0, w=0, px=0, pz=0, pl=0; for(let i=0;i<WN;i++){ const q=i*3, x=WA[q], y=WA[q+1], z=WA[q+2], dx=x-ex, dz=z-ez, s=dx*dx+dz*dz<12?0.4:0.5*clearTo(ex,ey,ez,x,y+0.5,z)+0.5*clearTo(ex,ey,ez,x,y-0.2,z); v+=s; if(i<3) a+=s; if(i<=6){ const l=Math.hypot(dx,dz)||1; if(i){ const q9=Math.acos(clamp((dx*px+dz*pz)/(l*pl),-1,1))/WT.t; if(q9>w) w=q9; } px=dx; pz=dz; pl=l; } if(two) b+=clearTo(ex,ey,ez,WB[q],WB[q+1]+0.2,WB[q+2]); } VW.v=v/WN; VW.a=a/3; VW.b=two?b/WN:1; VW.w=w; return VW; }
  /* a trackside spot that will see rider r (and b) from now until the shot is over: places beside his way dD metres on (both sides, near ones first), each at up to three heights; the best, or null when none sees most of it */
  const SIDE={h:2.2,dist:[11,14,18,24],ds:[0,9,-7,18],ups:[0,2.2,4.6],room:3,off:5.5,T:5.6}, AHD={h:2.5,dist:[14,18,24,30],ds:[0,10,-9],ups:[0,2.2,4.6],room:3,off:6,T:5.8}, TURN={h:2.0,dist:[10,13,18,24],ds:[0,-7,7],ups:[0,2.0,4.4],room:3,off:5,T:4.8},
    JUMP={h:1.5,dist:[10,13,17,22],ds:[4,-4,11],ups:[0,1.6,3.6],room:3,off:6,T:4.6}, ROVE={h:2.8,dist:[10,14,18,23],ds:[0,9,-7],ups:[0,2.2,4.6],room:3.2,off:6,T:5.6}, HOLE={h:4.4,dist:[13,17,22,28],ds:[-10,0,-20,8],ups:[0,2.4,5],room:2.4,off:8.5,T:6.5};
  const gO={}, PANW=1.1;   /* (2026-12-28: a lens 5 m from their line saw half a bike for a tenth of a second and then an empty track: the shot of 1.1 s) */
  /* does another lane run between the lens and the riders' way (WA)? Outdoors its riders would ride through the picture three times as big as he is, and its fences and people stand in the middle of it. 0 to 1 */
  function laneBetween(ex,ez,hw){ const R2=(hw+7)*(hw+7); let c=0;
    for(let i=2;i<=6;i+=2){ const dx=WA[i*3]-ex, dz=WA[i*3+2]-ez, d=Math.sqrt(dx*dx+dz*dz)||1;
      for(let k=2;k<0.62*d;k+=2){ const x=ex+dx*k/d, z=ez+dz*k/d; if(dirtCell(x,z)<-1e8) continue; let own=false; for(let q=0;q<WN&&!own;q++){ const a=WA[q*3]-x, b=WA[q*3+2]-z; own=a*a+b*b<R2; } if(!own){ c++; break; } } }   /* (his own lane does not count) */
    return c/3; }
  function goodSpot(r,b,dD,o){
    if(!r||!r.pos) return null; const C=VIEW.C, two=!!(b&&b.pos); steelNow(); wayOf(r,o.T,WA); if(two) wayOf(b,o.T,WB);
    const out=C.kind!=="stadium"; let bs=-1e9, bx=0, by=0, bz=0, bv=0, ba=0, n=0;
    for(let e=0;e<o.ds.length;e++){ pathAt((r.D||0)+dD+o.ds[e],0,gO); const fx=gO.x, fz=gO.z, sn=Math.sin(gO.th), cs=Math.cos(gO.th), hw=gO.hw, fy=gO.g;
      for(let q=0;q<o.dist.length&&!(bs>15.3);q++) for(let sd=1;sd>=-1;sd-=2){
        const lat=sd*(hw+o.dist[q]), p=inFloor({x:fx-sn*lat,z:fz+cs*lat}); if(blocked(p.x,p.z,0.8)) continue; const off=Math.hypot(p.x-fx,p.z-fz); if(off<hw+o.off) continue; const cd=clearDist(C,p.x,p.z); if(cd<o.room) continue;
        const base=Math.max(topAt(p.x,p.z),out?-1e9:fy), dt=dirtTop(p.x,p.z)+1.2; let lb=-1;
        for(let u=0;u<o.ups.length;u++){ n++; const ey=Math.max(base+o.h+o.ups[u],dt), V=viewFrom(p.x,ey,p.z,two); let sc=10*V.v+4*V.a+2*V.b-0.3*o.ups[u]-0.045*(o.dist[q]-o.dist[0])-0.02*Math.abs(o.ds[e])+0.12*Math.min(cd,5)-(V.w>PANW?7*(V.w-PANW):0); if(out&&sc>bs){ if(lb<0) lb=laneBetween(p.x,p.z,hw); sc-=2.4*lb; } if(sc>bs){ bs=sc; bx=p.x; by=ey; bz=p.z; bv=V.v; ba=V.a; } if(V.v>0.96&&V.a>0.96) break; } }
      if(bs>15.3||n>=60||(n>=28&&bv>0.85&&ba>0.9)) break; }   /* (a very good one is there: no more are looked at) */
    return bs>-1e8&&bv>=0.72&&ba>=0.6?safeCam(new THREE.Vector3(bx,by,bz),1.2):null; }
  /* THE WIDE SHOT OUTDOORS: a crane near the pack. (It stood beyond the venue's edge, 200 to 620 m away: the riders were 1.4 to 4.5 % of the picture's height, 10 to 30 pixels on a TV: an empty picture.) 46 to 78 m
     from where rider r will be in the middle of the shot, 15 to 28 m up, on the side and at the height from which nothing stands between it and the pack until the shot is over; null: no such place, no wide shot now */
  const CRANE={dist:[46,60,78],ds:[0,24,-20],ups:[15,21,28],T:7.4};
  function craneCam(r){
    if(!r||!r.pos||r.onStart) return null; const C=VIEW.C, v=Math.max(8,r.v||0); let b=null; for(let i=0;i<VIEW.rs.length;i++){ const o=VIEW.rs[i]; if(o===r||o.gone||o.crash||!o.pos||o.D>=r.D||r.D-o.D>30) continue; if(!b||o.D<b.D) b=o; }
    steelNow(); wayOf(r,CRANE.T,WA); if(b) wayOf(b,CRANE.T,WB); let bs=-1e9, bx=0, by=0, bz=0; const m=((WN-1)>>1)*3, e=(WN-1)*3;
    for(let q=0;q<CRANE.ds.length&&bs<14.6;q++){ pathAt((r.D||0)+v*3.4+CRANE.ds[q],0,gO); const fx=gO.x, fz=gO.z, sn=Math.sin(gO.th), cs=Math.cos(gO.th), hw=gO.hw;
      for(let k=0;k<CRANE.dist.length&&bs<14.6;k++) for(let sd=1;sd>=-1;sd-=2){ const lat=sd*(hw+CRANE.dist[k]), x=fx-sn*lat, z=fz+cs*lat, g=Math.max(topAt(x,z),dirtTop(x,z)), d0=Math.hypot(WA[0]-x,WA[2]-z), d1=Math.hypot(WA[m]-x,WA[m+2]-z), d2=Math.hypot(WA[e]-x,WA[e+2]-z), far=Math.max(d0,d1,d2); if(Math.min(d0,d1,d2)<24||far>125) continue;
        for(let u=0;u<CRANE.ups.length;u++){ const y=Math.max(g+CRANE.ups[u],WA[m+1]+10), dep=Math.atan2(y-WA[m+1],d1)*R2D; if(dep>38) break; const V=viewFrom(x,y,z,!!b), sc=10*V.v+4*V.a+2*V.b-0.02*Math.max(0,far-80)-0.05*Math.max(0,12-dep)-0.25*u-0.15*k; if(sc>bs&&V.v>=0.85&&V.a>=0.8){ bs=sc; bx=x; by=y; bz=z; } if(V.v>0.97&&V.a>0.97) break; } } }
    return bs>0?new THREE.Vector3(bx,by,bz):null; }
  const crane=r=>VIEW.C&&VIEW.C.kind!=="stadium"?{cam:()=>craneCam(r)}:null;   /* (a stadium has its platform in the stands: rigBroadcast) */
  /* the shot's lens, worked out before the cut: false = something would stand in front of him (or he would leave its sight at once): the next candidate is looked at */
  function clearView(c){ if(c.free) return true;   /* (number 13: its lenses were looked through when the place was made) */
    if(c.type==="bcast"&&c.cam){ if(typeof c.cam==="function") c.cam=c.cam(); c.__v=c.__a=c.cam?1:0; return !!c.cam; }
    if(c.type==="crash"&&c.seq&&!c.seq.active&&typeof c.cam==="function"){ const r=VIEW.rs[c.subj], p=r&&r.crashPlan; if(p){ if(!p.lens||+VIEW.T-p.lensT>0.5){ p.lens=c.cam(); p.lensT=+VIEW.T; } if(p.lens){ c.cam=p.lens.clone(); steelNow(); wayOf(r,p.D!=null?clamp((p.D-(r.D||0))/Math.max(5,r.v||0),1.2,3):1.8,WA); const V=viewFrom(c.cam.x,c.cam.y,c.cam.z,false); return V.v>=0.75&&V.a>=0.6; } } }   /* (a fall that is coming: its lens has to see him from now until then; else he is filmed from behind (firstClear) until he goes down) */
    if(c.type==="crash"||c.type==="gate"||c.type==="bcast"||c.type==="wide"||!c.cam) return c.cam!==null||c.type!=="bcast";
    if(c.__v===undefined){ if(typeof c.cam==="function") c.cam=c.cam(); const r=VIEW.rs[c.subj], b=c.victim!=null?VIEW.rs[c.victim]:null; if(!c.cam||!r||!r.pos){ c.__v=c.cam?1:0; c.__a=c.__v; return !!c.cam; }
      const wS=c.type==="line"?3.0:calmAuto()?7:5; steelNow(); wayOf(r,wS,WA); if(b&&b.pos) wayOf(b,wS,WB); const V=viewFrom(c.cam.x,c.cam.y,c.cam.z,!!(b&&b.pos)); c.__v=V.v; c.__a=V.a;
      if(calmAuto()&&c.type==="act"&&c.style!=="behind"){ const q=(k)=>Math.hypot(WA[k*3]-c.cam.x,WA[k*3+1]-c.cam.y,WA[k*3+2]-c.cam.z); let dm=1e9; for(let k=0;k<WN;k++) dm=Math.min(dm,q(k)); if(q(WN-1)>Math.max(8,dm)*2.0) c.__v=0; } }   /* (the calm cameraman: a lens the man rides away from would hold a speck: its zoom follows at 6 % a second only) */
    return c.__a>=0.7&&c.__v>=(calmAuto()&&c.type!=="line"?0.88:0.75); }   /* (the calm cameraman holds a shot 5 to 9 s: the lens must see him for most of the next 7 s, not leave him behind a hill) */
  /* the riders' way through the shot that has just begun, for the world: what stands between the lens and these points is taken out of the picture (r3d-outdoor.js after()). A lens that rides along: nothing (n = 0) */
  const WAY={n:0,exit:false,P:new Float32Array(3*160)}, WL=new Float32Array(3*24);
  function way(){ const P=WAY.P; let n=0; const put=(x,y,z)=>{ if(n<160){ P[n*3]=x; P[n*3+1]=y; P[n*3+2]=z; n++; } };
    if(RP&&RP.A){ const J=RP.A, X=PL.X, L=LK[RP.style], st=Math.max(1,Math.ceil((L.k1-L.k0)/36)); for(let k=L.k0;k<=L.k1;k+=st){ let w=(k*PL.nr+J.a)*RW; put(X[w],X[w+1],X[w+2]); if(J.bike) put(X[w+4],X[w+5]+0.6,X[w+6]); if(J.b>=0){ w=(k*PL.nr+J.b)*RW; put(X[w],X[w+1],X[w+2]); } } }
    else if(shot&&shot.xw&&VIEW.exit&&VIEW.exit.place){ const A=VIEW.exit.place.P, m=Math.max(1,Math.ceil(A.length/40)); for(let q=0;q<A.length;q+=m) put(A[q].x,A[q].y+1.0,A[q].z); if(shot.subj>=0&&VIEW.rs[shot.subj]&&VIEW.rs[shot.subj].pos){ const p=VIEW.rs[shot.subj].pos; put(p.x,p.y,p.z); } }   /* (number 13: the way out is their way) */
    else if(shot&&shot.cam&&VIEW.mode==="race"){ const add=i=>{ const r=VIEW.rs[i]; if(!r||!r.pos) return; put(r.pos.x,r.pos.y,r.pos.z); if(r.crash){ if(r.bikeP) put(r.bikeP.x,r.bikeP.y+0.6,r.bikeP.z); return; } wayOf(r,Math.min(10,(shot.max||8)+1.5),WL,24); for(let q=0;q<24;q++) put(WL[q*3],WL[q*3+1],WL[q*3+2]); };
      add(shot.subj>=0?shot.subj:VIEW.leaderIdx()); if(shot.victim!=null) add(shot.victim); if(shot.type==="crash"&&VIEW.marshal&&VIEW.marshal.grp.visible){ const m=VIEW.marshal.grp.position; if(Math.hypot(m.x-shot.cam.x,m.z-shot.cam.z)<40) put(m.x,m.y+1.2,m.z); }
      if(shot.type==="turn1"){ let q=0; for(let i=0;i<VIEW.rs.length&&q<4;i++) if(i!==shot.subj&&rankOf(i)<5){ add(i); q++; } }
      if(shot.type==="bcast"){ let q=0; const D=VIEW.rs[shot.subj]?VIEW.rs[shot.subj].D||0:0; for(let i=0;i<VIEW.rs.length&&q<4;i++) if(i!==shot.subj&&Math.abs((VIEW.rs[i].D||0)-D)<30){ add(i); q++; } } }
    if(!RP&&shot&&shot.pts&&shot.cam&&VIEW.mode==="race") for(let q=0;q+2<shot.pts.length;q+=3) put(shot.pts[q],shot.pts[q+1],shot.pts[q+2]);   /* (N8 step 2: the road at the finish line: what stands between the planted lens and it is taken out of the picture too) */
    WAY.n=n; WAY.exit=!RP&&!!(shot&&shot.xw); return WAY; }   /* (exit, number 13: in a picture of the way out its own low fence stays) */

  /* the finish tower (the flagger's stand) and the finish arch's two steel legs (0.36 m boxes, 7.6 m tall, either side of the lane: r3d-world.js finishBuild) are solid things the dirt
     grid does not know: no fixed camera stands inside or against them (milestone 2, QD look #10: a leg filled 12% of a jump camera's frame) */
  function archLegs(){ const w=VIEW.world, fin=w&&w.fin; if(!fin||!VIEW.C) return null; if(fin.__legs) return fin.__legs; const f=MX.Course.frame(VIEW.C,0,{}), hw=Math.abs(fin.lat)-1.6, sd=fin.side||-1;
    fin.__legs=[-sd*(hw+2.3),sd*(hw+3.5)].map(l=>({x:f.x-Math.sin(f.th)*l,z:f.z+Math.cos(f.th)*l})); return fin.__legs; }
  function blocked(x,z,pad){ const fa=VIEW.world&&VIEW.world.fin&&VIEW.world.fin.flagAt; if(fa&&Math.hypot(x-fa.x,z-fa.z)<3.6+(pad||0)) return true;
    const lg=archLegs(); if(lg) for(const p of lg) if(Math.hypot(x-p.x,z-p.z)<4.2+(pad||0)) return true; return false; }   /* (the merge: 5 m from a leg with the pickers' 0.8 pad, was 2.4 m: a jump camera 3.4 m from the near leg had it 28 degrees off its axis, a dark band in the frame) */
  /* does the sight line from a to b pass within r metres of an arch leg (a steel post across the lens)? */
  function legInSight(a,b,r){ const lg=archLegs(); if(!lg) return false; const dx=b.x-a.x, dz=b.z-a.z, L2=dx*dx+dz*dz||1;
    for(const p of lg){ const t=clamp(((p.x-a.x)*dx+(p.z-a.z)*dz)/L2,0,1); if(t>0.02&&Math.hypot(a.x+dx*t-p.x,a.z+dz*t-p.z)<r) return true; } return false; }
  /* (milestone 2 merge) is an arch leg inside the frame near the lens: within 8 m of the camera and within 45 degrees of the line to the subject (a 0.36 m post at 2-6 m fills a band of the
     frame without crossing its centre: the merge's Reduce-effects run caught the jump camera that way) */
  function legInFrame(a,b){ const lg=archLegs(); if(!lg) return false; const dx=b.x-a.x, dz=b.z-a.z, L=Math.hypot(dx,dz)||1;
    for(const p of lg){ const vx=p.x-a.x, vz=p.z-a.z, d=Math.hypot(vx,vz); if(d<8&&d>0.05&&(vx*dx+vz*dz)/(d*L)>0.7071) return true; } return false; }
  /* ---------------- where things are on the course ---------------- */
  const pa={}, pb={};
  /* a point of the rider's path: race distance D (the gate = 0; before it the start's first heading, extended back), lateral lat (+ right) -> {x, z, th, hw, k, s, onStart, g (the dirt's height there)} */
  function pathAt(D,lat,o){
    const C=VIEW.C, Dm=Math.max(0,D), l=MX.Course.atD(C,Dm,pa), on=l.onStart, f=on?MX.Course.startFrame(C,Dm,pb):MX.Course.frame(C,l.s,pb), th=f.th, bk=D<0?-D:0;
    o=o||{}; o.th=th; o.hw=f.hw; o.k=f.k||0; o.onStart=on; o.s=on?-1:l.s;
    const px=f.x-Math.cos(th)*bk, pz=f.z-Math.sin(th)*bk; o.x=px-Math.sin(th)*lat; o.z=pz+Math.cos(th)*lat;
    o.g=on?(f.y||0)+0.02:MX.Course.ground(C,l.s,lat);
    return o;
  }
  /* the corners of the lap: runs of the centre-line tighter than 36 m radius that turn at least 40 degrees: {s0, s1, sa (the apex), side (+1 right), R, ang, len} */
  function buildCorners(){
    CORN=[]; const C=VIEW.C, N=C.N, ds=C.ds, kT=1/36; let i0=-1;
    for(let i=0;i<N;i++){ if(Math.abs(C.k[i])<kT){ i0=i; break; } } if(i0<0) return;   /* the scan starts on a straight sample */
    const close=(r,i)=>{ const len=((i-r.i0+N)%N)*ds; if(r.ang>=0.7&&len>=9) CORN.push({s0:r.i0*ds,s1:i*ds,sa:r.ia*ds,side:r.side,R:1/Math.max(1e-4,r.kmax),ang:r.ang,len:len,spot:undefined}); };
    let run=null;
    for(let n=1;n<=N;n++){ const i=(i0+n)%N, k=C.k[i], on=Math.abs(k)>=kT;
      if(on&&run&&Math.sign(k)!==run.side){ close(run,i); run=null; }
      if(on&&!run) run={i0:i,side:Math.sign(k),ang:0,kmax:0,ia:i};
      if(run){ if(on){ run.ang+=Math.abs(k)*ds; if(Math.abs(k)>run.kmax){ run.kmax=Math.abs(k); run.ia=i; } } else { close(run,i); run=null; } } }
    CORN.sort((a,b)=>a.sa-b.sa);
  }
  function nextCorner(s){ let best=null, bd=1e9; CORN.forEach(c=>{ const d=MX.Course.wrap(VIEW.C,c.sa-6-s); if(d<bd){ bd=d; best=c; } }); return best?{c:best,d:bd+6}:null; }

  /* ---------------- the camera director: the whole lap at real speed, cut between sections as the leader rides them ---------------- */
  const newK=()=>({yaw:new Sd(),pitch:new Sd(),y:new Sd(),roll:new Sd(),air:new Sd(),tx:new Sd(),ty:new Sd(),tz:new Sd(),fx:new Sd(),zoom:new Sd(),lift:new Sd(),init:false,
    wasAir:false,vyMin:0,py:0,shkA:0,shkT:9,bx:0,by:0,bz:0,drift:0,a0:0});
  /* the gate's steel (the overhead truss, the banner and the end posts: the last mesh of the gate's group): it sinks into the dirt a few seconds after the drop, so it never crosses the start shot as the
     field runs under it; put back (a cut hides it) when the shot ends */
  let gateSunk=null, holeShown=false;   /* (the holeshot shot is made once a race) */
  function gateSteel(){ const gp=VIEW.gate&&VIEW.gate.grp; if(!gp||!gp.children.length) return null; const m=gp.children[gp.children.length-1]; return m&&m.isMesh?m:null; }
  function gateRestore(){ if(gateSunk){ gateSunk.position.y=0; gateSunk.visible=true; gateSunk=null; } }
  const seatOf=i=>i>=0&&VIEW.rs[i]?VIEW.rs[i].seat:-1;
  const shotKey=s=>s.type+"|"+(s.style||"")+"|"+(s.why||"")+"|"+(s.subj!=null&&!s.free?s.subj:"")+"|"+(s.victim!=null?s.victim:"");
  /* brief 91 round 1: in a stadium or an infield the wider start puts a leg of the START tower on a racing lane (the start line is 14 m from lane A): the steel stays down for the rest of the race once the start shot has ended (it used to come back with every cut) */
  function towerStays(){ const C=VIEW.C; return !!C&&C.kind!=="outdoor"&&VIEW.mode==="race"; }
  /* E2 (2026-12-28, the owner's measure: "no shot under 3.5 s except crashes"): NO TV SHOT UNDER 3.5 s. A cut waits until the shot on the screen has been up MIN_SHOT; exempt: a fall (the shots of one,
     the camera waiting for one, the yellow flag, and the cut to a fall), the finish line (pri 10 and over), the gate and the start's own shot. young(c): the shot on the screen may not be cut for c yet */
  const MIN_SHOT=CALM.MIN, fallShot=s=>!!s&&(s.type==="crash"||s.why==="crash"||s.why==="yellow"); let freeCut=false;   /* (freeCut: nobody is in the picture: the empty track is worse than a short shot) */
  function young(c){ return !freeCut&&!!shot&&Math.min(shot.t,(+VIEW.T||0)-(+shot.T0||0))<MIN_SHOT&&shot.type!=="gate"&&shot.why!=="start"&&!fallShot(shot)&&!(c&&(c.type==="crash"&&!(c.seq&&c.seq.late&&calmAuto())||c.pri>=10)); }   /* (the calm cameraman: a late look at a fallen man is an ordinary shot, not a fall) */
  /* (2026-12-28, the low camera: a fixed lens beside the track rises until his wheels show over the ground in front: r3d-camfix.js liftLens; the place and the shot stay) */
  function lowLift(s){ const r=s.subj>=0?VIEW.rs[s.subj]:null; if(!shot.cam||!shot.cam.isVector3||VIEW.mode!=="race"||!LIFTS[s.type]||!r||!r.pos||r.crash||r.onStart) return; steelNow(); wayOf(r,clamp(s.max||5,5,10),WA); const up=liftLens(shot.cam,WA,WN,fineY,clearTo,floorFine(shot.cam.x,shot.cam.z)); if(up>0){ shot.cam=s.cam=shot.cam.clone(); shot.cam.y+=up; s.lift=up; } }
  const LIFTS={act:1,track:1,turn1:1,line:1}, fineY=(x,z)=>{ const G=VIEW.world&&VIEW.world.props&&VIEW.world.props.ground; return G&&G.exact&&x>G.x0&&z>G.z0&&x<G.x0+G.cs*(G.nx-2)&&z<G.z0+G.cs*(G.nz-2)?G.exact(x,z).y:topAt(x,z); }, PT={}, trackY=(D,l)=>pathAt(D,l,PT).g;   /* (the drawn dirt, read where asked; the track's own surface) */
  function setShot(s){ if(shot&&shot.own&&!s.own&&s.type!=="gate"&&shot.own()) return;   /* (number 12: the finish show holds the picture: r3d-finish.js) */
    const goOn=calmAuto()&&!RP&&!!shot&&shot.type==="chase"&&s.type==="chase"&&s.subj>=0&&s.subj===shot.subj;   /* (the calm cameraman: the camera bike that stays with the same rider is no cut: the lens and the hand go on, no pop) */
    if(gateSunk&&!(s.type==="gate")&&!towerStays()) gateRestore(); else if(!gateSunk&&s.type!=="gate"&&towerStays()){ const st=gateSteel(); if(st){ st.position.y=-8.5; gateSunk=st; } } if(s.why==="holeshot") holeShown=true; else if(s.type==="gate") holeShown=false; shot=s; shot.t=0; shot.k=newK(); shot.out=0; shot.T0=VIEW.T; if(!goOn) camS.snap=true; if(s.type!=="gate"&&!fallShot(s)&&!s.own){ if(!(s.min>=MIN_SHOT)) s.min=MIN_SHOT; if(!(s.max>=s.min)) s.max=s.min+0.3; } calmHold(s); ZG.d=0; if(VIEW.mode==="race") MEM.push(s,+VIEW.T||0); if(s.why==="yellow"&&VIEW.yellow) VIEW.yellow.shown=true; shot.cam=typeof s.cam==="function"?s.cam():(s.cam||null); lowLift(s); shotLog.push(s.type+(s.why?":"+s.why:"")); if(shotLog.length>12) shotLog.shift(); if(s.type==="onboard") onbCool=30;
    if(s.type!=="gate"||!recent.length||recent[recent.length-1].type!=="gate"){ recent.push({key:shotKey(s),type:s.type,subj:s.subj,T:VIEW.T}); if(recent.length>8) recent.shift(); }
    if(s.victim!=null&&s.subj>=0){ pairShown.set(pairKey(s.subj,s.victim),+VIEW.T||0); if(VIEW.dir) VIEW.dir.lateShown(pairKey(s.subj,s.victim)); }   /* the pair on the screen now (no cut back to it within a few seconds unless a pass brings it back) */
    if(s.style){ styleLog.push(s.style); if(styleLog.length>4) styleLog.shift(); if(s.style==="blimp") lastBlimpT=+VIEW.T||0; }
    dLog.push({T:+(+VIEW.T||0).toFixed(2),type:s.type,style:s.style||"",why:s.why||"",subj:seatOf(s.subj),victim:s.victim!=null?seatOf(s.victim):null,story:s.story?s.story.kind:(story&&s.why&&s.why.indexOf("story")===0?story.kind:""),reason:s.reason||"",pri:+(+s.pri||0).toFixed(1),act:+(+s.score||0).toFixed(2)}); if(dLog.length>600) dLog.shift(); }
  /* ================ THE CALM CAMERAMAN (r3d-calm.js; the owner, 2026-12-28: "Cameraman needs to do better") ================
     calmHold: a normal racing shot stays 9 to 14 s (a lens beside the track as long as it holds him: 6 to 11 s); the gate, the start, a fall, the line, the shows keep their own times.
     calmOK(c): may the picture cut from the shot on the screen to c now? Never under 5 s (but a fall, the finish line, the holeshot, the yellow flag, the ride home); never while the rider is
     in the air or in the middle of a pass (2.5 s past its end at most); never A, B, A within 20 s; before its stay is up only for a new leader or a pass for the first three. The last lap is
     free after 5 s. calmTake(i): would the director go to rider i now (the booth's "the picture may go to him at once")? */
  const calmAuto=()=>mode==="auto"&&VIEW.mode==="race";
  function calmHold(s){
    if(!calmAuto()||s.own||s.free||s.type==="gate"||s.type==="crash"||s.type==="line"||s.type==="turn1"||s.type==="show"||/^(start|holeshot|crash|yellow|exit|honour|rolling|home|calm|launch|fight|tear|preset)$/.test(s.why||"")) return;
    const k=isWide(s)?"wide":s.type==="act"?(s.style==="turn"||s.style==="jump"||s.style==="behind"?s.style:"act"):s.type, h=CALM.STAY[k]||CALM.STAY.act;
    let lo=h[0], hi=h[1]; if(s.story&&s.type==="chase"){ lo=Math.max(lo,CALM.STAY.story[0]); hi=Math.max(hi,CALM.STAY.story[1]); }
    s.min=Math.max(+s.min||0,lo); s.max=Math.max(+s.max||0,hi,s.min+0.5); }
  /* the shot's rider is in the air, or he and the one with him are side by side (a pass going on) */
  /* the shot's own rider is in its picture: the subject; the one he is with only while he is near him or seen (a chased man's rival 40 m ahead is a speck: not the picture) */
  function calmIn(i){ if(!shot||i==null||i<0) return false; if(i===shot.subj) return true; if(i!==shot.victim) return false; const a=VIEW.rs[shot.subj], b=VIEW.rs[i]; if(a&&b&&Math.abs((+a.D||0)-(+b.D||0))<14) return true; return seeIdx(i,false)===1; }
  function busyNow(){ if(!shot) return false; const a=shot.subj>=0?VIEW.rs[shot.subj]:null, b=shot.victim!=null&&shot.victim>=0?VIEW.rs[shot.victim]:null;
    if(a&&a.air&&!a.crash||b&&b.air&&!b.crash&&calmIn(shot.victim)) return true;
    if(a&&b&&a.pos&&b.pos&&!a.crash&&!b.crash&&!a.gone&&!b.gone){ if(Math.abs((a.D||0)-(b.D||0))<1.6) return true; const p=ACT.pairs.get(pairKey(shot.subj,shot.victim)); if(p&&(+VIEW.T||0)-p.swap<1.0) return true; }
    return false; }
  /* a new leader, a pass for the first three, the fight for the lead (the story's riders): the news that may cut a shot before its stay is up (after 5 s) */
  const SRA=[], SRB=[], seeOn=i=>i!=null&&i>=0&&seeIdx(i,false)===1;   /* (the asked shot's riders, filled again at each question: these checks run every frame and make nothing new) */
  function evtCut(c){ const k=c.story&&c.story.kind||c.why||"", rr=shotRiders(c,SRA); if(k==="lead-change") return true; if(k==="pass"){ for(let q=0;q<rr.length;q++) if(rankOf(rr[q])<=2) return true; }
    const M=BIG.kind?BIG:null; return !!M&&M.hot&&(M.kind==="lead-change"||M.kind==="battle-lead"||M.kind==="pass")&&(rr.indexOf(M.a)>=0||rr.indexOf(M.b)>=0)&&!(isWide(shot)?seeOn(M.a)||seeOn(M.b):calmIn(M.a)||calmIn(M.b)); }   /* (a wide picture that already shows the fight keeps it) */
  function calmOK(c){
    if(!shot||!calmAuto()||RP) return true;
    if(c.type==="crash"&&shot.type==="crash"&&c.subj===shot.subj) return false;   /* (his fall's lens moves itself: no cut from him to him) */
    if(shot.type==="gate"||shot.why==="start"||(shot.own&&shot.own())||(shot.type==="crash"&&shot.seq)||shot.why==="exit"||shot.why==="calm") return true;
    if(c.type==="crash"&&!(c.seq&&c.seq.late)||c.pri>=10||c.type==="turn1"||c.type==="gate"||c.why==="yellow"||c.why==="exit"||c.why==="home"||c.type==="show"&&c.style!=="tear"||c.free||freeCut) return true;
    const t=shot.t; if(t<CALM.MIN) return false;
    if(busyNow()&&t<shot.max+2.5&&!calmLead(c)) return false;   /* (a new leader is the one story that cuts into a pass further back) */
    const late=lastLap()||VIEW.finished; if(MEM.aba(c,+VIEW.T||0)&&!(late&&evtCut(c))) return false;   /* (the last lap may cut sooner, but not back and forth: only the fight up front goes back) */
    if(late||t>=shot.min&&(t>=calmComfort()||calmWeak())) return true;   /* (past its shortest hold a shot runs to a comfortable length, unless it has gone weak) */
    if(c.why==="story:line"&&t>=Math.max(shot.min,7)&&!calmFight()) return true;   /* (the booth wants a rider for its next line: after 7 s the picture may go to him) */
    return evtCut(c); }
  const calmComfort=()=>Math.min(shot.max,Math.max(shot.min,CALM.COMFORT)), calmWeak=()=>!!shot&&(!!shot.bad||(shot.small||0)>0.4||(shot.out||0)>0.25||(shot.hid||0)>0.25);
  const calmPast=()=>!calmAuto()||!shot||shot.t>=calmComfort();   /* (the corner, the jump, the lens behind him: the calm cameraman pans after him until a comfortable length) */
  function calmLead(c){ const k=c.story&&c.story.kind||c.why||""; if(k==="lead-change"||k==="story:lead-change") return !(shot.subj>=0&&rankOf(shot.subj)===0||shot.victim!=null&&shot.victim>=0&&rankOf(shot.victim)===0&&calmIn(shot.victim)); const M=BIG.kind?BIG:null; return !!M&&M.hot&&(M.kind==="lead-change"||M.kind==="battle-lead")&&(shotRiders(c,SRB).indexOf(M.a)>=0||SRB.indexOf(M.b)>=0)&&!(calmIn(M.a)||calmIn(M.b)); }
  /* a fight on the screen (the shot's two riders close, or a pass between them in the last 2 s) is held until it is decided and 2 s more */
  const calmFight=()=>!!shot&&shot.fightT!=null&&(+VIEW.T||0)-shot.fightT<CALM.TAIL;
  function calmFightStep(){ if(!calmAuto()||!shot||shot.victim==null||shot.victim<0||shot.subj<0) return; const T0=+VIEW.T||0, p=ACT.pairs.get(pairKey(shot.subj,shot.victim)); if(!p) return;
    if(p.near>0.8&&p.gapPrev<7) shot.fightT=T0; else if(T0-p.swap<CALM.TAIL&&p.swap>=(+shot.T0||0)) shot.fightT=Math.max(shot.fightT!=null?shot.fightT:-1e9,p.swap);
    if(calmFight()&&shot.t>=shot.max-0.25&&shot.t<24) shot.max=shot.t+0.25; }
  /* would the director go to rider i now, for a line about him? (the shot on the screen is his; or it may be cut now: its stay is up, it is not a shot that plays out, a fall the race holds back stays held) */
  /* THE CAMERA THERE FIRST (r3d-calm.js createAhead): the race model says two of the first three change places in the next 3 to 6 s: once the shot on the screen has had its 5 s the picture goes to them
     (not in the air, not in the middle of a fight, never A, B, A), and the booth's call of the pass finds them in the picture */
  function calmAhead(){
    if(!calmAuto()||RP||!shot||shot.t<CALM.MIN||VIEW.finished||shot.type==="crash"||shot.type==="line"||shot.type==="gate"||shot.type==="turn1"||shot.why==="start"||shot.why==="tear"||shot.why==="holeshot"||(shot.own&&shot.own())) return false;
    const rs=VIEW.rs, T0=+VIEW.T||0; if(T0-(SOON.cutT||-1e9)<4&&T0>=(SOON.cutT||0)) return false; let bi=-1, bt=1e9;
    for(let i=0;i<rs.length&&i<64;i++){ const t=SOON.soon[i], p=SOON.pair[i]; if(!(t<=6)||p<0||!rs[p]) continue; if(Math.min(rankOf(i),rankOf(p))>2) continue; if((rs[i].D||0)>(rs[p].D||0)) continue; if(t<bt){ bt=t; bi=i; } }
    if(bi<0) return false; const fi=SOON.pair[bi]; if(calmIn(bi)&&calmIn(fi)) return false;
    if(busyNow()||calmFight()) return false;
    const c=pairShot(fi,bi,{pri:8.2,why:"pass",reason:"the pass coming",min:7,max:11,story:null},0); if(!c||!calmOK(c)||!clearView(c)) return false;
    SOON.cutT=T0; dLog.push({T:+T0.toFixed(2),type:"ahead",why:"pass",subj:seatOf(bi),victim:seatOf(fi),story:"",reason:"the model: a pass in "+bt+" s",pri:8.2}); setShot(c); return true; }
  function calmTake(i){ if(!shot||!calmAuto()) return true; if(RP) return false; if(calmIn(i)) return true; const r=VIEW.rs[i]; if(!r) return false;
    if(r.crash){ if((+VIEW.T||0)-(+r.crash.T||0)>5) return false; const M=bigNow();   /* (an old fall is told over the race's picture: the picture does not go back to a man on the ground) */ if(HELD.some(h=>h.i===i)||M&&!inBig(i,M)&&MINE.get(i)!==ckey(r.crash)) return false; return !(shot.type==="crash"&&shot.seq&&shot.seq.active)&&shot.type!=="line"&&shot.type!=="gate"; }
    if(shot.why==="tear"||shot.type==="line"||shot.type==="gate"||shot.why==="start"||(shot.type==="crash"&&shot.seq&&!shot.seq.over)) return false;
    const c=TKC; c.subj=i; if(young(c)||protectedNow(c.pri)||startKeeps(c)) return false;
    return calmOK(c); }
  const TKC={type:"chase",subj:-1,pri:8.8,why:"story:line",story:{kind:"line"}};   /* (the asked look, one object for every question: the booth asks it for a handful of riders a second) */   /* (the same rules as the cut itself (applyStory): "may go" is a promise the picture keeps) */
  function nextFeat(s){
    let best=null, bd=1e9; VIEW.C.feats.forEach(f=>{ if(f.k!=="whoops"&&f.k!=="jump"&&f.k!=="rhythm"&&f.k!=="sand"&&f.k!=="step") return; const d=MX.Course.wrap(VIEW.C,f.from-s); if(d<bd){ bd=d; best=f; } }); return best?{f:best,d:bd}:null;
  }
  /* a camera inside the stadium: on the floor and inside the bowl of stands, whose rounded corners cut across the floor's corners
     (polish: a corner camera could stand inside the stands and film the crowd's backs; r3d-world builds the bowl as this superellipse) */
  function inFloor(p){ if(VIEW.C.kind!=="stadium"||!VIEW.C.layout.floor) return p; const F=VIEW.C.layout.floor; p.x=clamp(p.x,F[0]+2.2,F[1]-2.2); p.z=clamp(p.z,F[2]+2.2,F[3]-2.2);
    const cx=(F[0]+F[1])/2, cz=(F[2]+F[3])/2, rx=(F[1]-F[0])/2+1.5-3.5, rz=(F[3]-F[2])/2+1.5-3.5, dx=(p.x-cx)/rx, dz=(p.z-cz)/rz, q=Math.pow(dx*dx*dx*dx+dz*dz*dz*dz,0.25);
    if(q>1){ p.x=cx+(p.x-cx)/q; p.z=cz+(p.z-cz)/q; }
    return p; }
  function terrainAt(x,z,y){ if(VIEW.world.ctx.hf) return VIEW.world.ctx.hf(x,z); return y||0; }
  /* a trackside camera beside loop distance s: a spot with room (no lane within `room` m: nobody rides through the lens) at least minOff m
     from the subject's line (a wall may pull a spot in: the real distance counts), the side with more room; inside the wall in a stadium.
     Where the floor is packed with lanes it becomes a crane, raised over the riders (polish: a spot pulled in by the wall could put the
     rider 3 m from the lens) */
  function trackCam(s,h,distA,room,minOff,tgtH,xt){
    const f=MX.Course.frame(VIEW.C,s,tmpO), want=room!=null?room:(VIEW.C.kind==="stadium"?5.5:4.5), mo=f.hw+(minOff!=null?minOff:7);
    const tg=new THREE.Vector3(f.x,MX.Course.ground(VIEW.C,s,0)+(tgtH!=null?tgtH:1.0),f.z), fx=f.x, fz=f.z, fth=f.th, fhw=f.hw, fy=f.y;
    let best=null, bs=-1e9;
    for(const dist of (distA||[10,14,18,23,29,36])) for(const side of [1,-1]){
      const lat=side*(fhw+dist), p=inFloor({x:fx-Math.sin(fth)*lat,z:fz+Math.cos(fth)*lat});
      if(blocked(p.x,p.z,0.8)) continue;
      const cd=clearDist(VIEW.C,p.x,p.z), off=Math.hypot(p.x-fx,p.z-fz), base=terrainAt(p.x,p.z,fy);
      /* the spot must see the subject's spot over the dirt (polish: a camera behind a landing showed nothing but the mound); higher if it must */
      let vis=-1; for(const up of [0,2.5,5,9]){ const c=safeCam(new THREE.Vector3(p.x,base+h+up,p.z),1.2); if(sees(c,tg)&&(!xt||xt.every(t=>sees(c,t)))){ vis=up; if(cd>=want&&off>=mo&&up<9) return c; break; } }
      const sc=Math.min(cd,want)*2+Math.min(off,mo)*0.8-Math.max(0,off-mo-12)*0.1-(vis<0?20:vis*0.6);
      if(sc>bs){ bs=sc; best={p:p,cd:cd,off:off,vis:vis,base:base}; } }
    const raise=clamp(want-best.cd,0,want)*1.3+(best.off<mo?2.5:0)+(best.vis>0?best.vis:best.vis<0?9:0);
    return safeCam(new THREE.Vector3(best.p.x,best.base+h+1.5+raise,best.p.z),1.2);
  }
  /* a point of the section to keep in sight: on the centre-line at loop distance s, h above the dirt */
  function secPt(s,h){ const f=MX.Course.frame(VIEW.C,s,{}); return new THREE.Vector3(f.x,MX.Course.ground(VIEW.C,s,0)+h,f.z); }
  /* a jump: low at the side of the flight (a metre above the floor in a stadium), the riders flying across the stands and the lights; only the near edge of the track need be in
     sight (the riders are in the air, not on the dirt) */
  function jumpCam(f){
    const C=VIEW.C, out=C.kind!=="stadium", lip=f.lip!=null?f.lip:f.from+3, arc=(C.arcs||[]).find(a=>Math.abs(a.a-lip)<2.5), sA=arc?arc.a+(arc.b-arc.a)*0.5:lip+(f.to-lip)*0.4;
    for(const ds of [0,-5,5,-10,10]) for(const d of (out?[12,16,21]:[7,9,12,15,19])) for(const side of [1,-1]){   /* at least 7 m from the lane: closer, the jump's own landing hides the flight */
      const s=sA+ds, fr=MX.Course.frame(C,s,tmpO), lat=side*(fr.hw+d), p=inFloor({x:fr.x-Math.sin(fr.th)*lat,z:fr.z+Math.cos(fr.th)*lat});
      if(clearDist(C,p.x,p.z)<(out?3.2:1.5)||blocked(p.x,p.z,0.8)) continue;
      const cc=safeCam(new THREE.Vector3(p.x,terrainAt(p.x,p.z,fr.y)+(out?2.2:0.9),p.z),0.7), le=side*fr.hw, edge=new THREE.Vector3(fr.x-Math.sin(fr.th)*le,MX.Course.ground(C,s,le)+0.4,fr.z+Math.cos(fr.th)*le);
      if(sees(cc,edge,0.1)) return cc; }
    return null;
  }
  function featCam(f){
    const sp=(VIEW.C.spots||[]).find(x=>Math.abs(x.mid-(f.from+f.to)/2)<3), out=VIEW.C.kind!=="stadium";
    /* the whole section in sight, not just its middle: the whoops from end to end, a jump's lip and its landing */
    const xt=f.k==="whoops"?[secPt(f.from+4,1),secPt(f.to-4,1)]:f.k==="jump"?[secPt(f.lip!=null?f.lip:f.from+3,1.2),secPt(f.to-2,0.8)]:null;
    /* a jump: from below the landing side, low, looking up at the riders against the stands and the lights (outdoors higher and further back: the hills' big
       faces would hide them) */
    if(f.k==="jump") return jumpCam(f)||(out?trackCam(f.lip!=null?f.lip+(f.to-f.lip)*0.55:(f.from+f.to)/2,3.6,[12,16,21,27],4.5,10,(f.h||2)+1.5,xt):trackCam(f.lip!=null?f.lip+(f.to-f.lip)*0.55:(f.from+f.to)/2,0.35,[10,13,16,20],undefined,undefined,(f.h||2)+1.5,xt));
    if(f.k==="whoops"&&sp){ const p=inFloor({x:sp.x,z:sp.z}), fm=MX.Course.frame(VIEW.C,sp.mid,tmpO), c=safeCam(new THREE.Vector3(p.x,terrainAt(p.x,p.z,sp.y)+3.2,p.z),1.5);
      if(clearDist(VIEW.C,p.x,p.z)>=4&&Math.hypot(p.x-fm.x,p.z-fm.z)>=fm.hw+7&&sees(c,new THREE.Vector3(fm.x,MX.Course.ground(VIEW.C,sp.mid,0)+1,fm.z))&&xt.every(t=>sees(c,t))) return c; }
    if(f.k==="whoops") return trackCam((f.from+f.to)/2,VIEW.C.kind==="stadium"?2.4:7.5,VIEW.C.kind==="stadium"?[6,8,11,14,18,24]:undefined,VIEW.C.kind==="stadium"?3.2:undefined,VIEW.C.kind==="stadium"?5:undefined,undefined,xt);
    /* a rhythm lane, the sand, a step-up: further back and higher, a third of the way along, looking down on the lane (the riders ahead
       must not fill the lens) */
    return trackCam(f.from+(f.to-f.from)*0.35,VIEW.C.kind==="stadium"?4.6:5,[14,18,23,29,36],5.5,11,1.6);
  }
  /* a camera round a spot: on rings of the given distances, at the first height that sees every target over the dirt and the hills, clear
     of the lanes (raised over a lane that passes close); scored for the wanted distance and for standing ahead along fdir (the riders come
     toward the lens) */
  function spotCam(cx,cz,fy,fdir,targets,dists,heights,want,avoid,side){   /* (side: {lx,lz,sg,w}: a lens on that side of the track is worth more) */
    /* every spot scored first on what is cheap (room, distance, standing ahead), then the sight lines tested best first: a spot whose
       best possible score can't beat the best found is never tested (the sight tests are what cost: this keeps the cut to a crash smooth) */
    const cand=[];
    for(const d of dists) for(let k=0;k<16;k++){ const a=k/16*PI*2, p=inFloor({x:cx+Math.cos(a)*d,z:cz+Math.sin(a)*d}), dd=Math.hypot(p.x-cx,p.z-cz);
      if(dd<d*0.6) continue;
      if(avoid&&avoid.some(o=>Math.hypot(p.x-o.x,p.z-o.z)<o.d)) continue;   /* too close to someone who must be in the frame */
      const cd=clearDist(VIEW.C,p.x,p.z); if(cd<(side===undefined?1.2:2.4)||blocked(p.x,p.z,0.8)) continue;   /* (brief 84: a crash's lens, side given or null: 2.4 m from the lane, a bike going by filled a third of the picture) */
      const ahead=((p.x-cx)*fdir.x+(p.z-cz)*fdir.z)/dd; cand.push({p:p,cd:cd,sc:Math.min(cd,3.5)*1.2-Math.abs(dd-want)*0.4+ahead*0.9+(side?side.w*side.sg*(((p.x-cx)*side.lx+(p.z-cz)*side.lz)/dd):0)}); }
    cand.sort((a,b)=>b.sc-a.sc);
    let best=null, bs=-1e9;
    for(const c0 of cand){ if(c0.sc<=bs) break;
      const base=terrainAt(c0.p.x,c0.p.z,fy); let hi=0;
      for(const h of heights){ if(c0.sc-hi*0.8<=bs) break; const q=safeCam(new THREE.Vector3(c0.p.x,base+h+(c0.cd<3?1:0),c0.p.z),1.2); if(targets.every(t=>sees(q,t)&&(side===undefined||clearTo(q.x,q.y,q.z,t.x,t.y,t.z)))){ bs=c0.sc-hi*0.8; best=q; break; } hi++; } }
    return best;
  }
  /* the crash camera: close (about 9.5 m from where the rider lands), low, looking over the riders passing the crash, beside or a little ahead of
     the crash so the rider tumbles toward the lens */
  function crashCam(s,ex0,sg,who){   /* (who: the fallen rider; a lens is worked out before its shot is on the screen, brief 84) (ex: where the fallen rider is now: a walker off the track's edge, the lens takes him in with the rest; fix12: a point or a list of points: the others down in the same pile-up) */
    const exA=ex0?(Array.isArray(ex0)?ex0:[ex0]):null, ex=exA&&exA.length?exA[0]:null;
    /* (the crash shot holds for the whole sequence: the rider lands up to 6 m past the plan's spot, the bike slides on, he walks back to it: the spot looks at the middle of that, 4.5 m on, and sees the bike's end of it too) */
    /* (number 5: a fall on the START straight has no place on the lap: race3d.js gives it s = 0, the finish line, and on a real track that lies anywhere: the lens stood 35 m off, behind a jump. The spot is then made round the
       fallen rider's own place on the way from the gate, his race distance; crash.s === 0: also when the fall began on the start straight and he slid onto the lap) */
    const kS=who||(shot&&shot.type==="crash"?VIEW.rs[shot.subj]:null), oS=!!(kS&&VIEW.C.S&&VIEW.C.S.n&&(kS.onStart||kS.crash&&kS.crash.s===0)), pS=d=>{ const p=pathAt(Math.max(0,kS.D||0)+d,0,{}); p.y=0; return p; };
    const f=oS?pS(3):MX.Course.frame(VIEW.C,s+4.5,tmpO), tgt=new THREE.Vector3(f.x,(oS?f.g:MX.Course.ground(VIEW.C,s+4.5,0))+0.7,f.z), fe=oS?pS(6):MX.Course.frame(VIEW.C,s+8,{}), t2=new THREE.Vector3(fe.x,(oS?fe.g:MX.Course.ground(VIEW.C,s+8,0))+0.5,fe.z);
    /* a rider who walks off the track (out) walks to the side away from the bike: the lens stands on the bike's side, so he walks away from it across the frame and never past it */
    const sd=sg?{lx:-Math.sin(f.th),lz:Math.cos(f.th),sg:sg,w:1.8}:null;
    const DS=kS&&VIEW.hurt&&VIEW.hurt(VIEW.rs.indexOf(kS))?[15,17.5,20,24]:[9,10.5,12,14.5];   /* (number 9: a man the model has hurt is shown from further away) */
    return spotCam(f.x,f.z,f.y,{x:Math.cos(f.th),z:Math.sin(f.th)},exA?[tgt,t2].concat(exA):[tgt,t2],DS,[2.4,3.6,5.5,8],10,null,sd)||(exA&&exA.length>1?spotCam(f.x,f.z,f.y,{x:Math.cos(f.th),z:Math.sin(f.th)},[tgt,t2,ex],DS,[2.4,3.6,5.5,8],10,null,sd):null)||spotCam(f.x,f.z,f.y,{x:Math.cos(f.th),z:Math.sin(f.th)},ex?[tgt,ex]:[tgt],[8,9.5,11.5,14],[2.4,3.6,5.5,8],9.5,null,sd)||(ex?spotCam(f.x,f.z,f.y,{x:Math.cos(f.th),z:Math.sin(f.th)},[ex],[8,9.5,11.5,14],[1.7,2.4,3.6,5.5,8],9.5,null,sd):null)||(oS?safeCam(new THREE.Vector3(f.x-Math.cos(f.th)*9,f.g+6,f.z-Math.sin(f.th)*9),1.2):trackCam(s+5,2.4,[6,8.5,11,14,18],3.2,5));   /* (the last but one: him alone, whatever is round him) */
  }
  /* the yellow lap: the marshal waving the flag and the riders coming into the section, both in sight */
  function yellowCam(ys){
    const f=MX.Course.frame(VIEW.C,ys,{}), fa=MX.Course.frame(VIEW.C,ys-14,{}), T0=[new THREE.Vector3(f.x,MX.Course.ground(VIEW.C,ys,0)+1,f.z),new THREE.Vector3(fa.x,MX.Course.ground(VIEW.C,ys-14,0)+1,fa.z)];
    let av=null, cx=f.x, cz=f.z, dir={x:Math.cos(f.th),z:Math.sin(f.th)};
    if(VIEW.marshal&&VIEW.marshal.grp.visible){ const m=VIEW.marshal.grp.position; T0.push(m.clone().add(v3.set(0,1.5,0))); av=[{x:m.x,z:m.z,d:9}]; cx=(f.x+m.x)/2; cz=(f.z+m.z)/2;   /* the marshal 9 m or more from the lens */
      /* across the track from him, a little ahead: the riders pass between the lens and the flag (the classic shot; polish: from his own
         side the frame was grass and his back) */
      const ax=f.x-m.x, az=f.z-m.z, al=Math.hypot(ax,az)||1; dir={x:ax/al*0.8+Math.cos(f.th)*0.6,z:az/al*0.8+Math.sin(f.th)*0.6}; const dl=Math.hypot(dir.x,dir.z)||1; dir.x/=dl; dir.z/=dl; }
    return spotCam(cx,cz,f.y,dir,T0,[11,14,17,21,26],[2.6,4,6,9,12],15,av)||trackCam(ys+2,3.4,[8,11,14,18,23],3.5,6);
  }
  /* the gate camera: low, a few metres beyond the start straight's edge and a little ahead of the gate (the side with more room) */
  function gateCam(g){
    const fx=Math.cos(g.th), fz=Math.sin(g.th), rx=-fz, rz=fx, fwd=6+g.gw*0.22, lat=g.gw*0.5+4.5, ht=1.25+g.gw*0.03;
    let best=null, bd=-1e9;
    for(const sd of [1,-1]){ const p=inFloor({x:g.x+fx*fwd+rx*lat*sd,z:g.z+fz*fwd+rz*lat*sd}), cd=clearDist(VIEW.C,p.x,p.z); if(cd>bd){ bd=cd; best=p; } }
    return new THREE.Vector3(best.x,terrainAt(best.x,best.z,g.y)+ht+(bd<2?2.5:0),best.z);
  }
  function secondTo(li){ let b=-1, bd=-1e9; const rs=VIEW.rs, D=rs[li]?rs[li].D:0; for(let i=0;i<rs.length;i++){ const o=rs[i]; if(i===li||o.gone||o.crash||!o.pos) continue; if(o.D<=D&&o.D>bd){ bd=o.D; b=i; } } return b; }
  function turn1Cam(){ const p0=turn1Spot(), li=VIEW.leaderIdx(), r=li>=0?VIEW.rs[li]:null; if(!r||!r.pos||VIEW.mode!=="race") return p0; const bi=secondTo(li), b=bi>=0?VIEW.rs[bi]:null;   /* (brief 84: looked through first: the leaders all the way through the turn) */
    steelNow(); wayOf(r,HOLE.T,WA); if(b) wayOf(b,HOLE.T,WB); const V=viewFrom(p0.x,p0.y,p0.z,!!b); if(V.v>=0.9&&V.a>=0.9&&V.b>=0.85&&Math.hypot(p0.x-WA[12],p0.z-WA[14])<34) return p0; return goodSpot(r,b,(VIEW.C.hsD||60)-(r.D||0),HOLE)||p0; }
  function turn1Spot(){
    let f; if(VIEW.C.S.n){ f=MX.Course.startFrame(VIEW.C,Math.max(0,VIEW.C.Ls-16),tmpO); } else f=MX.Course.frame(VIEW.C,VIEW.C.join+Math.max(10,VIEW.C.hsD-16),tmpO);
    const side=-Math.sign(f.k||1)||1;
    for(const dist of [14,20,26]){ const lat=side*(f.hw+dist), x=f.x-Math.sin(f.th)*lat, z=f.z+Math.cos(f.th)*lat; if(clear(VIEW.C,x,z,2)){ const p=inFloor({x:x,z:z}); return new THREE.Vector3(p.x,terrainAt(p.x,p.z,f.y)+6.5,p.z); } }
    const p=inFloor({x:f.x+20,z:f.z+20}); return new THREE.Vector3(p.x,terrainAt(p.x,p.z,0)+6.5,p.z);
  }
  /* the line: from beyond it, low, across the track from the flagger: the riders come at the lens over the stripe, the flagger and the
     flag up on the tower behind them (a track with a jump there: lineSpot) */
  function lineCam(){ const fin=VIEW.world.fin; return (fin.__line||(fin.__line=lineSpot())).clone(); }   /* (one place a track, looked for once) */
  /* (brief 84) looked through like every other fixed lens: the winner's way over the line, from 3.6 s before it to 2.4 s after it, on the ground or on the arc of his jump (a real finish line lies on a jump or right behind one:
     from low beyond it the lens saw the jump's back and no winner), a little to both sides of the middle; the second round the flag counts most. The classic low place is taken when it sees him all the way; else the lowest,
     nearest one that sees most. Worked out at the gate (camera()), a few milliseconds, once a track */
  function lineSpot(){ const C=VIEW.C, fin=VIEW.world.fin, f=MX.Course.frame(C,0,{}), cs=Math.cos(f.th), sn=Math.sin(f.th), sd0=-Math.sign(fin.lat||1), W=[], o={}, L=[]; let sum=0; steelNow();
    const v=s=>Math.max(4,MX.Course.vAt(C,MX.Course.wrap(C,s)))*0.4, put=(t,s0)=>{ const s=MX.Course.wrap(C,s0), g=MX.Course.frame(C,s,o), a=MX.Course.airAt(C,s), w=t<-1.9?0.6:t<-0.9?1:t<0.6?2.4:0.6; let y=MX.Course.ground(C,s,0); if(a&&a.y>y) y=a.y; W.push(g.x,y+1,g.z,w,-Math.sin(g.th)*0.4*g.hw,Math.cos(g.th)*0.4*g.hw); sum+=w; };
    for(let q=0,s=0;q<=9;q++){ put(-0.4*q,s); s-=v(s); } for(let q=1,s=v(0);q<=6;q++){ put(0.4*q,s); s+=v(s); }
    const see=(p,all)=>{ let n=0; for(let i=0;i<W.length;i+=6){ let a=0; if(!all) a=clearTo(p.x,p.y,p.z,W[i],W[i+1],W[i+2]); else for(let e=-1;e<=1;e+=2) for(let h=0;h<2;h++) a+=0.25*clearTo(p.x,p.y,p.z,W[i]+e*W[i+4],W[i+1]+(h?0.45:-0.2),W[i+2]+e*W[i+5]); n+=a*W[i+3]; } return n/sum; };
    const spot=(h,fw,m,sd)=>{ const lat=sd*(f.hw+m), p=inFloor({x:f.x+cs*fw-sn*lat,z:f.z+sn*fw+cs*lat}); return clearDist(C,p.x,p.z)<1.5||blocked(p.x,p.z,0.8)?null:safeCam(new THREE.Vector3(p.x,terrainAt(p.x,p.z,f.y)+h,p.z),1.2); };
    const H=[1.6,2.4,3.6,5.5,8], F=[11,8,15,20,26], M=[3.5,7,11];
    for(let a=0;a<H.length;a++) for(let b=0;b<F.length;b++) for(let c=0;c<M.length;c++) for(let d=0;d<2;d++){ const p=spot(H[a],F[b],M[c],d?-sd0:sd0); if(!p) continue; const k=0.03*a+0.012*b+0.02*c+0.03*d, x=see(p,false); if(x>0.995&&see(p,true)>0.97) return p; L.push({p:p,k:k,x:x-k}); }
    if(!L.length){ const lat=sd0*(f.hw+3.5), p=inFloor({x:f.x+cs*11-sn*lat,z:f.z+sn*11+cs*lat}); return safeCam(new THREE.Vector3(p.x,terrainAt(p.x,p.z,f.y)+5.5,p.z),1.2); }
    L.sort((a,b)=>b.x-a.x); let bp=L[0].p, bs=-1e9; for(let i=0;i<L.length&&i<12;i++){ const p=L[i].p, x=see(p,true)-L[i].k+(clearTo(p.x,p.y,p.z,fin.flagAt.x,fin.flagAt.y+1.2,fin.flagAt.z)?0.04:0); if(x>bs){ bs=x; bp=p; } }
    return bp; }
  /* does the lens at the line see rider r from now until he is there (tw s)? (he may have to go behind the jump before the last straight once more) */
  function lineSees(r,tw){ const p=VIEW.world.fin&&VIEW.world.fin.__line; if(!p||!r.pos) return true; steelNow(); wayOf(r,tw,WA); const V=viewFrom(p.x,p.y,p.z,false); return V.a>=0.8&&V.v>=0.88; }   /* (in sight at the cut, and behind something for one look of nine at most: a leg of the arch) */
  /* a corner: low inside the berm, a little before the apex, so the riders rail it toward the lens (memoised: the spot does not depend on the rider) */
  function cornerCam(c){
    if(c.spot!==undefined) return c.spot||null;
    const C=VIEW.C, tgs=[secPt(c.sa,1.1),secPt(c.sa-7,1.0),secPt(c.sa+5,1.0)]; let found=false;
    for(const ds of [-4,-7,-1,2,-10]) for(const d of [1.8,2.8,4,6]){ if(found) break;
      const s=c.sa+ds, f=MX.Course.frame(C,s,tmpO), lat=c.side*(f.hw+d), p=inFloor({x:f.x-Math.sin(f.th)*lat,z:f.z+Math.cos(f.th)*lat});
      if(clearDist(C,p.x,p.z)<1.0||blocked(p.x,p.z,0.8)) continue;
      const cc=safeCam(new THREE.Vector3(p.x,terrainAt(p.x,p.z,f.y)+0.8,p.z),0.5);
      if(tgs.every(t=>sees(cc,t))){ c.spot=cc; found=true; } }
    if(!found) c.spot=false;
    return c.spot||null;
  }
  /* the stadium-wide: high on the stands (on the bowl's own surface: the profile + clearance), looking down on the whole course; a = the bowl's angle (PI/2 = the south side),
     d = metres back from the wall. Outdoors: a tower over the terrain, back from the course's middle */
  function wideSpot(side){
    const C=VIEW.C, F=C.layout.floor;
    if(C.kind==="stadium"&&F){
      const BY=VIEW.world&&VIEW.world.ctx&&VIEW.world.ctx.bowlY;   /* the stadium's own stands (r3d-stadium-bowl.js bowlY(x, z) -> {y, d}): the eye stands 4.6 m above the seats under it, in the lower tiers like a TV's main camera (milestone 2: 4.6 m, over the heads of the near crowd cards) */
      const a=[PI/2,PI*1.5,PI*0.72,PI*0.28][side%4], d=BY?[20,20,18,18][side%4]:[46,46,38,38][side%4], cx=(F[0]+F[1])/2, cz=(F[2]+F[3])/2, rx=(F[1]-F[0])/2+1.5, rz=(F[3]-F[2])/2+1.5, ca=Math.cos(a), sa=Math.sin(a), e=4;
      const P=(VIEW.world&&VIEW.world.ctx&&VIEW.world.ctx.bowl&&VIEW.world.ctx.bowl.prof)||BOWL; let hS=P[P.length-1][1]; for(let i=1;i<P.length;i++){ if(d<=P[i][0]){ hS=lerp(P[i-1][1],P[i][1],(d-P[i-1][0])/(P[i][0]-P[i-1][0])); break; } }
      const at=aa=>{ const c1=Math.cos(aa), s1=Math.sin(aa), px=cx+Math.sign(c1)*Math.pow(Math.abs(c1),2/e)*rx+c1*d, pz=cz+Math.sign(s1)*Math.pow(Math.abs(s1),2/e)*rz+s1*d; return new THREE.Vector3(px,BY?Math.max(BY(px,pz).y,0)+4.6:hS+4.6,pz); };   /* the bowl's own parametrisation (r3d-world stadium()): a point on the stands */
      return {a:a,d:d,at:at,pos:at(a),mid:new THREE.Vector3(cx,0,cz-2),stadium:true};
    }
    let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9; for(let i=0;i<C.N;i+=4){ x0=Math.min(x0,C.x[i]); x1=Math.max(x1,C.x[i]); z0=Math.min(z0,C.z[i]); z1=Math.max(z1,C.z[i]); }
    const cx=(x0+x1)/2, cz=(z0+z1)/2, ext=Math.max(x1-x0,z1-z0), sx=side%2?-1:1, p=new THREE.Vector3(cx+ext*0.15*sx,0,cz+ext*0.85); p.y=terrainAt(p.x,p.z,0)+ext*0.4+6;
    return {a:0,d:0,pos:p,mid:new THREE.Vector3(cx,terrainAt(cx,cz,0),cz),stadium:false};
  }

  /* ---------------- the director's choices ---------------- */
  const meList=()=>{ const o=[]; VIEW.meSeats.forEach(s=>{ const i=VIEW.rs.findIndex(x=>x.seat===s); if(i>=0&&!VIEW.rs[i].gone) o.push(i); }); return o; };
  const isMe=i=>i>=0&&VIEW.rs[i]&&VIEW.meSeats.indexOf(VIEW.rs[i].seat)>=0;
  function roadAhead(j){ const r=VIEW.rs[j], L=VIEW.C&&VIEW.C.L||0; if(!r||!L) return false; for(let i=0;i<VIEW.rs.length;i++){ const o=VIEW.rs[i]; if(i===j||!o||!o.pos||o.gone||o.crash) continue; let d=((o.D||0)-(r.D||0))%L; if(d<0) d+=L; if(d>9&&d<40) return true; } return false; }   /* (somebody 9 to 40 m up the road: a backmarker the leader's eyes see) */
  function packAround(j,rng){ /* how many riders are within rng metres of rider j along the race distance (the pack the shot will show) */
    const r=VIEW.rs[j]; let n=0; VIEW.rs.forEach((o,i)=>{ if(i===j||o.gone||o.onStart&&!r.onStart) return; if(Math.abs(o.D-r.D)<rng) n++; }); return n; }
  /* ---------------- the crash sequence: the whole fall is the shot ---------------- */
  const ckey=c=>c.lap+":"+c.kind;
  /* the shot of one rider's crash: cut to him before he goes down (the plan, a slide's length before the model's crash point), HELD while he falls, lies, gets up, walks to the bike and rides on
     (a remount) or walks off the track (out): the director keeps it until the sequence is over (director() below), whatever its timers say */
  /* fix12: the others down in the same pile-up (within 20 m along the track): the crash shot takes them in with the first (a gate pile-up of five is one picture, not one rider and four off-screen) */
  function CR_slide(c){ const v=Math.min(18,Math.max(3,c.v0||6)), a=Math.min(9.5,Math.max(2.6,c.a||7.5)); return v*v/(2*a); }
  function grpPts(i){ const k=VIEW.rs[i], out=[]; if(!k) return null; VIEW.rs.forEach((o,q)=>{ if(q===i||!o.pos||!(o.crash||o.crashPlan)||(o.gone&&!o.crash)) return; if(Math.abs((o.D||0)-(k.D||0))>20) return; out.push(o.pos.clone().add(v3.set(0,0.3,0))); }); return out.length?out.slice(0,3):null; }
  /* where rider i comes to rest (known when his fall is planned: he slides 10 to 40 m), then the others who are down there: what the crash lens must see */
  function restPts(i){ const k=VIEW.rs[i], c=k.crash, pl=k.crashPlan||k.livePlan, D=pl&&pl.Dc!=null?pl.Dc:c&&c.a?c.D+CR_slide(c):null, g=grpPts(i); if(D==null) return g; const q=pathAt(D,0,{}); return [new THREE.Vector3(q.x,q.g+0.7,q.z)].concat(g||[]); }
  function crashCand(i,order){
    const k=VIEW.rs[i], c=k.crash, pl=k.crashPlan, cs=c?(c.s!=null?c.s:(k.s||0)):pl.s, kind=c?c.kind:pl.kind, sdr=(c?c.side:pl.side)||0;
    const SL=c&&c.v0?CR_slide(c):(pl&&pl.Dc!=null&&pl.D!=null?pl.Dc-pl.D:0), sh=Math.min(5,Math.max(0,0.18*SL-1));   /* (fix12: a long slide: the lens looks a little way down it (a few metres: the respot follows the rest)) */
    return {type:"crash",subj:i,pri:9.5-(order||0)*0.01,min:1.5,max:1e9,cam:()=>crashCam(cs+sh,restPts(i),kind==="out"?sdr:0,k),seq:{cs:cs,kind:kind,sg:kind==="out"?sdr:0,active:!!c,endT:null,spotT:-1e9,key:c?ckey(c):null,n:0},why:"crash",reason:c?"fall":"look-ahead"};
  }
  /* the crashes the picture should show, first-down first; the last 20 s of the last lap belong to the leader and the podium */
  function crashCands(){
    const rs=VIEW.rs, out=[], lead=VIEW.leaderIdx(), r=lead>=0?rs[lead]:null, M=bigNow(); let f20=false;
    if(r&&!r.onStart&&finalLap()) f20=(VIEW.C.L-r.s)/Math.max(4,r.v)<20;
    const ord=[];
    rs.forEach((k,i)=>{ if(k.gone&&!k.crash) return;
      if(M&&(k.crash||k.crashPlan)&&!inBig(i,M)&&!(k.crash&&MINE.get(i)===ckey(k.crash))&&!(shot&&shot.type==="crash"&&shot.subj===i)) return;   /* (brief 84: the race first) */
      if(k.crash){ if(crashShown.get(i)===ckey(k.crash)&&!(shot&&shot.type==="crash"&&shot.subj===i&&shot.seq&&!shot.seq.over)) return; if((+VIEW.T||0)-k.crash.T>5&&!(shot&&shot.type==="crash"&&shot.subj===i)||calmAuto()&&(+VIEW.T||0)-k.crash.T>6) return; ord.push([k.crash.T,i]); }   /* (the calm cameraman: after its replay the picture does not go back to an old fall) */   /* (a fall of more than 5 s ago is yesterday's news: its replay may still come) */
      else if(k.crashPlan&&!k.gone&&!k.onStart&&k.lapN>=k.crashPlan.lap){ const d=MX.Course.wrap(VIEW.C,k.crashPlan.s-k.s); if(d>0&&d<Math.max(8,k.v*(k.crashPlan.lead||1.8))) ord.push([1e9+d,i]); } });   /* (brief 98: the lens is there for the mistake: a jump gone wrong from the take-off on) */
    ord.sort((a,b)=>a[0]-b[0]).forEach((e,q)=>{ const c=crashCand(e[1],q); if(f20&&e[1]!==lead&&rankOf(e[1])>2) c.pri=7; out.push(c); });
    return out;
  }
  function nextCrash(cur){ let b=-1, bt=1e9; VIEW.rs.forEach((k,i)=>{ if(i===cur||!k.crash||crashShown.get(i)===ckey(k.crash)||(+VIEW.T||0)-k.crash.T>5) return; if(k.crash.T<bt){ bt=k.crash.T; b=i; } }); return b; }
  /* THE CEO, 2026-12-24: "when the rider gets back on his bike and starts to bike up, we don't need to see that whole process like once in a while. You don't need a special camera view for him": the shot shows the fall and the
     rider down, about 4 s, then the race again. One fall in eight (by the rider and the lap: the same on every screen) is followed until he rides off, with this same camera, 16 s at most. */
  const getUpToo=(i,c)=>c.kind==="remount"&&(seatOf(i)*73+(c.lap|0)*151)%8===0;
  /* the lens' next place, round the man where he is now (he slides 10 to 40 m: round a turn, under a bridge) */
  function manCam(k,sq,P){ const c=k.crash, l=c&&c.rD!=null?MX.Course.atD(VIEW.C,Math.max(0,c.rD),{}):null, s=l&&!l.onStart?MX.Course.wrap(VIEW.C,l.s-4.5):c&&c.s!=null?c.s:sq.cs; return crashCam(s,P||k.pos.clone().add(v3.set(0,0.3,0)),sq.sg||0,k); }   /* (P: what it must see: him, or him and his bike) */
  /* the sequence's own clock: what the director does while the crash shot is up. Returns true when it acted (the shot is changed or ends) */
  function crashSeq(){
    const sq=shot.seq, k=VIEW.rs[shot.subj], T0=+VIEW.T||0; if(!sq) return false;
    if(k&&k.crash){ if(!sq.active){ sq.active=true; sq.cs=k.crash.s!=null?k.crash.s:sq.cs; } sq.key=ckey(k.crash); sq.kind=k.crash.kind; sq.endT=null; crashShown.set(shot.subj,sq.key); if(sq.late) k.crash.seen2=true; }
    else if(sq.active&&sq.endT==null) sq.endT=T0;
    let end=false;
    /* brief 84: something big begins (a pass for the lead ...) while a fall that is not part of it is on the screen: once he is down (1.9 s) the picture goes back to the race and does not return; the replay shows the rest */
    { const M=bigNow(); if(M&&sq.active&&k&&k.crash&&MINE.get(shot.subj)!==sq.key&&!inBig(shot.subj,M)&&T0-k.crash.T>1.9&&shot.t>(sq.late?2.4:1.6)&&(M.hot||!sq.late)){ if(!sq.late) holdFall(shot.subj,rankOf(shot.subj),M.kind,true); sq.over=true; pickShot(true); return true; } }
    if(sq.active){
      if(k&&k.crash){ const t=T0-k.crash.T; sq.all=!sq.late&&!calmAuto()&&getUpToo(shot.subj,k.crash);   /* (the calm cameraman: no man on foot walking to his bike while the race goes on) */ if(k.crash.kind==="out"?(sq.look?shot.t>5.2:t>5.4&&shot.t>(sq.late?3.4:3.0)):sq.all?t>16:(t>4.2&&shot.t>(sq.late?3.8:2.4))) end=true; }   /* (out: he walks off the track; the script ends at 5.6 s) */
      else if(!k||k.gone||(T0-sq.endT>(sq.all?2.4:0.5)&&(!sq.late||shot.t>2.6))) end=true;   /* a remount: on the bike and riding off */
    } else if(shot.t>6.5) end=true;   /* the plan was dropped (a restart of the model): nothing happened */
    if(shot.t>20) end=true;
    if(calmAuto()&&(shot.t>(MINE.get(shot.subj)===sq.key?9:6.5)||shot.t>2.8&&(shot.out||0)>1.6)) end=true;   /* (the calm cameraman: the fall and the man down, then the race; a lens that has lost him for 1.6 s, its new spot tried, goes back to the race) */
    /* the fall is in view first; a second fallen rider is cut to while the first is up and away (or has ridden off): at least 4 s on each */
    const nx=nextCrash(shot.subj);
    if(nx>=0&&sq.active&&((k&&k.crash&&T0-k.crash.T>3.2&&shot.t>4)||!(k&&k.crash)||end)){ const c=crashCand(nx,0); c.reason="next fall"; setShot(c); return true; }
    /* the lens must see him: a berm or a landing that came between (he walks back to the bike) moves the spot, once in 2 s at most */
    if(!end&&shot.cam&&shot.t>1.2&&T0-sq.spotT>2.0&&k&&k.pos){ if((shot.hid||0)>0.35){ sq.spotT=T0; shot.hid=0; const nc=manCam(k,sq); if(nc&&nc.distanceTo(shot.cam)>1.5){ shot.cam=nc; camS.snap=true; sq.n++; dLog.push({T:+T0.toFixed(2),type:"crash",why:"respot",subj:seatOf(shot.subj),victim:null,story:"",reason:"blocked sight",pri:9.5}); } } }
    /* ... and the frame must hold him (a walker off the track edge, or a camera that came across from the first fallen rider): the camera moves to where it does, once in 1.5 s */
    if(!end&&shot.cam&&shot.t>1.0&&shot.out>0.7&&T0-sq.spotT>1.5&&k&&k.pos){ sq.spotT=T0; sq.n++; const nc=manCam(k,sq); if(nc&&nc.distanceTo(shot.cam)>1.5){ shot.cam=nc; camS.snap=true; shot.out=0; dLog.push({T:+T0.toFixed(2),type:"crash",why:"respot",subj:seatOf(shot.subj),victim:null,story:"",reason:"out of frame",pri:9.5}); } }
    if(end){ sq.over=true; pickShot(true); return true; }
    return false;
  }
  /* ---------------- THE ACTION LAYER (the CEO, 2026-12-20: "it should be just like the camera footage on TV, not focused on the player ... focused on action, like passes or anything that's like
     two riders battling, just like on TV") ----------------
     The director's own eyes. Four times a second the running riders are ranked by race distance and every neighbouring pair is scored by how much a TV director would want it: how close
     the two are (metres and seconds), for how long (a few seconds close = a battle), where they run (the lead, the podium, the top five), side by side, in a turn, in the air, a pass in the last
     seconds, one closing fast on the one ahead, the last laps, two rivals (brief 95 B, a small bonus). Three or more close riders in a row are a pack. The person's rider gets NO bonus (a 0.03 tie-break, and only when he is in a story
     already). ACT.list = the stories, best first; ACT.top = the best (when nothing much is going on: the best-placed pair, never the person). The shots that tell them are made in actShots(). */
  const ACT={T:-1e9,pairs:new Map(),list:[],top:null,rank:[],nRun:0};
  const pairShown=new Map(), PAIR_FRESH=20;
  const pairKey=(a,b)=>a<b?a+"/"+b:b+"/"+a;
  function actScan(){
    const T0=+VIEW.T||0, dtS=T0-ACT.T; if(dtS>=0&&dtS<0.25) return; ACT.T=T0; const dtc=dtS>0&&dtS<1?dtS:0.25;
    const rs=VIEW.rs, run=[]; for(let i=0;i<rs.length;i++){ const r=rs[i]; if(r&&!r.gone&&!r.crash&&r.pos&&(!r.onStart||r.D>6)&&!homeNow(i)) run.push(r); }   /* (the riders still on the start straight count once they are past the gate: the first seconds have their battles too) */
    ACT.nRun=run.length; ACT.rank=[]; FRONT[0]=FRONT[1]=FRONT[2]=null; lateSt=null; if(run.length<2){ ACT.list=[]; ACT.top=null; return; }
    run.sort((a,b)=>(b.D-a.D)||(a.k-b.k)); run.forEach((r,q)=>{ ACT.rank[r.k]=q; });
    const last=VIEW.lapNo>=VIEW.lenLaps-1||!!(VIEW.lapPlan&&VIEW.lapPlan.over), early=VIEW.lapNo===1&&run[0].D<((VIEW.C&&VIEW.C.hsD)||0)+60;
    const list=[], live=new Set(), rowP=[];
    for(let q=0;q<run.length-1;q++){
      const a=run[q], b=run[q+1], gap=Math.max(0,a.D-b.D), spd=Math.max(6,b.v||0), gT=gap/spd, lat=Math.abs((a.lat||0)-(b.lat||0)), key=pairKey(a.k,b.k); live.add(key);
      let p=ACT.pairs.get(key); if(!p){ p={key:key,near:0,gapPrev:gap,close:0,swap:-1e9,ahead:a.k}; ACT.pairs.set(key,p); }
      if(p.ahead!==a.k){ if(gap>1.0) p.swap=T0; p.ahead=a.k; }   /* they changed places by more than a metre: a pass */
      const near=(gap<=11&&gT<=1.05)||gap<=3.2;
      p.near=near?p.near+dtc:Math.max(0,p.near-dtc*1.6); p.close+=((p.gapPrev-gap)/dtc-p.close)*0.45; p.gapPrev=gap;   /* p.close: metres a second the one behind gains */
      const prox=clamp(1-gap/12,0,1)*0.55+clamp(1-gT/1.1,0,1)*0.45, dur=sstep(0.8,5.5,p.near),
        posw=(q===0?1:q<=1?0.93:q<=2?0.87:q<=4?0.77:q<=7?0.62:q<=11?0.46:0.3)+((a.red||b.red)?0.2:0),
        sbs=gap<4.5&&lat<3.4?1:0, kc=Math.abs((a.fr&&a.fr.k)||0), turn=sbs&&kc>1/50?1:0, air=(a.air||b.air)?1:0,
        pa2=T0-p.swap<5?1-(T0-p.swap)/5:0, cl=p.close>0.8&&gap<30?clamp(p.close/4,0,1)*clamp(1-gap/30,0,1):0;
      let sc=prox*(0.25+0.75*dur)*(0.45+0.55*posw)+0.22*sbs*prox+0.12*turn+0.1*air*prox+0.5*pa2*(0.5+0.5*posw)+0.45*cl*(0.5+0.5*posw);
      if(last) sc*=1.2; if(early) sc*=1.15;
      { const ah=SOON.pair[b.k]===a.k?SOON.soon[b.k]:SOON.pair[a.k]===b.k?SOON.soon[a.k]:1e9; if(ah<=6) sc+=(ah<=3?0.4:0.28)*(0.5+0.5*posw); }   /* (the calm cameraman: the race model says these two change places in the next seconds: the camera is there first) */
      const hot=VIEW.rivalry?VIEW.rivalry(a.seat,b.seat):0; if(hot>0&&near&&!early) sc+=0.35*hot*prox*dur;   /* brief 95 B: two rivals who really run together: a little more (0.1 for new rivals, 0.2 for big ones), never in the first bunch */
      if(sc>0.3&&(isMe(a.k)||isMe(b.k))) sc+=0.03;   /* (a tie-break, and only when he is in it) */
      const kind=pa2>0.25?(q===0?"lead-change":"pass"):(cl>0.25&&prox<0.45)?"closing":q===0?"battle-lead":"battle";
      const st={kind:kind,idx:[a.k,b.k],key:key,score:sc,q:q,gap:gap,gT:gT,near:p.near,chain:2,swapAge:T0-p.swap}; rowP.push({st:st,near:near}); list.push(st);
      if(q<3) FRONT[q]=st; if(q<10&&!lateSt&&lastLap()&&(st.swapAge<3||(gap<=3&&p.near>1.5))) lateSt=st;
    }
    ACT.pairs.forEach((p,k)=>{ if(!live.has(k)) ACT.pairs.delete(k); });
    /* a run of close pairs: three or more riders running together are a pack (the high shot's story) */
    for(let i=0;i<rowP.length;){ if(!rowP[i].near){ i++; continue; } let j=i; while(j<rowP.length&&rowP[j].near) j++; const m=j-i;
      if(m>=2){ let sum=0, ids=[]; for(let q2=i;q2<j;q2++){ rowP[q2].st.chain=m+1; sum+=rowP[q2].st.score; ids.push(rowP[q2].st.idx[0]); } ids.push(rowP[j-1].st.idx[1]);
        if(m>=3) list.push({kind:"pack",idx:ids.slice(0,6),key:"pack:"+ids[0],score:sum/m+0.03*m,q:rowP[i].st.q,gap:0,gT:0,near:0,chain:m+1,swapAge:99}); }
      i=j; }
    list.sort((a,b)=>b.score-a.score);
    ACT.list=list.slice(0,8); ACT.top=list.length?list[0]:null;
  }
  /* is rider i (an index) in the action: in a story worth a picture now, or just passed / was passed */
  function inAction(i){ for(let q=0;q<ACT.list.length;q++){ const st=ACT.list[q]; if(st.idx.indexOf(i)>=0&&(st.score>=0.3||st.swapAge<6)) return true; } return false; }
  const rankOf=i=>ACT.rank[i]!=null?ACT.rank[i]:99;
  /* ---------------- brief 84: THE RACE FIRST, THEN THE FALL ----------------
     (the CEO: "If theres a major pass or battle happening the same time someone crashes, dont focus on the crash all the time theres always instant replay", and "the focus should continue on the race itself like the
     holeshot, then cut to the crash".) BIG = what is so big at this moment that a fall somewhere else does not take the picture: the holeshot, until the leader is 3 s past turn 1, and the fight for the lead right
     after it; a change of the lead (4 s); the first two within 0.55 s or 4.5 m of each other; a pass for second or third (3 s), or two riders within 0.3 s or 3 m for it (side by side, or for the first 10 s: in a stadium third and fourth ride like that for a quarter of the race); on the last lap two riders wheel to wheel
     for any place in the first ten. The fall of the leader, or of one of the two in that story, IS the story. A fall that had to wait stands in HELD: when the story has let go (or after 9 s of a battle that only
     goes on) the picture cuts to him if he is still down, about 4 s; the fall itself is kept on a ring of its own (KEPT, at the replay) and shown as an instant replay in the next quiet moment. The voice calls every
     fall at once, whatever the picture shows (booth.js). */
  const BIG={T:-1e9,kind:"",a:-1,b:-1,hot:false,end:-1e9}, FRONT=[null,null,null], HELD=[], MINE=new Map(), CUTF=new Map(); let lateSt=null;   /* (MINE: falls that are the story; CUTF: falls the picture has left for good) */
  const finalLap=()=>{ const f=VIEW.finalLap; return f!=null?f:!!(VIEW.lapPlan&&VIEW.lapPlan.over&&VIEW.lapPlan.n>=VIEW.lapNo)||(VIEW.lenLaps>1&&VIEW.lapNo>=VIEW.lenLaps); };   /* the leader is on his last lap (the race itself says it: race3d.js; it has no lapPlan). Without it the shot of the winner coming to the line never came by itself: the picture waited for the announcer, up to 4 s after the flag */
  const lastLap=()=>VIEW.finalLap!=null?finalLap():VIEW.flag==="white"||finalLap();   /* (not by the flagger's white flag: he goes by the estimated number of laps, a timed race is mostly one to three longer) */
  function bigNow(){
    const T0=+VIEW.T||0; if(VIEW.mode!=="race"||mode!=="auto"){ BIG.kind=""; return null; }
    if(T0>=BIG.T&&T0-BIG.T<0.2) return BIG.kind?BIG:null; BIG.T=T0; actScan();
    const li=VIEW.leaderIdx(), r=li>=0?VIEW.rs[li]:null, hs=(VIEW.C&&VIEW.C.hsD)||0, F0=FRONT[0]; let k="", s=null, hot=false;
    if(r&&!VIEW.finished){ const v=Math.max(6,r.v||0);
      if(VIEW.lapNo===1&&T0<45&&r.D<hs+3*v){ k="holeshot"; s=F0; hot=true; }
      else if(F0&&F0.swapAge<4){ k="lead-change"; s=F0; hot=true; }
      else if(F0&&VIEW.lapNo===1&&T0<60&&r.D<hs+9*v&&F0.gT<0.9){ k="first-lap"; s=F0; hot=F0.gap<=2.2; }
      else if(F0&&F0.near>1&&(F0.gT<=0.55||F0.gap<=4.5)){ k="battle-lead"; s=F0; hot=F0.gap<=2.6; }
      else { for(let q=1;q<3&&!k;q++){ const f=FRONT[q]; if(!f) continue; if(f.swapAge<3){ k="pass"; s=f; hot=true; } else if(f.near>1.5&&(f.gap<=2.3||(f.near<10&&(f.gT<=0.3||f.gap<=3)))){ k="battle"; s=f; hot=f.gap<=2.0; } }
        if(!k&&lateSt){ k="last-lap"; s=lateSt; hot=true; } } }
    if(k){ BIG.kind=k; BIG.a=s?s.idx[0]:li; BIG.b=s?s.idx[1]:-1; BIG.hot=hot; } else if(BIG.kind){ BIG.kind=""; BIG.end=T0; }
    return BIG.kind?BIG:null; }
  const inBig=(i,M)=>i===M.a||i===M.b||i===VIEW.leaderIdx()||rankOf(i)===0;
  /* race3d.js: rider i goes down now (rank: his place on the tower, 0 = the leader) */
  function fell(i,rank){
    const k=VIEW.rs[i]; if(!shot||!k||!k.crash) return; STEEL.T=-1e9; steelNow();   /* (the marshal has just been put in his place: the lens must know it) */
    const M=mode==="auto"&&BIG.kind?BIG:null, rk=rank>=0?rank:rankOf(i);   /* (what was going on as he went down) */
    if(startKeeps({type:"crash",subj:i})){ if(mode==="auto") holdFall(i,rk,"start",false); return; }   /* (brief 91: the start shot stays with the leaders for the first 10 s and until the holeshot is past, whoever goes down; then his picture or the replay, as for every fall that waited) */
    if(!M||rk===0||inBig(i,M)){ if(M||rk===0) MINE.set(i,ckey(k.crash)); if(shot.type!=="crash") pickShot(true); return; }
    if(shot.type==="crash"&&shot.subj===i) return;   /* (the picture is on him already: crashSeq leaves him once he is down) */
    holdFall(i,rk,M.kind,false); if(shot.type==="chase"&&shot.why==="crash"&&shot.subj===i) pickShot(true); }   /* (the camera that waited behind him for the fall goes back to the race) */
  function holdFall(i,rk,why,cut){ const c=VIEW.rs[i].crash, key=ckey(c), T0=+VIEW.T||0; crashShown.set(i,key); if(cut) CUTF.set(i,key); const old=HELD.filter(h=>h.i===i&&h.key===key)[0]; if(old) old.cut=old.cut||!!cut; else { HELD.push({i:i,key:key,T:c.T,rank:rk,out:c.kind==="out",cut:!!cut}); if(HELD.length>6) HELD.shift(); }
    keepFall(i,c.T); dLog.push({T:+T0.toFixed(2),type:"hold",why:"crash",subj:seatOf(i),victim:null,story:why,reason:cut?"back to the race: "+why:"the race first: "+why,pri:0}); }
  /* how long a fall waits for this story (s) before the picture cuts to him, and before its replay may run: the holeshot to its end; a change of the lead and the last lap's fights as long as they are news; the first
     lap 5 s (12 s side by side), the lead 9 s (15), second and third 6 s (11). A race that is tight at the front from the gate to the flag still shows its falls */
  const waitFor=M=>M.kind==="holeshot"||M.kind==="last-lap"?1e9:M.kind==="first-lap"?(M.hot?12:5):M.kind==="battle"||M.kind==="pass"?(M.hot?11:6):M.hot?15:9;
  /* how many seconds a fallen rider will still be down (the model's hold; the view's fall begins a little before it) */
  const downFor=c=>c.kind==="out"?c.T+5.4-(+VIEW.T||0):(c.hms!=null&&isFinite(c.hms)?c.T+c.hms/1000:c.T+(c.down<1e8?c.down:4.6))-(+VIEW.T||0);
  /* the fall that waited gets its picture (true = cut): the story is over for 1.2 s, or it has had its time (waitFor) */
  /* 2026-12-26: HOW IS HE? The picture goes back once to a man who is out, 10 to 30 s after his fall, when there is something to see (the bike pushed off the track, the medics with him: r3d-after.js look) and nothing big is going on: 5 s, then the race again */
  let LKT=-1e9;
  function lateCand(i,look){ const k=VIEW.rs[i], q=crashCand(i,0); q.seq.late=true; q.seq.look=!!look; q.reason="how is he"; q.min=look?3.5:2.5; q.cam=()=>{ const P=[k.pos.clone().add(v3.set(0,0.3,0))]; if(k.bikeP&&k.bikeP.distanceTo(k.pos)<9) P.push(k.bikeP.clone().add(v3.set(0,0.5,0))); return manCam(k,q.seq,P); }; return q; }   /* (the lens stands where he is now, not where he went down) */
  function lookBack(){ const T0=+VIEW.T||0; if(T0-LKT<0.5&&T0>=LKT) return false; LKT=T0; if(!shot||bigNow()||T0-BIG.end<2||VIEW.finished||finalLap()||lastLap()||shot.t<4||shot.t<shot.min||shot.type==="gate"||shot.type==="crash"||shot.type==="line"||shot.why==="yellow") return false; const top=ACT.list[0]; if(top&&top.score>0.9) return false;
    if(calmAuto()&&shot.t<calmComfort()) return false;   /* (the calm cameraman: a late look comes at a natural cut, never back to him inside 20 s) */
    for(let i=0;i<VIEW.rs.length;i++){ const k=VIEW.rs[i], c=k.crash, S=c&&c.kind==="out"&&c.St; if(!S||!S.done||!S.look||c.seen2||S.hurt) continue; const t=T0-c.T; if(t<S.look||t>S.look+9) continue; if(calmAuto()&&MEM.seen(i,T0,CALM.ABA)) continue; const q=lateCand(i,true); q.pri=6; setShot(q); return true; }
    return false; }
  function heldTurn(){
    if(calmAuto()){ HELD.length=0; return false; }   /* (the calm cameraman: a fall the fight for the lead beat comes as a replay; no late look at a man on foot while the race goes on) */
    if(!HELD.length) return lookBack(); const T0=+VIEW.T||0, M=bigNow();
    for(let q=HELD.length-1;q>=0;q--){ const h=HELD[q], k=VIEW.rs[h.i]; if(h.cut||!k||!k.crash||ckey(k.crash)!==h.key||T0-h.T>26||downFor(k.crash)<3) HELD.splice(q,1); }   /* (on his feet in less than 3 s: no picture of him for a blink, the replay tells it) */
    if(!HELD.length) return false; let b=HELD[0]; for(let q=1;q<HELD.length;q++) if(HELD[q].rank<b.rank) b=HELD[q];
    if(M?T0-b.T<waitFor(M):T0-BIG.end<1.2) return false;
    if(lastLap()&&VIEW.C&&(()=>{ const r=VIEW.rs[VIEW.leaderIdx()]; return !r||(VIEW.C.L-(r.s||0))/Math.max(4,r.v||8)<20; })()) return false;   /* (the last 20 s are the leader's and the podium's) */
    if(shot.type==="gate"||shot.type==="crash"||shot.type==="line"||shot.t<2.0||young()||(shot.why==="holeshot"&&shot.t<shot.min)||(calmAuto()&&shot.t<shot.min&&!lastLap())) return false;
    HELD.length=0; const c=crashCand(b.i,0), k=VIEW.rs[b.i]; c.seq.late=true; c.reason="the race first, then the fall"; c.min=2.5;
    c.cam=()=>{ const P=[k.pos.clone().add(v3.set(0,0.3,0))]; if(k.bikeP) P.push(k.bikeP.clone().add(v3.set(0,0.5,0))); return manCam(k,c.seq,P); };
    setShot(c); return true; }

  /* ---------------- the story: what the picture is about ---------------- */
  const KEEP_MIN={crash:4,"lead-change":4.5,pass:4,battle:6,"battle-lead":6,bubble:6,war:8,you:5,leader:5,runaway:5,"white-flag":5,"last-lap":6,section:4,start:3,holeshot:3,yellow:5,checkered:6,podium:6};
  function idxOfSeats(seats){ const o=[]; (seats||[]).forEach(s=>{ const i=VIEW.rs.findIndex(x=>x.seat===s); if(i>=0&&o.indexOf(i)<0) o.push(i); }); return o; }
  const running=i=>{ const k=VIEW.rs[i]; return !!k&&!k.gone&&!!k.pos&&!k.onStart; };
  const ridingNow=i=>{ const k=VIEW.rs[i]; return !!k&&!k.gone&&!!k.pos&&(!k.onStart||k.D>6); };   /* (also the riders still on a long start straight, past the gate: a battle there is a story too) */
  /* the shot that tells a story: a pair (the one behind chases, the one ahead is in the frame: the hero chase, or a camera ahead on the track that sees both), a rider alone (the hero chase),
     a crash (the sequence), the line */
  const rolledOn=()=>VIEW.finished&&RPX.finT>=0&&(+VIEW.T||0)-RPX.finT>3;   /* the winner is 3 s past the line */
  /* E1: which of the named riders the voice is at now (0, 1, 2); the cut leads the name by 0.45 s */
  function stageOf(st){ if(!st.seq) return -1; const vT=st.vT!=null?st.vT:st.T0+0.35, el=(+VIEW.T||0)-vT; let k=0; for(let n=0;n<st.seq.length;n++) if(el>=st.seq[n].at-0.45) k=n; return k; }
  /* E1: the picture has gone to what the line is about (or never will): the voice may begin */
  function storyReady(lineId){ if(lineId==null||!story||story.lineId!==lineId) return true; if(mode!=="auto"||VIEW.mode!=="race"||RP) return true; if(!story.applied) return false; if(shot&&shot.story===story&&shot.t<CALM.VOICE&&(+shot.T0||0)>=story.T0-0.05) return false; return true; }   /* (the calm cameraman: the camera first, the voice a moment later) */
  function voiceStart(lineId){ if(story&&story.lineId===lineId&&story.vT==null) story.vT=+VIEW.T||0; }
  function storyShot(st){
    if(!st) return null; const rs=VIEW.rs, kind=st.kind, idx=st.idx.filter(ridingNow), lead=VIEW.leaderIdx();
    const hold=clamp(st.until-VIEW.T,3,9), base={pri:st.pri,why:"story:"+kind,story:st,reason:st.src,min:Math.min(hold,5.5),max:Math.min(hold+1.5,8.5)};   /* (a booth line can run 12 s: its picture does not: a TV shot is 4-9 s, then another look at the same story) */
    const alone=i=>{ if(i<0||!rs[i]||!rs[i].pos) return null; if(storyAlt%2===1&&running(i)&&!(calmAuto()&&shot&&isShort(shot))){ const s=mkAct(rs[i],null,"side",base); s.story=st; s.min=base.min; s.max=base.max; return s; } return Object.assign({type:"chase",subj:i},base); };   /* a rider alone: the hero chase, or a long lens beside the line when the first did not hold him */
    const pair=(i,j)=>{ const a=rs[i].D>=rs[j].D?i:j, b=a===i?j:i; if(rs[a].D-rs[b].D>=42) return alone(a); return pairShot(a,b,base,storyAlt)||alone(a); };
    if(st.seq&&!/^(start|holeshot|yellow|replay|crash|checkered|podium|you|war|section)$/.test(kind)){ const q=st.seq.filter(x=>ridingNow(x.i)); if(q.length>=2){ const a=q[0].i, b2=q[1].i; let c=null; if(Math.abs(rs[a].D-rs[b2].D)<16){ c=pair(a,b2); if(c) c.stage=-1; } else { const k=Math.min(stageOf(st),q.length-1); c=alone(q[k].i); if(c){ c.stage=k; c.story=st; } } if(c) return c; } }   /* E1: "these two" are one picture, men far apart one after the other */
    switch(kind){
      case "start": case "holeshot": case "yellow": case "replay": return null;   /* the start's wide shot, the holeshot shot and the yellow flag's shot are their own */
      case "crash": { let ci=st.idx.find(i=>rs[i]&&(rs[i].crash||rs[i].crashPlan)); if(ci==null) ci=nextCrash(-1); if(ci==null||ci<0) return null; const k=rs[ci]; if(!k.crash&&!k.crashPlan) return null; { const M=bigNow(); if((M&&!inBig(ci,M)&&!(k.crash&&MINE.get(ci)===ckey(k.crash)))||HELD.some(h=>h.i===ci)||(k.crash&&CUTF.get(ci)===ckey(k.crash))) return null; }   /* (brief 84: the voice calls it, the picture stays on the race) */
        { const x=k.crash, t=x?(+VIEW.T||0)-x.T:0; if(x&&t>5&&!(shot&&shot.type==="crash"&&shot.subj===ci)){ if(calmAuto()) return null; if(x.kind==="out"&&!(x.St&&x.St.done&&!x.seen2)) return null; if(x.kind!=="out"&&downFor(x)<3) return null; const c=lateCand(ci,x.kind==="out"); c.story=st; return c; } }   /* (2026-12-26: a cut back to him later: to where he is, once, while something happens there) */
        const c=crashCand(ci,0); c.story=st; return c; }
      case "checkered": case "podium": { if(lead<0||rs[lead].onStart) return null; const c=Object.assign({type:"line",subj:lead,cam:lineCam},base,{pri:Math.min(st.pri,8.9)}); return rolledOn()&&(shot&&shot.type==="line"?shot.bad:!clearView(c))?alone(lead)||c:c; }   /* (brief 84: the finish is the line's picture; then he rides on, behind a bridge or a jump, and the camera goes with him) */
      case "you": { /* the booth talks about the person: the picture goes to him only when he is in the action (a battle, a pass); otherwise the camera stays with what is happening (fix 7: the CEO, "not focused on the player") */
        const me=meList().filter(i=>!rs[i].crash&&running(i)); if(!me.length) return null; const q=ACT.list.filter(x=>x.idx.indexOf(me[0])>=0&&x.kind!=="pack").sort((x,y)=>y.score-x.score)[0];
        return q&&(q.score>=0.3||q.swapAge<6)?pair(q.idx[0],q.idx[1]):null; }
      case "leader": case "runaway": case "white-flag": return alone(idx.length?idx[0]:lead);
      case "war": { const w=VIEW.holdInfo&&VIEW.holdInfo.war?VIEW.holdInfo.war.filter(running):idx; const a=w[0]!=null?w[0]:idx[0]; if(a==null) return null; if(w[1]!=null) return pair(w[0],w[1]); return Object.assign({type:"chase",subj:a},base); }
      case "section": return idx.length?Object.assign({type:"track",subj:idx[0],cam:()=>goodSpot(rs[idx[0]],null,Math.max(8,rs[idx[0]].v*2.2),ROVE)||trackCam(rs[idx[0]].s+Math.max(8,rs[idx[0]].v*2.2),3.4)},base):null;
      default: {   /* a pass, a battle, a bubble fight, a new leader, the last lap: a pair if there is one */
        if(!idx.length) return lead>=0?alone(lead):null;
        if(idx.length===1) return alone(idx[0]);
        return pair(idx[0],idx[1]);
      }
    }
  }
  /* is something on that must not be cut off by a story of this rank? */
  function protectedNow(pri){
    if(!shot) return false;
    if(shot.type==="crash"&&shot.seq&&pri<9.5) return true;
    if(shot.why==="crash"&&shot.pri>=9.5&&shot.t<shot.min&&pri<9.5) return true;   /* (E2: the look at a man about to fall, the chase when the crash lens is blocked: no line takes the picture away 0.3 s before he goes down) */
    if(shot.why==="start"&&shot.t<shot.min) return true;
    if(shot.why==="tear"&&shot.t<shot.min&&pri<9.3) return true;   /* (E5: the tear-off shot plays its 3 s: no booth line cuts it) */
    if(shot.why==="holeshot"&&shot.t<shot.min&&pri<9.3) return true;   /* the holeshot shot plays its 4.5 s: no line cuts it */
    if(shot.type==="line"&&shot.pri>=9) return true;
    if(shot.story&&story&&shot.story!==story&&VIEW.T<shot.story.until&&shot.t<2.5&&shot.story.pri>=pri) return true;   /* a story is on the screen for 2.5 s before the next one cuts it */
    if(pri<9&&shot.type!=="gate"&&shot.t<(story&&story.src==="event"?2.0:story&&story.src==="booth"&&/^(crash|pass|lead-change|start|holeshot|checkered|podium)$/.test(story.kind)?2.0:story&&story.src==="booth"&&story.names?1.6:2.5)) return true;   /* (fix 7) no TV cut under 2.5 s but for a crash, a pass (2 s) or a booth line that is itself about a crash, a pass, the start or the flag (1.6 s); any other line waits for the 2.5 s: its picture is up a second late at worst */
    return false;
  }
  function applyStory(){
    const st=story; if(!st||st.applied||!shot||mode!=="auto"||VIEW.mode!=="race") return;
    if(VIEW.T>st.until){ story=null; return; }
    if(VIEW.fight&&VIEW.fight.on&&VIEW.finished) return;   /* (the fist fight after the flag owns the picture (number 11): no story cuts it) */
    if(VIEW.T<st.applyAt) return;
    let c=storyShot(st); if(!c||VIEW.lineKeep&&VIEW.lineKeep(c)){ st.applied=true; return; }   /* (the finish lens has the line and nobody rides along with the winner: r3d-finish.js) */
    const pk=x=>x.victim!=null&&x.subj>=0?pairKey(x.subj,x.victim):null, kk=pk(shot);
    const samePair=!shot.bad&&(shot.type==="act"||shot.type==="chase")&&(c.type==="act"||c.type==="chase")&&shot.t>=0.8&&(c.stage==null||c.stage<0)&&((kk&&kk===pk(c)&&(!calmAuto()||calmIn(shot.victim)))||(!kk&&pk(c)==null&&shot.subj===c.subj));   /* the picture already shows this pair (a long lens or the chase): the line keeps it, no second cut of the same two riders */
    const same=!shot.bad&&((shot.story===st&&(c.stage==null||shot.stage===c.stage))||samePair||(shot.type===c.type&&shot.subj===c.subj&&(c.victim==null||shot.victim===c.victim)&&(shot.why===c.why||c.type==="crash"))||(calmAuto()&&st.kind!=="crash"&&c.type!=="crash"&&c.type!=="line"&&st.idx.length>0&&st.idx.every(i=>seeIdx(i,false)===1)));   /* (the calm cameraman: the riders the line is about are in the picture already: no cut) */   /* (bad: the director is leaving this shot because he cannot be seen in it, brief 84: without that the line kept the very picture that had lost him) */
    if(same){ shot.story=st; st.applied=true; if(c.stage!=null) shot.stage=c.stage;
      if(calmAuto()&&shot.type==="act"&&st.kind!=="crash"&&st.idx.length){ const i0=st.idx[0]; if(i0!==shot.subj&&(shot.victim===i0||shot.victim==null&&seeIdx(i0,false)===1)){ shot.victim=shot.subj; shot.subj=i0; MEM.also(i0); } }   /* (the calm cameraman: the man the line names is in the picture: the lens keeps him in it, no cut) */   /* (E2: the shot that already shows the first man named takes the line's stage: the cut to the next name still comes) */
      if(shot.type!=="crash") shot.max=Math.max(shot.max,Math.min(shot.t+(st.until-VIEW.T)+1,samePair&&shot.type==="act"?10:calmAuto()?20:1e9)); return; }
    if(startKeeps(c)){ st.applyAt=VIEW.T+0.4; return; }   /* (brief 91 round 1: the start shot follows the front group until the holeshot is past) */
    if(young(c)){ st.applyAt=VIEW.T+Math.min(0.3,MIN_SHOT-shot.t+0.02); return; }   /* (E2: the shot on the screen has its 3.5 s first) */
    if(protectedNow(c.pri)&&!(c.stage!=null&&c.stage>0&&shot.story===st&&shot.type!=="crash"&&shot.type!=="line"&&shot.t>=1.5)){ st.applyAt=VIEW.T+0.3; return; }   /* (E1: the next name of the same line is not held back) */
    if(c.type==="crash"){ if(shot.type==="crash"&&shot.seq&&shot.seq.active) { st.applied=true; return; } }
    if(!calmOK(c)){ st.applyAt=VIEW.T+0.4; return; }   /* (the calm cameraman: the shot on the screen has its stay; the story waits for the next cut, or for its end) */
    if(!clearView(c)){ if((st.alt=(st.alt|0)+1)<3){ storyAlt++; st.applyAt=VIEW.T; return; } c=firstClear([c]); }   /* (brief 84: another look at the same story, three at most, then the chase) */
    st.applied=true; c.min=Math.min(c.min,Math.max(2.5,st.until-VIEW.T)); setShot(c);
  }
  /* CAMS.focus({seats, kind, hold | at+until}) : the booth tells the director what its line is about, at the moment the line starts (seats = the game's seats; kind = the story's kind: start, holeshot, pass,
     battle, lead-change, war, crash, yellow, you, ...; hold = seconds the picture should stay (the line's length and a short tail), or at / until in the booth's own milliseconds) */
  function focus(spec){
    if(!spec||!VIEW.rs||!VIEW.rs.length) return false;
    const seats=(spec.seats||spec.riders||[]).slice(0,4), kind=spec.kind||"line", T0=+VIEW.T||0;
    if(spec.any&&calmAuto()&&shot&&!shot.bad){ dLog.push({T:+T0.toFixed(2),type:"focus",why:kind,subj:seats[0]!=null?seats[0]:-1,victim:null,story:kind,reason:"the standings: said over any picture, the shot stays",pri:0}); return true; }   /* (the calm cameraman, r3d-calm.js) */
    /* (fix 7) the booth talks about the person (his place, his lap): the picture follows only when he is really in the action; the camera is not his, it is the race's */
    if(kind==="you"){ actScan(); const mi=idxOfSeats(seats)[0]; if(mi==null||!inAction(mi)){ dLog.push({T:+T0.toFixed(2),type:"focus",why:kind,subj:seats[0]!=null?seats[0]:-1,victim:null,story:kind,reason:"booth line about him: he is not in the action, the picture stays",pri:0}); return true; } }
    let hold=spec.hold!=null?+spec.hold:(spec.until!=null&&spec.at!=null?(spec.until-spec.at)/1000-1.6:4);
    if(!(hold>0)) hold=4;
    const st={kind:kind,seats:seats,idx:idxOfSeats(seats),src:"booth",pri:8.8,T0:T0,until:T0+clamp(Math.max(hold,KEEP_MIN[kind]||3.5),3,16),id:++storyId,applied:false,applyAt:T0};
    /* E1 (v131): the line's own id, and the riders it names with the second (from the voice's start) each name is heard: a line about two men that are far apart goes to the first, then to the second as he is named; two close men are one picture */
    st.lineId=spec.lineId!=null?spec.lineId:null; st.vT=null; if(Array.isArray(spec.names)&&spec.names.length>=2){ const sq=[]; spec.names.forEach(n=>{ const i=idxOfSeats([n.s])[0]; if(i!=null&&!sq.some(x=>x.i===i)) sq.push({i:i,s:n.s,at:+n.at||0}); }); if(sq.length>=2) st.seq=sq.slice(0,3); }
    st.names=Array.isArray(spec.names)&&spec.names.length?spec.names:null;
    if(spec.want){ st.src="want"; st.pri=8.6; if(story&&!story.applied&&VIEW.T<story.until&&story.src!=="want") return true; if(st.idx.length&&st.idx.every(i=>seeIdx(i,false)===1)) return true; }   /* (the calm cameraman: a line that waits for its picture asks for it; a line on the air keeps its own story) */
    lastBoothT=T0; story=st; storyAlt=0;
    dLog.push({T:+T0.toFixed(2),type:"focus",why:kind,subj:seats[0]!=null?seats[0]:-1,victim:seats[1]!=null?seats[1]:null,story:kind,reason:"booth line",pri:8.8});
    if(mode==="auto"&&VIEW.mode==="race") applyStory();
    return true;
  }
  /* the director's own eyes (no line needed): a new leader, a pass in the first eight or by / of the person's rider or the red plate, the person's or red plate's move; scanned 4 times a second */
  function scanEvents(){
    if(VIEW.finished){ ordPrev=null; return; }   /* (number 13: when the first man home rides off, the next one is no new leader) */
    const rs=VIEW.rs, T0=+VIEW.T||0; if(T0-evT<0.25) return; evT=T0;
    const run=rs.filter((x,i)=>!x.gone&&!x.crash&&!x.onStart&&x.pos&&!homeNow(i)); if(run.length<2){ ordPrev=null; return; }   /* (number 13: a man who rolls home is not passed) */
    const ord=run.slice().sort((a,b)=>(b.D-a.D)||(a.k-b.k)), rank={}; ord.forEach((x,q)=>{ rank[x.k]=q; });
    if(!ordPrev||T0<8){ ordPrev=rank; leadPrev=ord[0].k; return; }
    let ev=null; const pend=evPend;
    for(let q=0;q<ord.length-1&&q<12&&!ev;q++){ const x=ord[q], y=ord[q+1];
      if(ordPrev[x.k]!=null&&ordPrev[y.k]!=null&&ordPrev[x.k]>ordPrev[y.k]&&x.D-y.D<1.2){   /* they have swapped but are still wheel to wheel: the pass is judged once they are a metre and more apart (up to 3 s: the order they had stays until then) */
        if(!(pend[x.k]>0)) pend[x.k]=T0; if(!(pend[y.k]>0)) pend[y.k]=T0; continue; }
      if(x.D-y.D<1.2) continue;   /* a clear pass: x is a metre and more ahead of y */
      if(ordPrev[x.k]!=null&&ordPrev[y.k]!=null&&ordPrev[x.k]>ordPrev[y.k]){   /* x was behind y */
        const red=x.red||y.red, key=Math.min(x.k,y.k)+"/"+Math.max(x.k,y.k), pr=ACT.pairs.get(key), fought=!!pr&&pr.near>2.5;   /* (a pass is the TV's moment in the first nine places, or further back when the two had been fighting; the person gets no say in it) */
        if(q>=9&&!red&&!fought) { ordPrev[x.k]=rank[x.k]; ordPrev[y.k]=rank[y.k]; continue; }
        if(T0-(evDeb[key]||-1e9)<(q<=4?10:20)||T0-lastEvT<(q<=4?3.5:7)){   /* (the audit: a pass among the first five is shown, not swallowed by the shuffle rule) */ ordPrev[x.k]=rank[x.k]; ordPrev[y.k]=rank[y.k]; continue; }   /* (one pair once in 20 s, any pass at most every 7 s: the TV shows the pass, not the shuffle of a pack) */
        delete pend[x.k]; delete pend[y.k]; evDeb[key]=T0; lastEvT=T0; ev={kind:q===0?"lead-change":"pass",idx:[x.k,y.k],pri:8.0+(q<=2?0.15:0)+(red?0.15:0),hold:q===0?6:4.5}; ordPrev[x.k]=rank[x.k]; ordPrev[y.k]=rank[y.k]; } }
    ord.forEach(x=>{ if(pend[x.k]>0&&T0-pend[x.k]<3) return; delete pend[x.k]; ordPrev[x.k]=rank[x.k]; });
    /* a pass cuts in on a booth line that is only talk (the leader, the section, a battle elsewhere) once the picture has been up 3 s; a line about a crash, the start, the flag, or a pass itself keeps its picture */
    const bs=story&&T0<story.until&&story.src==="booth"?story:null;
    if(!ev||(T0-lastBoothT<2.5&&!(calmAuto()&&ev.kind==="lead-change"))||(bs&&(ev.kind!=="lead-change"||/^(crash|start|holeshot|yellow|checkered|podium|pass|lead-change)$/.test(bs.kind)||!shot||shot.t<3))) return;   /* (E1: a line on the air owns the picture: only a new leader cuts in) */
    const st={kind:ev.kind,seats:ev.idx.map(seatOf),idx:ev.idx,src:"event",pri:ev.pri,T0:T0,until:T0+ev.hold,id:++storyId,applied:false,applyAt:T0};
    story=st; storyAlt=0; dLog.push({T:+T0.toFixed(2),type:"event",why:ev.kind,subj:st.seats[0],victim:st.seats[1],story:ev.kind,reason:"scan",pri:ev.pri});
    applyStory();
  }
  /* ---------------- the TV shots of a story ---------------- */
  /* holds (min, max seconds) by look: a TV shot of a battle stays 4-9 s, a jump or a turn a little less (cut on the action: the jump's landing, the exit of the turn) */
  const HOLD={side:[5.8,9.5],ahead:[5.8,9.4],behind:[6.0,9.8],turn:[5.0,8.8],jump:[4.6,8.0]};
  /* the shot of a pair in one look (a = the rider ahead = the subject, b = the one behind, in the frame with him): side = a trackside long lens beside the line, a little ahead of the pair; ahead = the
     same from further on (the pair rides toward it, the lens longer); turn = at the corner's berm (cornerCam); jump = at the jump or the whoops (featCam); behind = a camera bike following them */
  function mkAct(a,b,style,o){
    o=o||{}; const v=Math.max(7,a.v||0), s0=a.s||0, h=HOLD[style]||HOLD.side;
    const spec={type:"act",style:style,subj:a.k,victim:b?b.k:null,min:h[0],max:h[1],pri:o.pri!=null?o.pri:4,why:o.why||"act",reason:o.reason||"action",score:o.score||0};
    if(o.extra) spec.extra=o.extra;
    if(style==="side") spec.cam=()=>goodSpot(a,b,Math.max(9,v*2.3),SIDE)||trackCam(s0+Math.max(9,v*2.5),2.2,[11,14,18,24],4.5,6,1.0);   /* (brief 60: the trackside crew closer and lower, 11-24 m from the lane edge (was 16-34 m) and 2.2 m up (was 3.0): the riders sweep past the lens, the pan has to keep up) */
    else if(style==="ahead") spec.cam=()=>goodSpot(a,b,Math.max(14,v*3.8),AHD)||trackCam(s0+Math.max(14,v*4.4),2.6,[14,18,24,32],4.5,7,1.0);   /* (brief 60: ahead of him, 14-32 m out (was 22-44) and 2.6 m up (was 3.6): he grows in the lens and goes past) */
    else if(style==="turn"&&o.corner){ spec.corner=o.corner; spec.cam=()=>goodSpot(a,b,MX.Course.wrap(VIEW.C,o.corner.sa-2-s0),TURN)||trackCam(o.corner.sa-2,2.0,[10,13,18,24],4.5,5.5,1.0); }   /* (the lens at the apex, 10-24 m out (brief 60; was 15-33 m), pans with the pair through the turn) */
    else if(style==="jump"&&o.feat){ spec.feat=o.feat; spec.cam=()=>{ const c=featCam(o.feat); if(c){ steelNow(); wayOf(a,JUMP.T,WA); const V=viewFrom(c.x,c.y,c.z,false); if(V.v>=0.85&&V.a>=0.8&&V.w<PANW+0.4) return c; } return goodSpot(a,b,MX.Course.wrap(VIEW.C,(o.feat.lip!=null?o.feat.lip:o.feat.from)-s0),JUMP)||c; }; }
    return spec;
  }
  /* the looks a pair can have now and how well each fits (added to the story's priority): a turn or a jump coming up for them is the TV's favourite spot; a long lens beside the line is the
     everyday shot; the camera bike behind them suits a pair with a gap between; the same look twice in a row is worse (no roulette: the choice is the numbers, never a die) */
  function styleFits(a,b,st){
    const v=Math.max(7,a.v||0), gapm=a.D-b.D, st0=a.onStart||b.onStart||gapm>16, out=st0?[]:[{style:"side",fit:0},{style:"ahead",fit:-0.15}];   /* (on the start straight: only the camera bike behind them, and the chase) */
    if(gapm<=9) out.push({style:"behind",fit:st0?0.4:gapm>=2.5?0.15:-0.6});   /* (brief 84: further apart the one in front is a speck from behind: the chase) */
    const nc=st0?null:nextCorner(a.s||0), nf=st0?null:nextFeat(a.s||0);
    if(nc&&cornerCam(nc.c)){ const tt=nc.d/v; if(tt<3.4&&tt>0.6) out.push({style:"turn",corner:nc.c,fit:cornLog.slice(-3).indexOf(nc.c.sa)>=0?-1.0:0.95}); }
    if(nf){ const tt=nf.d/v; if(tt<3.0&&tt>0.3) out.push({style:"jump",feat:nf.f,fit:(featLog.slice(-2).indexOf(nf.f.from)>=0?-1.0:0.4)+(nf.f.big?0.4:0)}); }
    if((gapm>=2.5&&gapm<=22)||!out.length) out.push({style:"chase",fit:-0.1});   /* (brief 60: the hero chase was a -0.6 last choice: it is the look where the dirt streams under the lens fastest) */
    out.forEach(f=>{ if(styleLog.length&&f.style===styleLog[styleLog.length-1]) f.fit-=0.9; else if(styleLog.length>1&&f.style===styleLog[styleLog.length-2]) f.fit-=0.4; });
    return out;
  }
  /* the shots that tell one story (best first from ACT.list: ix = its place there) into L */
  function actShots(st,ix,L){
    const rs=VIEW.rs, T0=+VIEW.T||0;
    if(st.kind==="pack"){ const m=st.idx.map(i=>rs[i]).filter(x=>x&&x.pos&&!x.gone); if(m.length<3) return;
      if(T0-lastBlimpT<45) return;   /* the high shot is a once-in-a-while look: not twice within 45 s */
      L.push(Object.assign({type:"bcast",subj:m[0].k,style:"blimp",pri:3.2+3.0*Math.min(1.4,st.score)-0.3-ix*0.15,min:4.8,max:7.2,why:"pack",reason:"pack of "+m.length,score:st.score},crane(m[0]))); return; }
    const a=rs[st.idx[0]], b=rs[st.idx[1]]; if(!a||!b||!a.pos||!b.pos) return;
    const fresh=pairShown.has(st.key)?T0-pairShown.get(st.key):1e9; let base=3.2+3.0*Math.min(1.4,st.score)-ix*0.15;
    if(fresh<PAIR_FRESH&&st.kind!=="pass"&&st.kind!=="lead-change") base-=2.2*(1-fresh/PAIR_FRESH)+0.8;   /* no ping-pong: not back to the pair just shown unless something new (a pass) happened */
    styleFits(a,b,st).forEach(f=>{ const o={pri:base+f.fit,why:st.kind,reason:"action "+st.score.toFixed(2),score:st.score,corner:f.corner,feat:f.feat};
      if(f.style==="chase") L.push({type:"chase",subj:b.k,victim:a.k,pri:o.pri,min:4.6,max:8.4,why:st.kind,reason:o.reason,score:st.score});
      else L.push(mkAct(a,b,f.style,o)); });
  }
  /* a booth line's pair as a shot: the look follows the story's variant (the first look, then the others when the subject leaves the frame), the best-fitting first */
  function pairShot(fi,bi,base,variant){
    const rs=VIEW.rs, a=rs[fi], b=rs[bi]; if(!a||!b||!a.pos||!b.pos) return null;
    const fits=styleFits(a,b,null).filter(f=>f.style!=="chase").sort((x,y)=>y.fit-x.fit); let f=fits[variant%fits.length]; if(f&&f.style!=="behind"&&calmAuto()&&shot&&isShort(shot)) f=fits.find(x=>x.style==="behind")||null;   /* (calm: after a short look, the camera bike or the chase) */
    if(!f) return Object.assign({type:"chase",subj:bi,victim:fi},base);
    const o=Object.assign({},base,{pri:base.pri,why:base.why,reason:base.reason,corner:f.corner,feat:f.feat});
    const s=mkAct(a,b,f.style,o); s.story=base.story; s.min=Math.min(base.min,8); s.max=Math.min(base.max,8.5); return s;
  }
  /* brief 91 round 1: while the start shot follows the front of the pack (until the holeshot is past), a fall or a fight BEHIND the front group does not take the picture away from the leaders: it is the
     instant replay's, later. A fall inside the front group (within 24 m of the leader) still cuts in. */
  function startKeeps(c){ if(!shot||shot.why!=="start"||VIEW.mode!=="race") return false;
    if((+VIEW.T||0)<10.2) return true;   /* (the first 10 s: a fall goes to the instant replay, a booth line (a battle, a pass) waits: the leader stays in the picture, with the announcers On as well) */
    const li=VIEW.leaderIdx(), r0=li>=0?VIEW.rs[li]:null, v=c.subj!=null&&c.subj>=0?VIEW.rs[c.subj]:null;
    if(c.type==="crash") return !!(r0&&v&&v.D<r0.D-24);   /* (later only a fall behind the front group waits) */
    return !!(r0&&VIEW.lapNo<=1&&shot.t<40&&r0.D<VIEW.C.hsD+14); }   /* (and until the leader has been through the holeshot line and 14 m on, whatever the booth says) */
  /* ================ NUMBER 13: THE RIDE HOME (the user, 2026-12-23: "When the race is over, the riders need to exit like in real life") ================
     After the finish show the picture belongs to the men who come home, as long as nobody still racing has a real fight on (then number 6's rules: his fight, and the line when it comes home):
       ride   a lens rides before two or three of them and looks back: their faces, the waving hands, the stands; once the winner on his lap of honour
       gate   at the way out (r3d-exitgate.js: its lenses, off the track and in sight of the way): they come past the marshal and go in, one after the other; from beside the mouth, from its other side (their faces), from a crane
       calm   the last one is gone: one high quiet look at the empty track and the way out, no more cuts, whatever is laid over it
     The candidates stand in the same list as every other shot (candidates()); who, where and when is read from VIEW.exit (r3d-exit.js) only. A camera a person chose himself stays his until everybody is gone. Nothing is allocated per frame. */
  const homeNow=i=>{ if(!VIEW.finished) return false; const X=VIEW.exit; return !!(X&&X.on&&X.st(i)>0)||i===VIEW.leaderIdx(); };
  const XS={roll:0,way:0,at:0,race:0,eta:1e9,next:-1,tg:0,tq:0,uT:-1e9,hon:false,gi:0,last:"",eT:-1e9,lT:-1e9,t0:-1e9}, XF={i:-1,j:-1,tl:99,gap:99};
  const gateM=E=>E.kind==="tunnel"?E.L-6:(E.gate.i||0)*0.5;
  function exitScan(){
    const X=VIEW.exit, rs=VIEW.rs, C=VIEW.C, E=X?X.place:null; XS.roll=XS.way=XS.at=XS.race=0; XS.eta=1e9; XS.next=-1; XF.i=XF.j=-1; XF.tl=99; XF.gap=99; if(!X) return; const past=E?gateM(E)+(E.kind==="tunnel"?3.5:15):0;
    for(let i=0;i<rs.length;i++){ const r=rs[i], s=X.st(i); if(s===1) XS.roll++; else if(s===2){ XS.way++; if(X.m(i)<past) XS.at++; } else if(s===0&&!r.gone&&r.pos&&!(r.crash&&r.crash.kind==="out")&&!(VIEW.finished&&i===VIEW.leaderIdx())){ XS.race++; if(r.crash||r.onStart) continue;
        for(let q=0;q<i;q++){ const o=rs[q]; if(X.st(q)||o.gone||o.crash||!o.pos||o.onStart) continue; const a=r.D>=o.D?i:q, b=a===i?q:i, gap=Math.abs(r.D-o.D); if(gap>9||gap/Math.max(6,rs[b].v||0)>0.8) continue; const tl=(C.L-(rs[a].s||0))/Math.max(5,rs[a].v||0); if(tl<XF.tl){ XF.tl=tl; XF.i=a; XF.j=b; XF.gap=gap; } } } }
    if(E){ const n=X.next(); if(n>=0&&rs[n]&&!rs[n].gone){ const d=X.st(n)===2?gateM(E)-X.m(n):MX.Course.wrap(C,E.s-(rs[n].s||0))+gateM(E); XS.next=n; XS.eta=Math.max(0,d)/Math.max(2.5,rs[n].v||0); } } }
  /* the man the riding lens goes before: nobody in the lens' place in front of him, one or two behind him, road enough before he turns off; the winner once */
  function homeGroup(hon){ const X=VIEW.exit, rs=VIEW.rs, C=VIEW.C, E=X.place, li=VIEW.leaderIdx(); let best=-1, bs=0;
    for(let i=0;i<rs.length;i++){ const r=rs[i]; if(X.st(i)!==1||r.gone||!r.pos||r.air||(i===li)!==!!hon) continue; const room=E&&!hon?MX.Course.wrap(C,E.s-(r.s||0)):99; if(room<(hon?0:27)||X.u(i)<1.8) continue; let ah=0, be=0;
      for(let q=0;q<rs.length;q++){ if(q===i||rs[q].gone||!rs[q].pos) continue; let d=(rs[q].s||0)-(r.s||0); d-=C.L*Math.round(d/C.L); if(d>0&&d<10&&Math.abs((rs[q].lat||0)-(r.lat||0))<3.6) ah++; else if(d<=0&&d>-17&&X.st(q)===1) be++; }
      const sc=1+Math.min(2,be)*0.9-ah*1.6+(room>60?0.6:0)+((VIEW.st[i]&&VIEW.st[i].ges&&VIEW.st[i].ges.k)?0.5:0); if(sc>bs){ bs=sc; best=i; } } return best; }
  function exitCands(L,urgent){
    { const F=VIEW.fight; if(F&&F.on){ L.push({type:"show",style:"fight",subj:-1,pri:VIEW.finished?40:9.3,min:3,max:90,rig:rigFight,why:"exit",reason:"a fight",free:true}); if(VIEW.finished) return; } }   /* (number 11: two riders have it out: nothing else is shown until security has led them away) */
    const X=VIEW.exit; if(!VIEW.finished||VIEW.show||!X||!X.on||motion()==="off") return; exitScan(); const E=X.place, T=+VIEW.T||0, hot=XF.i>=0&&XF.gap<=5&&ACT.top&&ACT.top.score>=0.75; if(XS.t0<0) XS.t0=T; const want=sstep(4,10,T-Math.max(XS.eT,XS.t0)), cut=hot?1.7*(1-want):0;   /* (want: how long nobody who goes home has been in the picture: with 40 riders somebody is always in a fight) */
    if(XF.i>=0&&XF.tl<3.4&&XF.tl>0.25&&T-XS.lT>(XF.gap<2.2?9:15)&&!(shot&&shot.why==="exit"&&shot.t<4.4)) L.push({type:"line",subj:XF.i,pri:8.6,min:XF.tl+0.9,max:XF.tl+2.4,cam:lineCam,why:"home",reason:"a fight to the line",free:true});
    if(XS.race>0) return;   /* (the CEO, 2026-12-26: nobody rides along with the men who are home while others still come to the line) */
    if(urgent&&shot&&(shot.why==="exit"||shot.why==="rolling"||shot.why==="honour")) return;   /* (a look at the men who go home runs to its own end) */
    if(E&&E.lenses&&E.lenses.length&&(XS.at>0||XS.eta<3.3)) for(let q=0;q<E.lenses.length;q++) L.push({type:"show",style:"gate"+q,subj:XS.next,li:q,pri:(XS.gi===0?[6.75,5.4,5.2][q]:q===XS.gi%E.lenses.length?(XS.last==="g"?5.7:6.2):5.0)-cut+1.8*want,min:5,max:E.lenses[q].k===2?7.5:9.5,cam:()=>new THREE.Vector3(E.lenses[q].x,E.lenses[q].y,E.lenses[q].z),rig:rigExit,why:"exit",reason:"the way out",free:true,xw:true});
    const h=homeGroup(true), g=homeGroup(false), rp=(XS.last==="g"?6.2:5.3)+1.2*want; if(h>=0&&!XS.hon) L.push({type:"show",style:"honour",subj:h,pri:rp+0.05-cut,min:4.6,max:7,rig:rigHome,why:"exit",reason:"the lap of honour",free:true});
    if(h>=0&&XS.hon&&XS.race+XS.way===0&&XS.roll<=1){ const r=VIEW.rs[h]; ["side","ahead","turn"].forEach((sty,q)=>{ let co=null; if(sty==="turn"){ const nc=nextCorner(r.s||0); if(!nc||nc.d<14||nc.d>46) return; co=nc.c; } const c=mkAct(r,null,sty,{pri:4.9-q*0.1,why:"honour",reason:"the lap of honour",corner:co}); if(c) L.push(c); }); }   /* (he is the last one out there: from beside the track too) */
    if(g>=0&&!urgent){ const r=VIEW.rs[g]; ["side","ahead","turn"].forEach((sty,q)=>{ let co=null; if(sty==="turn"){ const nc=nextCorner(r.s||0); if(!nc||nc.d<12||nc.d>40) return; co=nc.c; } const c=mkAct(r,null,sty,{pri:4.9-q*0.1-cut,why:"rolling",reason:"rolling home",corner:co}); if(c) L.push(c); }); }   /* (a long way to the pits: from beside the track too) */
    if(g>=0) L.push({type:"show",style:"ride",subj:g,pri:rp-cut,min:4.8,max:7.6,rig:rigHome,why:"exit",reason:"rolling home",free:true}); else if(h>=0&&XS.hon) L.push({type:"show",style:"honour",subj:h,pri:(XS.race+XS.way===0&&XS.roll<=1?6.0:4.4)-cut,min:4.6,max:8,rig:rigHome,why:"exit",reason:"the lap of honour",free:true}); }
  function homeHolds(){ const X=VIEW.exit, i=shot.subj, r=i>=0?VIEW.rs[i]:null; return !!(r&&X&&X.st(i)===1&&(r.v||0)>2.2); }
  /* everybody is gone: the calm look (1.3 s after the last one). true = nothing else is asked for any more */
  function exitCalm(dt){ const X=VIEW.exit; if(!VIEW.finished||VIEW.show||!X||!X.on||VIEW.fight&&VIEW.fight.on) return false;   /* (a fist fight still on: the picture is its) */ if(shot.why==="calm") return true; if((XS.tq=(XS.tq||0)+Math.max(0,dt))>0.2){ XS.tq=0; exitScan(); } if(XS.roll+XS.way+XS.race>0){ XS.tg=0; return false; } XS.tg+=Math.max(0,dt); if(XS.tg<1.3) return true;
    setShot({type:"show",style:"calm",subj:-1,pri:99,min:1e9,max:1e9,rig:rigCalm,cam:()=>calmSpot(),why:"calm",reason:"everybody is gone",free:true,xw:true}); return true; }
  const calmV=new THREE.Vector3(), calmT=new THREE.Vector3();
  function calmSpot(){ const C=VIEW.C, E=VIEW.exit&&VIEW.exit.place, F=C.layout.floor, f=MX.Course.frame(C,0,tmpO), st=C.kind==="stadium", g=E?E.gate:{x:f.x,z:f.z,y:f.y||0,th:f.th+PI/2}, c=Math.cos(g.th), s=Math.sin(g.th); let best=null, bs=-1e9;
    for(const b of [16,-16,26,-26,6,-6]) for(const a of st?[-36,-30,-44]:[-40,-52,-32]) for(const h of st?[12,16]:[13,18]){ const x=g.x+c*a-s*b, z=g.z+s*a+c*b; if(st&&F&&(x<F[0]-20||x>F[1]+20||z<F[2]-20||z>F[3]+20)) continue; const y=Math.max(topAt(x,z),dirtTop(x,z),st?-0.16:-1e9)+h; tv2.set(x,y,z); tv4.set(g.x-c*2,g.y+1.4,g.z-s*2); const v=(sees(tv2,tv4,0.2)?3:0)-Math.abs(Math.abs(b)-16)*0.03-Math.abs(h-(st?12:13))*0.06; if(v>bs){ bs=v; best=calmV.set(x,y,z); } }
    calmT.set(g.x-c*(st?9:-2),g.y+0.8,g.z-s*(st?9:-2)); return best.clone(); }  function candidates(urgent){
    const L=[], lead=VIEW.leaderIdx(); if(lead<0) return L;
    const rs=VIEW.rs, r=rs[lead];
    if(VIEW.lapNo===1&&r.D<VIEW.C.hsD&&VIEW.C.hsD-r.D<62&&!holeShown&&!(shot&&shot.type==="turn1")) L.push({type:"turn1",subj:lead,pri:9.2,min:4.5,max:8,cam:turn1Cam,why:"holeshot",reason:"holeshot"});   /* the holeshot: never missed */
    crashCands().forEach(c=>L.push(c));   /* a rider going down or down: the whole sequence (see crashSeq) */
    if(!urgent||Math.abs((+VIEW.T||0)-XS.uT)>=0.2){ if(urgent) XS.uT=+VIEW.T||0; exitCands(L,urgent); }   /* (number 13: after the finish show, the men who ride home; asked five times a second for a cut-in) */
    if(HELD.length&&BIG.kind&&BIG.kind!=="holeshot"&&BIG.b>=0&&!(shot&&shot.victim!=null&&pairKey(shot.subj,shot.victim)===pairKey(BIG.a,BIG.b))) actShots({kind:BIG.kind,idx:[BIG.a,BIG.b],key:pairKey(BIG.a,BIG.b),score:1.3,gap:0,swapAge:0,chain:2},0,L);   /* (brief 84) */
    if(!r.onStart){ const toLine=VIEW.C.L-r.s, tl=toLine/Math.max(4,r.v), over=!VIEW.finished&&finalLap(), tw=over?VIEW.C.Tlap-MX.Course.tAt(VIEW.C,r.s):tl;   /* (tw: the winner is 3.6 s away by the course's own clock; his speed of the moment said 3.4 s when it was 5 to 7) */
      if(!(over&&VIEW.finale)&&tw<(over?3.6:3.4)&&!(over&&tw>1.2&&!lineSees(r,tw))&&(over||VIEW.lapNo===VIEW.lenLaps-1||VIEW.lapNo%3===0)) L.push({type:"line",subj:lead,pri:over?10.8:VIEW.lapNo===VIEW.lenLaps-1?7:4,min:3.2,max:over?7:5,cam:lineCam}); }   /* (VIEW.finale, number 12: the winner's crossing belongs to the finish show: r3d-finish.js) */
    if(story&&VIEW.T<story.until){ const c=storyShot(story); if(c&&c.type!=="crash") L.push(c); }
    /* the yellow lap: once, the first rider (in running order) about to ride through the yellow section, with the marshal in the frame */
    if(VIEW.yellow&&VIEW.yellow.lap===VIEW.lapNo&&!VIEW.yellow.shown){ const ys=VIEW.yellow.s; let yi=-1;
      rs.map((k,i)=>i).filter(i=>!rs[i].gone&&!rs[i].crash&&!rs[i].onStart).sort((a,b)=>rs[b].D-rs[a].D).some(i=>{ const k=rs[i], d=MX.Course.wrap(VIEW.C,ys-k.s); if(d>4&&d<Math.max(12,k.v*1.9)&&d<32){ yi=i; return true; } return false; });   /* (brief 84: from the flag itself, where the lens looks: the zone may begin 50 m before it, and the marshal waved at nobody) */   /* (milestone 2, QD motion #6: it cut in 4.5 s out and filmed an empty corner for up to 6 s: now about 1.8 s out, the first rider within 30 m) */
      if(yi>=0) L.push({type:"track",subj:yi,pri:6.5,min:4.5,max:7,cam:()=>yellowCam(ys),why:"yellow"}); }
    if(urgent) return lineOK(L);
    /* THE ACTION (fix 7): what the field is doing decides, not who the person is. The best stories of the moment (battles, passes, a rider closing in, a pack), each with the looks that fit it */
    actScan(); ACT.list.slice(0,4).forEach((st,ix)=>actShots(st,ix,L)); { const q=VIEW.dir&&VIEW.dir.late(ACT); if(q) actShots(q,0,L); }   /* (number 38: the fight for the transfer spot, or with a person in it, once in the last lap and a half) */
    /* a card war on the table: the two riders at war are the story (their picture lasts while the cards wait) */
    if(VIEW.holdInfo&&VIEW.holdInfo.war){ const w=VIEW.holdInfo.war.map(j=>rs[j]).filter(x=>x&&!x.gone&&!x.onStart&&x.pos&&!x.crash);
      if(w.length>=2){ const a=w[0].D>=w[1].D?w[0]:w[1], b=a===w[0]?w[1]:w[0]; if(a.D-b.D<42) actShots({kind:"war",idx:[a.k,b.k],key:pairKey(a.k,b.k),score:0.65,gap:a.D-b.D,swapAge:99,chain:2},0,L); }
      else if(w.length===1) L.push({type:"chase",subj:w[0].k,pri:4.4,min:4,max:9,why:"war"}); }
    /* a wide establishing shot of the whole night: once a lap, in a quiet moment (high over the pack, not round any one rider) */
    if((lapWide!==VIEW.lapNo||(calmAuto()&&MEM.sinceWide()>=3&&(+VIEW.T||0)-lastBlimpT>24))&&!r.onStart&&(VIEW.lapNo>1||r.D>VIEW.C.hsD+20)&&VIEW.C.kind!==undefined&&motion()!=="off"&&(+VIEW.T||0)-lastBlimpT>12){ const hg=VIEW.finished&&VIEW.exit&&VIEW.exit.on?homeGroup(false):-1, t0=ACT.top&&rs[ACT.top.idx[0]]?ACT.top.idx[0]:hg>=0?hg:lead; L.push(Object.assign({type:"bcast",subj:t0,style:"blimp",pri:5.2,min:4.8,max:7.2,why:"wide",reason:"once a lap"},crane(rs[t0]))); }
    /* the leader alone from his own eyes now and then (a clear track ahead of him and nobody on his tail), and the chase on him: the last choices, for a quiet moment */
    if(!r.onStart){ if(onbCool<=0&&VIEW.C.kind==="stadium"&&!(VIEW.finished&&VIEW.exit&&VIEW.exit.on)&&packAround(lead,3.5)===0&&motion()!=="off"&&(!calmAuto()||roadAhead(lead))) L.push({type:"onboard",subj:lead,pri:4.6,min:3.6,max:5.4,why:"leader",reason:"leader's eyes"});
      const rsd=r.s+Math.max(8,r.v*2.2); L.push({type:"track",subj:lead,pri:2.1,min:4,max:8,cam:()=>goodSpot(r,null,Math.max(8,r.v*2.2),ROVE)||trackCam(rsd,3.4),why:"roving"}); }
    L.push({type:"chase",subj:lead,pri:2.9,min:5,max:9,why:"lead"});   /* (brief 60: pri 2 -> 2.9) */
    if(!r.onStart&&r.pos){ ["side","ahead"].forEach((sty,ix)=>{ const c=mkAct(r,null,sty,{pri:2.1-ix*0.05,why:"lead",reason:"leader alone"}); if(styleLog.length&&styleLog[styleLog.length-1]===sty) c.pri-=0.9; else if(styleLog.length>1&&styleLog[styleLog.length-2]===sty) c.pri-=0.4; L.push(c); }); }   /* (the leader alone: a long lens beside the line, or ahead of him, as often as the chase: no 20 s of one camera) */
    /* never an empty track: a chase with nobody near it is the last choice; nor a chase with riders right behind the subject (the lens would sit among them) */
    L.forEach(c=>{ if(c.pri>=9||c.story||c.type==="wide"||c.type==="bcast"||c.type==="crash"||c.type==="act"||c.free) return; const n=packAround(c.subj,c.type==="chase"?34:22); if(n===0) c.pri-=2.2; else if(n===1) c.pri-=0.5;
      if(c.type==="chase"){ const q=rs[c.subj]; let f=0; if(q) rs.forEach((o,i)=>{ if(i===c.subj||o.gone||!o.pos) return; const dd=q.D-o.D; if(dd>0&&dd<5&&Math.abs(o.lat-q.lat)<2.4) f++; }); if(f>=1) c.pri-=(c.wide?1.2:0.45)+(c.wide?0.7:0.3)*Math.min(2,f-1); } });   /* (milestone 2: the hero chase lifts or swaps sides over a rider behind its subject) */
    return lineOK(L);
  }
  const lineOK=L=>{ if(VIEW.lineKeep) for(let q=L.length-1;q>=0;q--) if(VIEW.lineKeep(L[q])) L.splice(q,1); return L; };   /* (the finish lens has the line and nobody rides along with the winner: r3d-finish.js) */
  /* the shot a preset holds: the person's rider (or the leader), never cutting; the broadcast keeps cutting between trackside spots as the rider passes them */
  /* is a rival's body near the onboard lens (the bars, 0.6 m ahead of his hip)? when a part of him (rear wheel, middle, front) is in the middle of the picture (within about 50 degrees of the
     axis) and under 1.7 m away it is, and it stays so until none has been under 2.2 m for 1.5 s (the riders' near-lens fade turns a body within 1.7 m into a screen-door ghost) */
  let onbBlk=false, onbClrT=-1e9;
  function onbBlocked(j){ const r=VIEW.rs[j]; if(!r||!r.pos) return false; if(r.onStart){ onbBlk=true; onbClrT=VIEW.T; return true; }   /* the gate row: shoulder to shoulder */
    const fo=Math.cos(r.th||0), go=Math.sin(r.th||0), ex=r.pos.x+fo*0.6, ez=r.pos.z+go*0.6; let dmin=1e9;
    for(let i=0;i<VIEW.rs.length;i++){ const o=VIEW.rs[i]; if(i===j||(o.gone&&!o.crash)||!o.pos) continue; const f2=Math.cos(o.th||0), g2=Math.sin(o.th||0); for(let q=-1;q<=1;q++){ const px=o.pos.x+f2*q-ex, pz=o.pos.z+g2*q-ez, fw=px*fo+pz*go, lt=Math.abs(-px*go+pz*fo); if(fw<0.15||lt>fw*1.2+0.35) continue; const d=Math.hypot(px,pz); if(d<dmin) dmin=d; } }   /* (his rear wheel, middle and front: only a part of him in the middle of the picture counts; beside or behind the lens he is not in it) */
    if(dmin<1.7){ onbBlk=true; onbClrT=VIEW.T; } else if(dmin<2.2) onbClrT=VIEW.T; else if(onbBlk&&VIEW.T-onbClrT>1.5) onbBlk=false;
    return onbBlk; }
  function lockedShot(){
    const me=meList(), lead=VIEW.leaderIdx(), subj=me.length?me[0]:lead; if(subj<0) return null;
    const r=VIEW.rs[subj];
    switch(mode){
      case "chase": return {type:"chase",subj:subj,pri:2,min:1e9,max:1e9,why:"preset"};
      case "onboard": return r.crash||onbBlocked(subj)?{type:"chase",subj:subj,pri:2,min:1e9,max:1e9,why:"preset"}:{type:"onboard",subj:subj,pri:2,min:1e9,max:1e9,why:"preset"};   /* (milestone 2, QD look #8: a rival alongside the bars was a dithered ghost filling half the lens: the hero chase, whose lens keeps clear of bodies, until he is 2.2 m away for 1.5 s) */
      case "stadium": return {type:"wide",subj:subj,pri:2,min:1e9,max:1e9,why:"preset"};
      case "broadcast": if(VIEW.C.kind!=="stadium"&&!r.onStart){ const old=shot&&shot.type==="bcast"?shot.cam:null; return {type:"bcast",subj:subj,pri:2,min:4,max:7.4,cam:()=>craneCam(r)||old,why:"preset"}; } return {type:"bcast",subj:subj,pri:2,min:1e9,max:VIEW.C.kind!=="stadium"?3:1e9,why:"preset"};   /* (brief 84, outdoors: from crane to crane along the lap; the far tower only while he is on the start straight) (milestone 2: the elevated stadium broadcast from the stands, panning and zooming with the pack round the person's rider; it was the trackside long lens) */
      case "trackside": { if(r.onStart) return {type:"gate",subj:subj,pri:2,min:0.1,max:1e9,why:"preset"};   /* milestone 1's "broadcast" button, kept as its own preset: a crane beside the track ahead of the rider, re-picked as he passes it (still on the start path: the gate camera) */
        const rsd=(r.s||0)+Math.max(10,(r.v||10)*2.6); return {type:"track",subj:subj,pri:2,min:4,max:7.5,cam:()=>goodSpot(r,null,Math.max(10,(r.v||10)*2.4),ROVE)||trackCam(rsd,3.6,[14,18,23,29],5.5,9),why:"preset"}; }
    }
    return null;
  }
  /* brief 84: the first of the candidates (best first) whose lens sees him; none: the chase on the one behind (always a clear view of him, the other ahead) */
  function firstClear(L){ let alt=null, n=0; for(let i=0;i<L.length&&i<8&&n<4;i++){ const x=L[i]; if(x.cam) n++; if(clearView(x)) return x; if(!alt||(x.__v||0)>(alt.__v||0)) alt=x; }
    const q=L[0], rs=VIEW.rs, v=q.victim!=null&&rs[q.victim]&&rs[q.victim].pos&&!rs[q.victim].gone?q.victim:-1, j=v>=0&&rs[v].D<rs[q.subj].D?v:q.subj; if(alt&&alt.__a>=0.65&&alt.__v>=0.65) return alt; if(q.type==="line"&&q.cam) return q;
    return Object.assign({type:"chase",subj:j,pri:q.pri,min:Math.min(q.min||4,4.6),max:Math.min(q.max||8,8.4),why:q.why,reason:"the clear look",score:q.score},v>=0?{victim:j===v?q.subj:v}:null,q.story?{story:q.story}:null); }
  function pickShot(force,avoid,free){
    if(mode!=="auto"&&VIEW.mode==="race"){ const s=lockedShot(); if(s){ if(!force&&shot&&shot.why==="preset"&&shot.type===s.type&&shot.subj===s.subj&&!s.cam){ shot.t=0; return; } setShot(s); return; } }
    const L=candidates(); if(!L.length) return;
    /* NO SHOT ROULETTE: no dice (the same race gets the same cuts); a shot just shown is not cut back to (the last four shots, within 16 s) and the one on the screen that has had its time is
       not kept for its own sake; whatever is about to happen (a crash, the holeshot, the line, a story) is above all of that */
    const nowT=+VIEW.T||0, rec=recent.filter(x=>nowT-x.T<16&&nowT>=x.T).slice(-4);
    L.forEach((c,qi)=>{ const k=shotKey(c); const cur=shot&&shotKey(shot)===k;
      if(c.pri<8&&!c.story){ if(cur){ if(shot.t>=shot.max) c.pri-=1.6; } else if(rec.some(x=>x.key===k)) c.pri-=2.4; else if(c.feat&&featLog.slice(-2).indexOf(c.feat.from)>=0) c.pri-=0.6; }
      if(avoid&&k===avoid) c.pri-=4;
      c.pri+=((qi*37+(VIEW.lapNo||0)*11+(c.subj>=0?c.subj:0)*7)%9)*0.004; });   /* (a fixed tie-break, not chance) */
    if(calmAuto()){ const sw=MEM.sinceWide(), cur=shot&&!shot.bad?shotRiders(shot):[], fi=calmFight(), late=lastLap()||VIEW.finished, wait=!!story&&!story.applied&&nowT<story.until, cs=!!(shot&&isShort(shot));   /* (the calm cameraman, r3d-calm.js; wait: a line's story waits for this cut: no wide picture over it) */
      L.forEach(c=>{ if(c.pri>=10||c.type==="crash"||c.type==="line"||c.free) return; const cr=shotRiders(c);
        if(MEM.aba(c,nowT)&&!(late&&evtCut(c))) c.pri-=6; if(c.pri>=9) return;
        if(cs&&isShort(c)) c.pri-=1.5; else if(cs&&!isWide(c)) c.pri+=0.5;   /* (never two short looks in a row: after a lens beside the track, a camera that rides with them) */
        if(isWide(c)){ if(wait) c.pri-=2; else if(c.pri<8.4) c.pri=Math.min(8.4,c.pri+(sw>=4?3.2:sw>=3?1.6:0)); if(sw<2) c.pri-=1.2; }
        else if(cur.length&&cr.some(i=>cur.indexOf(i)>=0)) c.pri+=fi?1.6:0.45;
        let ah=1e9; cr.forEach(i=>{ if(SOON.soon[i]<ah) ah=SOON.soon[i]; }); if(ah<=6) c.pri+=ah<=3?0.6:0.35;
        if(!isWide(c)&&cr.length){ let rk=99; cr.forEach(i=>{ const q=rankOf(i); if(q>=0&&q<rk) rk=q; }); c.pri+=rk===0?0.9:rk<=2?0.5:rk<=5?0.1:-0.25; if(rk===0&&nowT-calmLeadT>25&&c.type!=="onboard") c.pri+=3.5; } }); }   /* (the front of the race first: the leader is never off the screen for long) */
    L.sort((a,b)=>b.pri-a.pri);
    const c=firstClear(L);
    if(!free&&young(c)) return;   /* (E2: a young shot is cut only for a fall: a fall elsewhere that is not the picture, a story that waits, keep the shot on the screen) */
    if(!force&&shot&&c.type===shot.type&&c.subj===shot.subj&&c.why===shot.why&&c.style===shot.style&&c.victim===shot.victim&&!c.cam&&c.type!=="wide"&&c.type!=="bcast"&&(+VIEW.T||0)-(+shot.T0||0)<(calmAuto()?22:8)){ shot.t=0; shot.out=0; return; }   /* the same moving camera: just keep it (a TV shot does not run for ever: it is renewed after 8 s, as another look when one fits) */
    if(c.feat){ featLog.push(c.feat.from); if(featLog.length>6) featLog.shift(); }
    if(c.corner){ cornLog.push(c.corner.sa); if(cornLog.length>6) cornLog.shift(); }
    if(c.why==="launch") launched=true;
    if(c.type==="wide"||c.type==="bcast"&&c.why==="wide") lapWide=VIEW.lapNo;
    if(c.why==="exit"){ if(c.style==="honour") XS.hon=true; if(c.xw){ XS.last="g"; XS.gi=(c.li||0)+1; } else XS.last="r"; }   /* (the way out from one place, the men who roll home, the way out from the next place ...) */
    if(c.story&&story&&c.story===story) story.applied=true;
    if(!c.reason) c.reason="pick";
    setShot(c);
  }
  const dirA=new THREE.Vector3(), fwA=new THREE.Vector3();
  function director(dt){
    if(!shot) return;
    if(RP){ if(RP.auto&&!RP.fin&&RP.real>1.2&&DR()){ actScan(); const w=DR().breaks(ACT,bigNow()); if(w){ RPX.cut="live:"+w; replayEnd(); } } if(RP) return; }   /* a replay is running: the live director waits (number 38: back to live at once when something happens there) */
    /* a shot's age is the race clock's too: a slow screen (a few frames a second, each step capped at half a second) must not make a 9 s shot last 20 s of the race */
    { const Tn=+VIEW.T||0, dR=(dirT!=null&&Tn>dirT&&VIEW.mode==="race")?Math.min(2,Tn-dirT):0; dirT=Tn; shot.t+=Math.max(dt,dR); }
    if(onbCool>0) onbCool-=dt;
    if(VIEW.mode!=="race") return;
    replayAuto(); if(RP) return;
    if(shot.own&&shot.own()) return;   /* (number 12: the finish show cuts its own shots) */
    if(exitCalm(dt)) return;   /* (number 13: everybody is gone) */
    if(shot.why==="exit"||shot.why==="rolling"||shot.why==="honour") XS.eT=+VIEW.T||0; else if(shot.why==="home") XS.lT=+VIEW.T||0;
    if(shot.why==="exit"&&shot.style!=="fight"&&shot.t>2.4&&(shot.xw?XS.at===0&&XS.eta>4.6:!homeHolds())){ pickShot(true); return; }   /* (nobody comes to the way out for a while; he has turned off or stands in a queue: another look) */
    { const on=meList().length?(youOut===0?1:0):(isMe(shot.subj)?1:0); share+=(on-share)*Math.min(1,dt/28); }   /* the person's share of the screen over about the last half minute: the time his rider was really in the frame (milestone 2; it counted the shots whose subject he was) */
    if(shot.type==="gate"&&!shot.why&&shot.t<shot.min) return;
    if(mode!=="auto"){   /* a preset: it holds; the shot is only renewed when its rider changes (a crash out), and the broadcast re-picks its spot as the rider passes */
      if(shot.why==="start"){ if(shot.t>=shot.min) pickShot(true); return; }   /* (the start's wide shot is the picture of any preset too, for its first seconds: the person's rider is in it) */
      const s=lockedShot(); if(!s){ return; }
      if(shot.why!=="preset"||shot.type!==s.type||shot.subj!==s.subj||((shot.type==="track"||(shot.type==="bcast"&&s.cam))&&shot.t>=shot.max)) pickShot(true);
      else if(shot.type==="track"&&shot.cam){ const r=VIEW.rs[shot.subj]; if(r&&r.pos){ dirA.subVectors(shot.cam,r.pos); fwA.set(Math.cos(r.th||0),0,Math.sin(r.th||0)); if(dirA.dot(fwA)<-18||dirA.length()<4.5) pickShot(true); } }
      return; }
    /* THE CRASH SEQUENCE: the shot stays on the fallen rider until he is riding off (or walked off), whatever else is happening (crashSeq) */
    SOON.scan(VIEW); bigNow(); if(shot.type==="crash"&&shot.seq&&crashSeq()) return;
    calmFightStep();
    if(heldTurn()) return;
    if(tearDirect(dt)) return;   /* E5: the tear-off shot (below, before the presets) */
    /* the director's own eyes, and the booth's line waiting for a free moment */
    actScan(); scanEvents(); if(story&&story.seq&&story.applied&&shot.story===story&&shot.stage!=null&&shot.stage>=0&&VIEW.T<story.until&&stageOf(story)!==shot.stage){ story.applied=false; story.applyAt=VIEW.T; }   /* E1: the voice names the next rider */
    if(story&&!story.applied) applyStory();
    /* (fix 7) a crash, the holeshot, the checkered flag cut in at once; a pass (a story of the director's own eyes) after 1.2 s; anything else that is worth far more than the shot on the screen only after 2.5 s: a TV cut is never under 2.5 s but for a crash or a pass */
    if(VIEW.fight&&VIEW.fight.on&&shot.style!=="fight"&&shot.t>(VIEW.finished?0.6:4)){ const Lf=candidates(true).filter(c=>c.style==="fight"); if(Lf.length){ Lf[0].reason="a fight"; setShot(Lf[0]); return; } }   /* (number 11: after the flag the fight is the shot, over anything on the screen) */
    if(shot.pri<10&&shot.t>0.6){ const L=candidates(true).filter(c=>!startKeeps(c)&&!young(c)&&calmOK(c)&&c.pri>shot.pri+(shot.pri>=9?0.05:0)&&((c.pri>=9.4&&(shot.t>=2.0||c.type==="crash"||c.type==="turn1"||c.pri>=10))||((c.pri>=9||c.pri>shot.pri+1.4)&&shot.t>(c.story&&c.story.src==='event'?2.0:2.5)))).sort((a,b)=>b.pri-a.pri); if(L.length){ const c=firstClear(L); if(c.why==="launch") launched=true; if(!c.reason) c.reason="interrupt"; setShot(c); return; } }   /* a crash, the holeshot, the checkered flag cut in at once; the white flag or the yellow section over a filler shot */
    /* (brief 84) something has stood in front of him for 0.4 s, or he has been a speck for 1.3 s: another look at the same story, or the next pick. (Not the flag, not the planned wide shots.) */
    if((((shot.hid||0)>0.4&&shot.t>0.7)||((shot.small||0)>1.3&&shot.t>2.2&&shot.type!=="bcast"))&&(!young()||calmAuto()&&(shot.hid||0)>0.6&&shot.t>=2.5)&&shot.type!=="crash"&&shot.type!=="gate"&&(shot.type!=="bcast"||shot.cam)&&shot.type!=="wide"&&shot.why!=="yellow"&&!(shot.type==="line"&&shot.pri>=10)){
      const key=shotKey(shot); dLog.push({T:+(+VIEW.T||0).toFixed(2),type:"leave",why:shot.type+":"+(shot.style||""),subj:seatOf(shot.subj),victim:null,story:"",reason:(shot.hid||0)>0.4?"something in front of him":"too small",pri:0}); shot.hid=0; shot.small=0; shot.out=0; shot.bad=true;
      if(shot.story&&story===shot.story&&VIEW.T<story.until-1){ storyAlt++; story.applied=false; story.applyAt=VIEW.T; story.alt=0; shot.story=null; shot.t=Math.max(shot.t,2.6); applyStory(); if(!story||story.applied) return; } pickShot(true,key); return; }
    /* the start: the wide shot holds the whole field through the first seconds, then the holeshot shot, then the broadcast (nothing else cuts in but a crash) */
    if(shot.why==="start"){
      /* brief 91 round 1: the start shot (the eye follows the front of the pack, rigStart) lasts until the leader has been through the holeshot line and 14 m on: the holeshot is seen from behind the leader, not from a spot beside the track
         that he passes at 20 m a second (he was out of the picture for 0.4 s in the stadium and a dot outdoors). A crash still cuts in (above). 40 s at most. */
      const r0=VIEW.rs[VIEW.leaderIdx()];
      if(shot.t>=40||(shot.t>=2.5&&VIEW.T>=10.3&&(VIEW.lapNo>1||!r0||(r0.D>=VIEW.C.hsD+14)))){   /* (and not before the race's tenth second: the first 10 s stay with the leader) */ holeShown=true; pickShot(); return; }
      return; }
    if(shot.type==="turn1"&&VIEW.T<10.5&&shot.t<shot.max) return;   /* (no cut away in the first ~10 s of the race but to a crash) */
    if(shot.type==="onboard"&&shot.why!=="preset"&&shot.t>0.3&&onbBlocked(shot.subj)){ pickShot(); return; }   /* the director's onboard: a rival alongside the bars ends it (no ghost in the lens) */
    if(calmAhead()) return;   /* the calm cameraman: the camera is there before the pass */
    if(calmAuto()&&((shot.tiny||0)>0.25&&shot.t>=CALM.MIN||(shot.tiny||0)>1.5)){ freeCut=young(); dLog.push({T:+(+VIEW.T||0).toFixed(2),type:"leave",why:shot.type+":"+(shot.style||""),subj:seatOf(shot.subj),victim:null,story:"",reason:"the riders too small",pri:0}); shot.tiny=0; pickShot(true); freeCut=false; return; }   /* (a wide picture does not zoom back in: when its riders have become specks it ends) */
    /* a story's shot is protected for the line's length and a short tail; then it is an ordinary shot that runs to its own end (no cut away just before the next line: the next line's own story
       cuts it when it comes); a war's lasts while the cards wait */
    if(shot.story){ const st=shot.story; if(st.kind==="war"&&VIEW.holdInfo&&VIEW.holdInfo.war&&shot.t<14){ st.until=Math.max(st.until,VIEW.T+1.2); shot.max=Math.max(shot.max,shot.t+1.5); }
      if(VIEW.T>=st.until&&shot.t>=Math.min(shot.min,3)){ if(story===st) story=null; shot.story=null; } }   /* (its priority stays: a lesser candidate does not take the shot from it before its own end) */
    else if(shot.why==="war"&&VIEW.holdInfo&&VIEW.holdInfo.war&&shot.t<14){ shot.max=Math.max(shot.max,shot.t+1.5); }
    if(shot.t>=shot.max){
      /* a story's shot that reaches its end with the subject still in the picture is held a little longer (2.5 s, once): the next line, which comes in the pause, cuts it to its own subject, and no
         short cut-in shot (half a second) is made between two lines */
      if(typeof shot.why==="string"&&shot.why.indexOf("story:")===0&&!shot.grace&&shot.out===0&&shot.t<9){ shot.grace=true; shot.max+=2.5; }
      else { if(shot.story&&story===shot.story&&VIEW.T<story.until-3) storyAlt++; pickShot(); return; } }   /* (a line that goes on for over 3 s more after its picture ran out: the next picture is another look at the same story) */
    /* the subject has been out of the frame for over 1.4 s (it went behind scenery or past the lens): another view of the same story, or the next pick */
    const emp=(shot.empty||0)>EMPTY_T(), cE=calmAuto()&&emp;   /* (the calm cameraman: an empty picture is left at once) */
    if(shot.out>(cE?0.2:shot.type==='act'?0.9:1.2)&&(!young()||emp)&&shot.t>=(emp?(cE?0.3:0.8):Math.min(shot.min,2.5))&&(shot.pri<9||shot.type==='act'&&shot.pri<10)){ freeCut=young(); if(freeCut) dLog.push({T:+(+VIEW.T||0).toFixed(2),type:"leave",why:shot.type+":"+(shot.style||""),subj:seatOf(shot.subj),victim:null,story:"",reason:"nobody in the picture",pri:0});
      shot.bad=true; if(shot.story&&story===shot.story&&VIEW.T<story.until){ storyAlt++; story.applied=false; story.applyAt=VIEW.T; shot.story=null; shot.out=0; applyStory(); if(!story||story.applied){ freeCut=false; return; } } shot.out=0; pickShot(); freeCut=false; return; }
    if(shot.t>=shot.min){
      const r=VIEW.rs[shot.subj];
      /* CUT ON THE ACTION (fix 7): the shot has had its minimum and something better is going on (a battle that has grown, a rider closing in) or this one has gone quiet (the pair has come apart): the next pick. Checked twice a second. */
      if(shot.pri<8&&shot.type!=="crash"&&shot.type!=="line"&&shot.type!=="turn1"&&ACT.top&&VIEW.T-(shot.chkT||0)>0.5){ shot.chkT=VIEW.T; const key=shot.victim!=null&&shot.subj>=0?pairKey(shot.subj,shot.victim):null; let cur=0, here=null;
        ACT.list.forEach(x=>{ if(key&&x.key===key){ here=x; cur=x.score; } else if(!key&&x.idx.indexOf(shot.subj)>=0&&x.score>cur) cur=x.score; });
        if(ACT.top.key!==key&&ACT.top.score>cur+0.45&&!calmFight()&&(calmPast()||calmWeak())&&(shot.type==="act"||shot.why==="lead"||shot.why==="roving"||shot.why==="wide"||shot.why==="leader"||shot.why==="pack"||shot.type==="chase")){ pickShot(); return; }
        if(shot.type==="act"&&key&&(!here||here.score<0.1)&&shot.t>=shot.min+1){ pickShot(); return; } }
      if(shot.feat&&r&&!r.onStart&&calmPast()){ const d=MX.Course.wrap(VIEW.C,r.s-shot.feat.to); if(d<VIEW.C.L/2&&d>3){ pickShot(); return; } }
      if(shot.corner&&r&&!r.onStart&&calmPast()){ const d=MX.Course.wrap(VIEW.C,r.s-shot.corner.s1); if(d<VIEW.C.L/2&&d>4){ pickShot(); return; } }
      if(shot.cam&&r&&r.pos&&shot.type!=="crash"&&shot.type!=="line"&&!shot.free&&calmPast()){ dirA.subVectors(shot.cam,r.pos); fwA.set(Math.cos(r.th||0),0,Math.sin(r.th||0)); const far=shot.type==="track"?18:shot.type==="bcast"?85:shot.type==="act"?(shot.style==="side"||shot.style==="ahead"?24:14):6; if(dirA.dot(fwA)<-far||dirA.length()<4.2){ pickShot(); return; } }
    }
  }

  /* ---------------- the rigs: each places E (the eye) and T (the aim) and asks for a lens (RG) ---------------- */
  /* ---------------- number 13: the three looks of the ride home ---------------- */
  const X1={x:0,y:0,z:0,f:0,w:-1,bt:9,bx:0,by:0,bz:0,bf:0,ex:0,ez:0,ey:0,sd:1,l:0,v:0}, xf=(a,b,tau,dt)=>a+(b-a)*(1-Math.exp(-Math.max(0,dt)/tau)), hOf=(v,asp)=>2*Math.atan(Math.tan(v/2)*asp), vOf=(h,asp)=>2*Math.atan(Math.tan(clamp(h,0.02,2.6)/2)/asp);
  /* at the way out: a lens that stands. It holds the man who comes next, and more and more of the mouth as he gets near it, until he has gone in; then the one behind him. The lens beside the mouth (li 1) looks at their faces until they are
     about to pass it */
  function rigExit(dt,snap,E,T,RG,sh){
    const X=VIEW.exit, P=X.place, g=P.gate, l=P.lenses[sh.li], rs=VIEW.rs, tun=P.kind==="tunnel", gm=gateM(P), asp=VIEW.W/Math.max(1,VIEW.H), kL=l.k!=null?l.k:sh.li, face=kL===1, gx=g.x-Math.cos(g.th)*0.3, gz=g.z-Math.sin(g.th)*0.3; E.set(l.x,l.y+0.12*sstep(0,8,sh.t||0),l.z); const bG=Math.atan2(gz-E.z,gx-E.x);
    let w=snap?-1:X1.w; if(w>=0){ const r=rs[w], s=X.st(w); if(!r||!r.pos||s===3||s===0||(s===2&&(X.m(w)>gm+(face?tun?-4.2:-1.5:tun?3.2:kL===2?14:7)||face&&Math.hypot(r.pos.x-E.x,r.pos.z-E.z)<4.8))) w=-1; }
    if(w<0){ let b=1e9; for(let i=0;i<rs.length;i++){ const s=X.st(i); if(s!==1&&s!==2||rs[i].gone||!rs[i].pos||i===VIEW.leaderIdx()&&s===1&&X.u(i)<20) continue; const e=s===2?gm-X.m(i):MX.Course.wrap(VIEW.C,P.s-(rs[i].s||0))+gm; if(e<(face?tun?7:3:tun?-1.5:-6)||e>(face?50:snap?tun?42:34:tun?18:24)||!face&&Math.abs(wrapA(Math.atan2(rs[i].pos.z-E.z,rs[i].pos.x-E.x)-bG))>(tun?1.9:1.2)||face&&Math.hypot(rs[i].pos.x-E.x,rs[i].pos.z-E.z)<5.5) continue; if(e<b){ b=e; w=i; } } }
    if(snap) X1.bt=9; else if(w!==X1.w){ X1.bt=0; X1.bx=X1.x; X1.by=X1.y; X1.bz=X1.z; X1.bf=X1.f; } X1.w=w; if(w>=0) sh.subj=w;   /* (from one man to the next, once he is near: a calm swing of a second) */
    const dG=Math.max(2,Math.hypot(gx-E.x,gz-E.z)); let a0,a1,e0,e1;
    const hg=Math.atan((tun?2.75:3.0)/dG), gt=Math.atan2(g.y+(tun?4.05:4.35)-E.y,dG), gb=Math.atan2(g.y-0.3-E.y,dG);
    if(w>=0){ const p=rs[w].pos, th=rs[w].th||0, ld=(rs[w].v||0)*0.18, px=p.x+Math.cos(th)*ld, pz=p.z+Math.sin(th)*ld, dR=Math.max(2,Math.hypot(px-E.x,pz-E.z)), ar=wrapA(Math.atan2(pz-E.z,px-E.x)-bG), hr=Math.atan(1.7/dR), dd=Math.hypot(p.x-g.x,p.z-g.z), k=face?0:kL===2?0.75+0.25*sstep(18,8,dd):tun?sstep(15,6.5,dd):sstep(26,13,dd), t1=Math.atan2(p.y+1.1-E.y,dR), t0=Math.atan2(p.y-1.35-E.y,dR);
      a0=lerp(ar-hr,Math.min(ar-hr,-hg),k); a1=lerp(ar+hr,Math.max(ar+hr,hg),k); e0=lerp(t0,Math.min(t0,gb),k); e1=lerp(t1,Math.max(t1,gt),k); }
    else { a0=face?-0.5:-hg; a1=face?0.5:hg; e0=gb; e1=gt; if(face){ const q=P.P[Math.max(0,Math.round(gm*0.4/0.5))], b=wrapA(Math.atan2(q.z-E.z,q.x-E.x)-bG); a0+=b; a1+=b; } }
    const vv=clamp(Math.max(vOf((a1-a0)*1.12,asp),(e1-e0)*1.16),face?0.50:0.40,1.12), yaw=bG+(a0+a1)/2, pit=(e0+e1)/2+(face?0.09*vv:0), L=12, tx=E.x+Math.cos(yaw)*L, tz=E.z+Math.sin(yaw)*L, ty=E.y+Math.tan(clamp(pit,-0.9,0.7))*L, fv=vv*R2D;
    if(snap){ X1.x=tx; X1.y=ty; X1.z=tz; X1.f=fv; } else if(dt>0){ X1.bt+=dt; const q=sstep(0,0.95,X1.bt), o=1-q; X1.x=xf(X1.x,tx*q+X1.bx*o,0.28,dt); X1.y=xf(X1.y,ty*q+X1.by*o,0.32,dt); X1.z=xf(X1.z,tz*q+X1.bz*o,0.28,dt); X1.f=xf(X1.f,fv*q+X1.bf*o,0.45,dt); }
    T.set(X1.x,X1.y,X1.z); RG.fov=X1.f; RG.roll=0; RG.near=0.35; RG.clr=0.6; RG.follow=true; }
  /* rolling home: the lens rides about 5.6 m before him, beside his line on the side of the racing line, and looks back at him and whoever comes behind him. A rider who comes up between them (somebody still racing goes by) lifts it over his head */
  function rigHome(dt,snap,E,T,RG,sh){
    const r=VIEW.rs[sh.subj], p=r&&r.pos; if(!p) return; const X=VIEW.exit, hon=sh.style==="honour", AH=hon?5.0:5.6, asp=VIEW.W/Math.max(1,VIEW.H), rs=VIEW.rs, on=X.st(sh.subj)===1&&!r.onStart;
    if(!on&&!snap){ /* he turns off: the lens stays where it is and looks after him */ X1.v=xf(X1.v,0,0.5,dt); }
    else X1.v=1;
    const D=(r.D||0)+AH, lat=r.lat||0; if(snap){ X1.l=lat; X1.sd=lat>0?-1:1; if(Math.abs(lat)<0.6&&X.place) X1.sd=-X.place.side; } else X1.l=xf(X1.l,lat,0.4,dt);
    let q=null; if(on){ q=pathAt(D,0,pa); const hw=q.hw, le=clamp(X1.l+X1.sd*(hon?2.3:2.5),-hw+0.3,hw-0.3), x=q.x-Math.sin(q.th)*le, z=q.z+Math.cos(q.th)*le; if(snap){ X1.ex=x; X1.ez=z; } else { X1.ex=xf(X1.ex,x,0.06,dt); X1.ez=xf(X1.ez,z,0.06,dt); } }
    else if(!snap&&dt>0&&X1.v>0.02){ const c=Math.cos(X1.h||0), s=Math.sin(X1.h||0); X1.ex+=c*(r.v||0)*X1.v*dt*0.6; X1.ez+=s*(r.v||0)*X1.v*dt*0.6; }
    if(q) X1.h=q.th; const ex=X1.ex, ez=X1.ez; let up=0; for(let i=0;i<rs.length;i++){ const o=rs[i]; if(o===r||o.gone||!o.pos) continue; const d=Math.hypot(o.pos.x-ex,o.pos.z-ez); if(d<2.7) up=Math.max(up,1-d/2.7); }
    let yT=floorFine(ex,ez,p.y)+1.42+1.5*up; for(let k=1;k<=4;k++){ const u=k*0.19, g=floorFine(lerp(ex,p.x,u),lerp(ez,p.z,u),p.y)+0.34; yT=Math.max(yT,(g-u*(p.y-0.2))/(1-u)); } yT=Math.max(Math.min(yT,p.y+2.4),p.y+0.15);
    X1.ey=snap?yT:xf(X1.ey,yT,yT>X1.ey?0.14:0.42,dt); E.set(ex,Math.max(X1.ey,floorFine(ex,ez,p.y)+0.55),ez);
    /* what is in the picture: him, big; the one or two behind him beside his shoulder */
    const dR=Math.max(2.5,Math.hypot(p.x-ex,p.z-ez)), b0=Math.atan2(p.z-ez,p.x-ex), hr=Math.atan(1.25/dR); let a0=-hr, a1=hr, n=0; if(!hon) for(let i=0;i<rs.length&&n<2;i++){ const o=rs[i]; if(o===r||o.gone||!o.pos||X.st(i)!==1) continue; let d=(r.s||0)-(o.s||0); d-=VIEW.C.L*Math.round(d/VIEW.C.L); if(d<0||d>17) continue; const dO=Math.hypot(o.pos.x-ex,o.pos.z-ez), a=wrapA(Math.atan2(o.pos.z-ez,o.pos.x-ex)-b0), h=Math.atan(0.9/dO); if(Math.abs(a)>0.75) continue; a0=Math.min(a0,a-h); a1=Math.max(a1,a+h); n++; }
    const vv=clamp(Math.max(vOf((a1-a0)*1.1,asp),2*Math.atan(1.62/dR)),0.38,0.92), lim=Math.max(0,hOf(vv,asp)/2-hr*1.2), am=clamp((a0+a1)/2,-lim,lim), L=10, yaw=b0+am, ep=Math.atan2(p.y+0.10-E.y,dR)+0.05*vv, tx=ex+Math.cos(yaw)*L, tz=ez+Math.sin(yaw)*L, ty=E.y+Math.tan(ep)*L;
    if(snap){ X1.x=Math.cos(yaw); X1.z=Math.sin(yaw); X1.y=ep; X1.f=vv*R2D; } else if(dt>0){ X1.x=xf(X1.x,Math.cos(yaw),0.16,dt); X1.z=xf(X1.z,Math.sin(yaw),0.16,dt); X1.y=xf(X1.y,ep,0.05,dt); X1.f=xf(X1.f,vv*R2D,0.4,dt); }
    T.set(E.x+X1.x*L,E.y+Math.tan(X1.y)*L,E.z+X1.z*L); RG.fov=X1.f; RG.roll=0; RG.near=0.3; RG.clr=0.4; RG.follow=true; }
  /* number 11: the fight. Two angles, a cut between them: while they scuffle a planted long lens from 16 to 28 m away across the line the security runs along (from the infield or from the stands: as far as a clear line
     allows, never through a person, a slab or a hill), a slow creep in on the picture; once security has them (about 8.6 s) a second lens from the other side, nearer, a little lower and wider, that stays with the two
     as they are led away from each other. The target is the middle of the two men (the real men, not a mark). Nothing is allocated per frame. */
  const FG={ex:0,ey:0,ez:0,k:1,ph:-1,ok:false,tx:0,ty:0,tz:0,fv:20,A:{x:0,y:0,z:0},B:{x:0,y:0,z:0}}, FGD=[[26,1],[22,1],[18,1],[26,-1],[22,-1],[18,-1],[15,1],[15,-1],[11,1],[11,-1]], FGE=[[13,1],[11,1],[9.5,1],[13,-1],[11,-1],[9.5,-1],[8,1],[8,-1]];
  const FGX={sees:sees,floor:floorFine,asp:()=>VIEW.W/Math.max(1,VIEW.H),rect:()=>VIEW.C&&VIEW.C.kind==="stadium"&&VIEW.C.layout?VIEW.C.layout.floor:null};   /* (the fist fight's second version brings its own hand-held camera: r3d-brawl-cam.js) */
  function rigFight(dt,snap,E,T,RG,sh){ const F=VIEW.fight, m=F&&F.mid(); if(!m) return; if(F.camRig){ if(F.camRig(dt,snap,E,T,RG,FGX)) camS.snap=true; return; }   /* (the fist fight brings its own hand-held camera: r3d-brawl-cam.js; the lines below are the old lens, never used by it) */ const M=F.men(), t=F.T, ph=t<8.6?0:1, g=m.gate||{x:m.x+m.uz*14,z:m.z-m.ux*14}; let dx=m.x-g.x, dz=m.z-g.z; const l=Math.hypot(dx,dz)||1; dx/=l; dz/=l;
    const mx=(M[0].x+M[1].x)/2, mz=(M[0].z+M[1].z)/2, y0=floorFine(mx,mz), A=FG.A, B=FG.B;
    if(snap||!FG.ok){ FG.ok=false; FG.tx=mx; FG.ty=y0+1.25; FG.tz=mz; } else if(dt>0){ FG.tx=xf(FG.tx,mx,0.35,dt); FG.ty=xf(FG.ty,y0+1.25,0.35,dt); FG.tz=xf(FG.tz,mz,0.35,dt); }
    B.x=FG.tx; B.y=y0+1.15; B.z=FG.tz;
    if(!FG.ok||ph!==FG.ph){   /* (a cut: the first lens, or the second: the first one with a clear line, the side the first lens did not take first) */
      const prev=FG.ok?FG.k:0, list=ph===0?FGD:FGE; let best=-1, ex=0, ez=0, y1=0;
      for(let n=0;n<list.length&&best<0;n++){ const sg=list[n][1]*(ph===1&&prev?-prev:1), dd=list[n][0]; ex=B.x-dz*sg*dd; ez=B.z+dx*sg*dd; y1=Math.max(floorFine(ex,ez)+(ph===0?1.75:1.45),y0+1.2); A.x=ex; A.y=y1; A.z=ez; if(sees(A,B,0.4)){ best=n; FG.k=sg; } }
      if(best<0){ FG.k=1; ex=B.x-dz*8; ez=B.z+dx*8; y1=Math.max(floorFine(ex,ez)+1.5,y0+1.2); }
      FG.ex=ex; FG.ey=y1; FG.ez=ez; FG.ph=ph; FG.ok=true; FG.fv=ph===0?17:30; }
    else if(dt>0&&ph===1){ /* the second lens drifts to keep both men in the picture */ }
    FG.fv=ph===0?lerp(17,13.5,sstep(0,8.6,t)):lerp(FG.fv,sstep(8.6,10,t)>0?32:30,Math.min(1,dt*0.5));
    E.set(FG.ex,FG.ey,FG.ez); T.set(FG.tx,y0+1.15,FG.tz); RG.fov=FG.fv; RG.roll=0; RG.near=0.3; RG.clr=0.4; RG.follow=false; }
  /* everybody is gone: high up, the empty track and the way out; the lens drifts a hand a second */
  function rigCalm(dt,snap,E,T,RG,sh){ const c=sh.cam, u=Math.min(60,sh.t||0); E.copy(c); const dx=calmT.x-c.x, dz=calmT.z-c.z, d=Math.hypot(dx,dz)||1; E.x+=-dz/d*u*0.10+dx/d*u*0.05; E.z+=dx/d*u*0.10+dz/d*u*0.05; T.copy(calmT); RG.fov=48; RG.roll=0; RG.near=0.5; RG.clr=2; RG.follow=true; }  /* the cover chase: the camera rides the rider's own line `back` metres behind him and `side` to his left, low; it looks so that he stands in the right third
     and the riders ahead and the track fill the rest; the bike's lean rolls it a little, a landing shakes it a little */
  function rigChase(r,j,dt,snap,o,K,rs){
    K=K||shot.k; rs=rs||VIEW.rs; const st=j>=0&&VIEW.st?VIEW.st[j]:null, asp=VIEW.W/Math.max(1,VIEW.H), crash=!!r.crash&&!o.noCrash;
    const back=crash?8:o.back, up=crash?2.6:o.up, sd0=crash?2.4:Math.abs(o.side), S=r.pos;
    /* the camera's spot on the path behind him, kept on the dirt (not over the lane blocks); the side with room (a neighbour abreast of him would fill the lens) */
    const p0=pathAt(r.D-back,r.lat,pa), lim=Math.max(0.6,p0.hw-0.6);
    if(K.sideT===undefined) K.sideT=-1;
    { const spotClear=sg=>{ const q=pathAt(r.D-back,clamp(r.lat+sg*sd0,-lim,lim),pb); let m=1e9; for(let i2=0;i2<rs.length;i2++){ const x=rs[i2]; if(x===r||x.gone||!x.pos) continue; const d=Math.hypot(x.pos.x-q.x,x.pos.z-q.z); if(d<m) m=d; } return m; };
      const cl=spotClear(-1), cr=spotClear(1);
      /* (polish, D12: a side swap carries the lens across the subject's lane, through whoever is alongside: only when the other side is really clear (2.6 m) and not twice in a row within 1.6 s) */
      K.swapT=(K.swapT||0)+Math.max(0,dt);
      if(K.swapT>1.6){ if(K.sideT<0&&cl<1.5&&cr>2.6&&cr>cl+0.6){ K.sideT=1; K.swapT=0; } else if(K.sideT>0&&cr<1.5&&cl>2.6&&cl>cr+0.6){ K.sideT=-1; K.swapT=0; } } }
    if(!K.init||snap) K.side=new Sd(K.sideT*sd0);
    const sideS=K.side.step(K.sideT*sd0,0.4,dt), latC=clamp(r.lat+sideS,-lim,lim), pc=pathAt(r.D-back,latC,pa);
    E.x=pc.x; E.z=pc.z;
    /* riders are solid: one close to the lens pushes it away (a continuous push, so it glides round the pack) and lifts it over his head */
    /* (polish, director note D12: a bike is 2.2 m long, so the keep-out is measured from its WHEELBASE SEGMENT, not from its origin: a rider alongside the lens had his rear wheel at 0.3 m from it while his origin was 1.4 m away and the push did nothing) */
    let near=0; for(let pass=0;pass<2;pass++) for(let i2=0;i2<rs.length;i2++){ const x=rs[i2]; if(x===r||x.gone||!x.pos) continue;
      const fx=Math.cos(x.th||0), fz=Math.sin(x.th||0); let tq=(E.x-x.pos.x)*fx+(E.z-x.pos.z)*fz; tq=clamp(tq,-1.05,1.05);
      let dx=E.x-(x.pos.x+fx*tq), dz=E.z-(x.pos.z+fz*tq), d=Math.hypot(dx,dz);
      if(d<2.1){ if(d<0.35){ const sgn=((E.x-x.pos.x)*-fz+(E.z-x.pos.z)*fx)>=0?1:-1; dx=-fz*sgn*0.35; dz=fx*sgn*0.35; d=0.35; }   /* (nearly on the segment: the side he is on, not a flip; milestone 2, QD motion #4: the push vector has the length d, so the push is 2.1 - d, not a 10 m kick) */
        const k=(2.1-d)/Math.max(d,0.35); E.x+=dx*k; E.z+=dz*k; near=Math.max(near,1-d/2.1); } }
    K.near=K.near===undefined?near:K.near+(near-K.near)*Math.min(1,Math.max(0,dt)*6);
    /* height: above the dirt under the lens, smoothed (the whoops don't bounce it), lifted a little with the bike over a jump, and high enough to see him over a crest */
    const hAir=Math.max(0,(r.oy!=null&&r.gy!=null?r.oy-r.gy:0)), air=K.air.step(hAir,0.25,dt);
    let yT=pc.g+up+0.55*Math.min(3,air)+1.5*K.near;   /* (polish: lifted over his head: a rider's helmet is at 1.7 m) */
    { let need=-1e9; for(let q=1;q<=3;q++){ const t=q*0.25, px=lerp(E.x,S.x,t), pz=lerp(E.z,S.z,t), g=floorFine(px,pz,S.y)+0.28; need=Math.max(need,(g-t*S.y)/(1-t)); } if(need>yT) yT=need; }
    if(!K.init||snap) K.y.snap(yT); const ys=K.y.step(yT,0.24,dt);
    E.y=Math.max(ys,pc.g+0.42,floorFine(E.x,E.z,S.y)+0.4); duck(K,S,dt);
    if(VIEW.C.kind==="stadium") inFloor(E);
    /* where to look: the subject in the right third (x 0.30..0.60 of the half screen), the track ahead and the riders in front of him in the rest */
    const tanV=Math.tan(o.fov*PI/360), tanH=tanV*asp, thMin=Math.atan(0.3*tanH), thMax=Math.atan(0.6*tanH);
    const bear=(x,z)=>Math.atan2(z-E.z,x-E.x), bs=bear(S.x,S.z), ah=pathAt(r.D+14,lerp(r.lat,0,0.35),pb);
    let dsum=wrapA(bear(ah.x,ah.z)-bs), wsum=1, cnt=0;
    for(let q=0;q<rs.length&&cnt<4;q++){ const x=rs[q]; if(x===r||x.gone||!x.pos) continue; const dd=x.D-r.D; if(dd<2||dd>40) continue; const rel=wrapA(bear(x.pos.x,x.pos.z)-bs); if(Math.abs(rel)>1.2) continue; const w=0.9*(1-dd/48); dsum+=rel*w; wsum+=w; cnt++; }
    const thS=clamp(-dsum/wsum,thMin,thMax), yawD=bs-thS, hd=Math.max(0.8,Math.hypot(S.x-E.x,S.z-E.z));
    const es=Math.atan2(S.y-E.y,hd), pitchD=clamp(-0.09+0.62*(es+0.14),-0.25,0.45);   /* the horizon above the middle (the stands and the lights fill the top), the rider low: the cover's frame */
    if(!K.init||snap){ K.yaw.snap(yawD); K.pitch.snap(pitchD); K.roll.snap(0); K.init=true; K.py=S.y; K.wasAir=!!r.air; K.vyMin=0; }
    const yaw=K.yaw.stepA(yawD,0.24,dt), pitch=K.pitch.step(pitchD,0.3,dt);
    /* a landing: the camera drops with the bike and comes back (a soft shake); the bike's lean banks it a little */
    const vy=dt>0?(S.y-K.py)/dt:0; K.py=S.y; if(r.air){ if(!K.wasAir) K.vyMin=0; K.vyMin=Math.min(K.vyMin,vy); }
    if(K.wasAir&&!r.air&&!crash){ K.shkA=clamp(-K.vyMin*0.017,0.03,0.16); K.shkT=0; }
    K.wasAir=!!r.air; K.shkT+=Math.max(0,dt);
    const sh=K.shkA*Math.exp(-K.shkT/0.2)*Math.sin(K.shkT*TAU*3.1), lean=st?st.lean:(r.lean||0), roll=K.roll.step(clamp(lean*0.2,-0.13,0.13),0.4,dt);
    E.y+=sh;
    const pt=pitch+sh*0.5, cp=Math.cos(pt);
    T.set(E.x+Math.cos(yaw)*cp*14,E.y+Math.sin(pt)*14,E.z+Math.sin(yaw)*cp*14);
    cFocus.copy(S);
    RG.fov=crash?60:o.fov+clamp(((r.v||0)-10)*0.12,0,1.6); RG.roll=roll; RG.near=0.5; RG.clr=0.4; RG.follow=true;
  }
  /* THE HERO CHASE (milestone 2; the numbers are HERO's): the eye rides the subject's own heading (a spring, tau 0.38 s, never more than 43 degrees behind the track's heading: a
     hairpin swings it round BEHIND him, never ahead), offset by the chosen mount; the aim puts his hip point exactly where the mount wants it on screen (the camera is fixed to him,
     so nothing lags: the composition is the cover's whatever his speed); the height floats over the whoops (half the dirt under the lens, half the dirt under him, smoothed), rises
     with him over a jump (80% of his height in the air), never dips into the dirt and always sees him over a crest; a rival filling the lens (now or in 0.35 s), the track's edge, a
     berm or the wall under the lens make another mount cheaper and the rig glides there (critically damped, about a second; a switch waits 0.9 s unless the lens is badly blocked). */
  const hm={x:0,y:0,z:0}, hw2={x:0,z:0};
  /* the dirt as drawn at the subject's position plus (dx, dz) (the subject's own track frame: exact enough within a few metres of him; the start pad is flat) */
  function groundNear(r,dx,dz){ const f=r.fr; if(!f) return r.gy!=null?r.gy:0; if(r.onStart||r.crash&&r.s==null) return f.y||0;
    const c=Math.cos(f.th), s=Math.sin(f.th), al=dx*c+dz*s, lt=-dx*s+dz*c; return MX.Course.ground(VIEW.C,(r.s||0)+al,clamp((r.lat||0)+lt,-f.hw-0.5,f.hw+0.5)); }
  function mountEye(m,S,yaw,gS,o){ const fx=Math.cos(yaw), fz=Math.sin(yaw); o.x=S.x-fx*m.b-fz*m.s; o.z=S.z-fz*m.b+fx*m.s; o.y=gS+m.u; return o; }
  /* what a mount costs now: its preference + 2.4 x how much a rival fills its lens + the track's edge (the lens over the blocks) + a berm or a jump face under the lens + the
     stadium's wall. The lens test is the picture itself: each rival within 8 m (a 2.2 x 0.8 x 1.9 m box, now and where he will be in 0.35 s) projected through the lens this
     mount would have; its share of the frame (the box's screen rectangle, clipped to the frame; a box across the lens plane counts as 70%) over 12% costs, 32% or more is the
     worst (1). The subject himself is the picture and does not count. */
  const pc8=[[-1.1,-0.4],[1.1,-0.4],[-1.1,0.4],[1.1,0.4]];
  function mountCost(m,r,j,S,yaw,gS,tanH,tanV,kA,dust){
    mountEye(m,S,yaw,gS,hm); const rs=VIEW.rs;
    const be=Math.atan2(S.z-hm.z,S.x-hm.x), hd=Math.max(0.6,Math.hypot(S.x-hm.x,S.z-hm.z)), psi=be-Math.atan(m.x*tanH), pit=Math.atan2(S.y-hm.y,hd)-Math.atan(m.y*tanV);
    const cps=Math.cos(pit), sps=Math.sin(pit), cy=Math.cos(psi), sy=Math.sin(psi);
    const fX=cps*cy, fY=sps, fZ=cps*sy, rX=-sy, rZ=cy, uX=-cy*sps, uY=cps, uZ=-sy*sps;   /* the lens' forward, right and up */
    let I=0;
    for(let i=0;i<rs.length;i++){ const o=rs[i]; if(i===j||(o.gone&&!o.crash)||!o.pos) continue;
      const dx0=o.pos.x-hm.x, dz0=o.pos.z-hm.z; if(dx0*dx0+dz0*dz0>64) continue;
      const fo=Math.cos(o.th||0), go=Math.sin(o.th||0), gy=o.gy!=null?o.gy:o.pos.y-1, top=gy+(o.crash?1.2:1.95);
      for(let w=0;w<2;w++){ const ad=w&&!o.crash?Math.min(4,(o.v||0)*0.35):0, cx=o.pos.x+fo*ad, cz=o.pos.z+go*ad;
        let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9,nf=0;
        for(let c=0;c<4;c++) for(let h=0;h<2;h++){ const a=pc8[c][0], l=pc8[c][1], px=cx+fo*a-go*l-hm.x, py=(h?top:gy)-hm.y, pz=cz+go*a+fo*l-hm.z;
          const zc=px*fX+py*fY+pz*fZ; if(zc>0.05) nf++; const zz=Math.max(zc,0.3);   /* (a corner at or behind the lens plane is projected as if 0.3 m in front: it pushes the box to the frame's edge on its own side) */
          const xn=(px*rX+pz*rZ)/(zz*tanH), yn=(px*uX+py*uY+pz*uZ)/(zz*tanV); if(xn<x0) x0=xn; if(xn>x1) x1=xn; if(yn<y0) y0=yn; if(yn>y1) y1=yn; }
        let cov=0;
        if(nf){ x0=Math.max(-1,x0); x1=Math.min(1,x1); y0=Math.max(-1,y0); y1=Math.min(1,y1); if(x1>x0&&y1>y0) cov=(x1-x0)*(y1-y0)/4; }   /* (all of him behind the lens: nothing) */
        const k=clamp((cov-0.22)/0.2,0,1)*(w?0.7:1); if(k>I) I=k; } }   /* (scale: from 22%, as the QD asked: the cover itself has three rivals in frame; from 12%: the riders ahead in the frame ARE the cover's picture; a rival filling the lens is 20-30%. From 5%, any rider ahead sent the rig up to the high mount and the hysteresis kept it there) */
    let P=m.pref+2.4*I+(m.s<0?1:-1)*clamp((kA||0)*3,-0.06,0.06)+(m.u<2?0.5*clamp((dust||0)-1.2,0,2.2):0);   /* a low lens behind a roosting pack films a wall of dust (milestone 2): the high mount looks down over it. (From 0.6: one or two riders ahead cost nothing,
       so the rig comes back down to the cover's framing as soon as the pack thins: measured on the real race, the dust ahead of seats 7 / 12 is 0.6 / 0.8 at the median and 2.1 / 3.1 at p90) */   /* a right turn ahead (kA > 0) leans a little toward the lens on his right (the composition looks into the turn by itself: xT) */
    const f=r.fr; if(f&&!r.crash){ const c=Math.cos(f.th), s=Math.sin(f.th), lt=(r.lat||0)+(hm.x-S.x)*-s+(hm.z-S.z)*c, over=Math.abs(lt)-(f.hw-0.35); if(over>0) P+=0.25+over*0.5;
      if(groundNear(r,hm.x-S.x,hm.z-S.z)>gS+0.75) P+=0.35; }
    if(VIEW.C.kind==="stadium"&&VIEW.C.layout.floor){ hw2.x=hm.x; hw2.z=hm.z; inFloor(hw2); if(Math.hypot(hw2.x-hm.x,hw2.z-hm.z)>0.3) P+=0.6; }
    /* (brief 84: a battle is two riders: a mount from which the one he chases stands behind his own back costs 1.1) */
    if(shot.victim!=null&&!r.crash){ const q=rs[shot.victim]; if(q&&q.pos&&!q.gone&&q.D>r.D&&q.D-r.D<24){ const dx=q.pos.x-hm.x, dz=q.pos.z-hm.z, L2=dx*dx+dz*dz||1, u=((S.x-hm.x)*dx+(S.z-hm.z)*dz)/L2; if(u>0&&u<1&&hm.y+(q.pos.y+0.35-hm.y)*u-S.y<0.8){ const a=hm.x+dx*u-S.x, b=hm.z+dz*u-S.z; P+=1.1*clamp((0.95-Math.sqrt(a*a+b*b))/0.5,0,1); } } }
    return {cost:P,I:I};
  }
  function rigHero(r,j,dt,snap){
    const K=shot.k, st=j>=0&&VIEW.st?VIEW.st[j]:null, S=r.pos, asp=VIEW.W/Math.max(1,VIEW.H), crash=!!r.crash, th=r.th||0;
    const fovL=lensFov(crash?60:heroFov(r.v),asp,"chase"), tanV=Math.tan(fovL*PI/360), tanH=tanV*asp, xs=clamp(asp/1.78,0.45,1);
    const first=!K.init||snap;
    if(first){ K.hy=new Sd(th); K.mi=-1; K.mT=9; K.hb=new Sd(0); K.hs=new Sd(0); K.hu=new Sd(0); K.hx=new Sd(0); K.hyy=new Sd(0); K.gb=new Sd(0); K.sy=new Sd(S.y); K.py=S.y; K.wasAir=!!r.air; K.vyMin=0; K.shkA=0; K.shkT=9; }
    /* the heading the eye rides: his, smoothed, at most 43 degrees behind */
    let yawS=K.hy.stepA(th,0.38,dt); { const lag=wrapA(yawS-th); if(Math.abs(lag)>0.75){ yawS=th+Math.sign(lag)*0.75; K.hy.x=yawS; } }
    const gS=r.gy!=null?r.gy:S.y-1;
    /* the turn ahead (the mean curvature 5-25 m on, + = right): the composition leans into it, and it prefers the mount that looks into it */
    let kA=0; if(!r.onStart&&!crash&&r.s!=null){ for(let q=5;q<=25;q+=5) kA+=MX.Course.frame(VIEW.C,r.s+q,tmpO).k||0; kA/=5; }
    if(first) K.kA=new Sd(kA); const kS=K.kA.step(kA,0.5,dt);
    /* the mount: the cheapest, with hysteresis */
    const M=crash?[HERO.crash]:HERO.mounts; K.mT+=Math.max(0,dt);
    /* (each mount's cost is smoothed over a quarter second, and a switch needs a clear margin and a dwell: 0.3 and 1.4 s, or 0.35 and 0.5 s when the lens is badly
       blocked; a pack in which every mount is blocked does not make the rig hunt between them) */
    if(first||!K.cs||K.cs.length!==M.length){ K.cs=null; }
    /* the dust ahead: riders 1.5-13 m ahead of him and within 3.5 m of his line throw roost and a dust trail back at a low lens (each weighs by his roost, his speed and how near he is) */
    let dust=0; if(!crash&&!r.onStart){ const fo=Math.cos(th), go=Math.sin(th), rsD=VIEW.rs, stD=VIEW.st; for(let i=0;i<rsD.length;i++){ const o=rsD[i]; if(i===j||o.gone||o.crash||!o.pos) continue;
      const dx=o.pos.x-S.x, dz=o.pos.z-S.z, al=dx*fo+dz*go, ac=Math.abs(-dx*go+dz*fo); if(al<1.5||al>13||ac>3.5) continue; const so=stD&&stD[i];
      dust+=(0.35+(so&&so.roost?Math.min(1,so.roost/6):0)+0.25*Math.min(1,(o.v||0)/14))*(1-al/13)*(1-ac/4.5); } }
    K.dust=dust;
    let best=0, bc=1e9; const costs=[]; for(let i=0;i<M.length;i++){ const c=mountCost(M[i],r,j,S,yawS,gS,tanH,tanV,kS,dust); costs.push(c); }
    if(!K.cs) K.cs=costs.map(c=>c.cost); else { const a=Math.min(1,Math.max(0,dt)/0.25); for(let i=0;i<M.length;i++) K.cs[i]+=(costs[i].cost-K.cs[i])*a; }
    for(let i=0;i<M.length;i++) if(K.cs[i]<bc){ bc=K.cs[i]; best=i; }
    if(first||K.mi<0||K.mi>=M.length) K.mi=best;
    else if(best!==K.mi){ const cc=K.cs[K.mi]; if((bc<cc-0.3&&K.mT>1.8)||(costs[K.mi].I>0.6&&bc<cc-0.45&&K.mT>1.1)){ K.mi=best; K.mT=0; } }   /* (scale: a dwell of 1.8 s, 1.1 s when the lens is badly blocked (was 1.4 / 0.5): the lower, closer mounts meet rivals more often, and the rig hunted 28 times a minute (milestone 2: 14); the push and the lift round a rival do the rest) */
    const m=M[K.mi]; K.mount=m.id; K.lensI=costs[K.mi].I;
    if(first){ K.hb.snap(m.b); K.hs.snap(m.s); K.hu.snap(m.u); K.hx.snap(m.x); K.hyy.snap(m.y); }
    const b=K.hb.step(m.b,0.5,dt), sd=K.hs.step(m.s,0.5,dt), u=K.hu.step(m.u,0.45,dt), xT=clamp(K.hx.step(m.x,0.55,dt)-clamp(kS*2.5,-0.22,0.22),-0.6,0.6)*xs, yT=K.hyy.step(m.y,0.5,dt);
    /* the eye */
    const fx=Math.cos(yawS), fz=Math.sin(yawS);
    /* (scale) the camera keeps up the way a camera bike would: it eases back as he goes faster (2.5 cm a m/s over 10 m/s) and as he accelerates (4 cm a m/s^2), closes in on the brakes
       (his own speed and acceleration, smoothed over half a second: never a jolt, well inside the rig's 12 m/s limit) */
    if(first||!K.vS){ K.vS=new Sd(r.v||0); K.aS=new Sd(0); }
    const vSm=K.vS.step(r.v||0,0.6,dt), aSm=K.aS.step(st&&isFinite(st.acc)?clamp(st.acc,-8,8):0,0.5,dt), pull=crash?0:clamp((vSm-10)*0.025,-0.05,0.15)+clamp(aSm*0.04,-0.06,0.2);   /* (closing in at most 11 cm: a hairpin is slow and on the brakes, and the eye is near him there already) */
    E.x=S.x-fx*(b+pull)-fz*sd; E.z=S.z-fz*(b+pull)+fx*sd;
    { const f=r.fr; if(f&&!crash){ const c=Math.cos(f.th), s=Math.sin(f.th), lt=(r.lat||0)+(E.x-S.x)*-s+(E.z-S.z)*c, lim=Math.max(0.4,f.hw-0.35); if(Math.abs(lt)>lim){ const q=Math.sign(lt)*lim-lt; E.x+=-s*q; E.z+=c*q; } } }   /* over the dirt, never over the blocks */
    /* riders are solid: whatever mount is chosen, a rival's body near the lens pushes it away (out to 2.4 m from his wheelbase segment: a continuous push, so it glides round the
       pack; the vector has the length d: no flash frames, QD motion #4) and lifts it over his head (up to 1.8 m); the subject's own body keeps it 1.6 m away */
    let near=0; const rsA=VIEW.rs, KO=crash?3:2.4, ex0=E.x, ez0=E.z;
    for(let pass=0;pass<2;pass++) for(let i2=0;i2<rsA.length;i2++){ const o=rsA[i2]; if(o===r||(o.gone&&!o.crash)||!o.pos) continue;
      const fo=Math.cos(o.th||0), go=Math.sin(o.th||0); let tq=(E.x-o.pos.x)*fo+(E.z-o.pos.z)*go; tq=clamp(tq,-1.05,1.05);
      let dx=E.x-(o.pos.x+fo*tq), dz=E.z-(o.pos.z+go*tq), d=Math.hypot(dx,dz);
      if(d<KO){ if(d<0.35){ const sg=((E.x-o.pos.x)*-go+(E.z-o.pos.z)*fo)>=0?1:-1; dx=-go*sg*0.35; dz=fo*sg*0.35; d=0.35; }
        const k=(KO-d)/d; E.x+=dx*k; E.z+=dz*k; near=Math.max(near,1-d/KO); } }
    { const fo=Math.cos(th), go=Math.sin(th); let tq=(E.x-S.x)*fo+(E.z-S.z)*go; tq=clamp(tq,-1.05,1.05); const dx=E.x-(S.x+fo*tq), dz=E.z-(S.z+go*tq), d=Math.hypot(dx,dz);
      if(d<1.6&&d>1e-3){ const k=(1.6-d)/d; E.x+=dx*k; E.z+=dz*k; } }
    { const f=r.fr; if(f&&!crash){ const c=Math.cos(f.th), s=Math.sin(f.th), lt=(r.lat||0)+(E.x-S.x)*-s+(E.z-S.z)*c, lim=f.hw+0.3; if(Math.abs(lt)>lim){ const q=Math.sign(lt)*lim-lt; E.x+=-s*q; E.z+=c*q; } } }   /* a push may take it a little over the edge, never into the next lane */
    /* the push itself glides (tau 0.2 s; the hotfix raised it from 0.08): two rivals pushing from either side, or one crossing the lens, never throw the eye a metre in one frame */
    if(first||!K.pxS){ K.pxS=new Sd(E.x-ex0); K.pzS=new Sd(E.z-ez0); } E.x=ex0+K.pxS.step(E.x-ex0,0.2,dt); E.z=ez0+K.pzS.step(E.z-ez0,0.2,dt);
    /* (hotfix, QD milestone 2 defect 6: the rig whipped 3.3-6.4 m in 0.1 s, the view swinging 90 degrees in 3 frames) inside the shot the eye moves round him at most 12 m/s and swings
       round him at most 120 degrees a second; whatever needs more (a mount change, a hairpin's edge, a rival's push) and leaves the eye more than 2.6 m from where the rig wants it is a CUT:
       the eye and the lens snap there, never a whip (at most one cut in 1.5 s unless the eye would be 5 m out: no stutter of cuts) */
    let cut=false;
    { const ox=E.x-S.x, oz=E.z-S.z; K.cutT=(K.cutT==null?9:K.cutT)+Math.max(0,dt);
      if(first||K.ox==null||!(dt>0)){ K.ox=ox; K.oz=oz; }
      else { const lim=12*dt, r0=Math.hypot(K.ox,K.oz), a0=Math.atan2(K.oz,K.ox), rr=r0+clamp(Math.hypot(ox,oz)-r0,-lim,lim), aa=a0+clamp(wrapA(Math.atan2(oz,ox)-a0),-2.1*dt,2.1*dt);
        let nx=Math.cos(aa)*rr, nz=Math.sin(aa)*rr; const mx=nx-K.ox, mz=nz-K.oz, mm=Math.hypot(mx,mz); if(mm>lim){ nx=K.ox+mx*lim/mm; nz=K.oz+mz*lim/mm; }
        if(Math.hypot(ox-nx,oz-nz)>(K.cutT>1.5?2.6:5)){ nx=ox; nz=oz; cut=true; camS.snap=true; K.cutT=0; }
        K.ox=nx; K.oz=nz; }
      E.x=S.x+K.ox; E.z=S.z+K.oz; }
    K.near=K.near===undefined||first?near:K.near+(near-K.near)*Math.min(1,Math.max(0,dt)*6);
    if(VIEW.C.kind==="stadium") inFloor(E);
    const hAir=crash?0:Math.max(0,(r.oy!=null?r.oy:gS)-gS), air=K.air.step(Math.min(4.5,hAir),0.22,dt);
    const gE=groundNear(r,E.x-S.x,E.z-S.z), gBase=crash?gS:0.5*gE+0.5*gS;
    if(first||cut) K.gb.snap(gBase); const gb=K.gb.step(gBase,0.28,dt);
    let yT2=gb+u+0.8*air+1.2*K.near;   /* (scale: at most 1.2 m (it was 1.8 m, a crane over a pack; the milestone 3 plan's C3 asks 0.6 m once its arc search steers round the pack: without it, 0.6 m left a rival 0.8-1.2 m from the lens for seconds at the start). Lifted over a rival's head: a helmet is at 1.95 m) */
    { let need=-1e9; for(let q=1;q<=3;q++){ const t=q*0.25, g=groundNear(r,(E.x-S.x)*(1-t),(E.z-S.z)*(1-t))+0.25; need=Math.max(need,(g-t*S.y)/(1-t)); } if(need>yT2) yT2=need; }   /* he stays in sight over a crest */
    if(first||cut) K.y.snap(yT2); const ys=K.y.step(yT2,0.18,dt);
    const floor=Math.max(gE,groundNear(r,E.x-S.x+fx*0.6,E.z-S.z+fz*0.6),groundNear(r,E.x-S.x-fx*0.6,E.z-S.z-fz*0.6))+0.45;
    E.y=Math.max(ys,floor);
    /* (scale) THE LENS IS NEVER IN A BODY: with the lower, closer mounts a hairpin (the eye squeezed beside him by the track's edge) put it 0.6 m from his back, and a pack at the
       start put a rival 0.8 m from it. The last word: his hip point at least 1.8 m from the lens, every rival's at least 1.4 m, pushed straight away from it (continuous: the push
       is 0 at the boundary), never under the dirt */
    if(!crash){ const keep=(px,py,pz,Dk)=>{ const dx=E.x-px, dy=E.y-py, dz=E.z-pz, d=Math.sqrt(dx*dx+dy*dy+dz*dz); if(d<Dk&&d>1e-4){ const k=Dk/d; E.x=px+dx*k; E.y=py+dy*k; E.z=pz+dz*k; } };
      keep(S.x,S.y,S.z,1.8); const rsK=VIEW.rs; for(let i2=0;i2<rsK.length;i2++){ const o=rsK[i2]; if(o===r||(o.gone&&!o.crash)||!o.pos) continue; keep(o.pos.x,o.pos.y-0.2,o.pos.z,1.4); }
      E.y=Math.max(E.y,floor); }
    duck(K,S,dt);
    /* a landing: the camera drops with the bike and comes back (a soft shake) */
    const vy=dt>0?(S.y-K.py)/dt:0; K.py=S.y; if(r.air){ if(!K.wasAir) K.vyMin=0; K.vyMin=Math.min(K.vyMin,vy); }
    if(K.wasAir&&!r.air&&!crash){ K.shkA=clamp(-K.vyMin*0.017,0.03,0.14); K.shkT=0; }
    K.wasAir=!!r.air; K.shkT+=Math.max(0,dt);
    const shk=calmAuto()?0:K.shkA*Math.exp(-K.shkT/0.2)*Math.sin(K.shkT*TAU*3.1); E.y+=shk;   /* (the calm cameraman: no shake on a landing) */
    /* the aim: his hip point at the mount's place on screen */
    /* (no lag on the aim: a landing drops him 8 m/s at 2.3 m from the lens, and any smoothing of the angles let him slide to the frame's edge; only his height is lightly
       smoothed, so the suspension's bob over the whoops does not shake the frame) */
    if(first){ K.sy.snap(S.y); K.roll.snap(0); K.init=true; }
    const syS=K.sy.step(S.y,0.05,dt), be=Math.atan2(S.z-E.z,S.x-E.x), hd=Math.max(0.6,Math.hypot(S.x-E.x,S.z-E.z)), el=Math.atan2(syS-E.y,hd);
    /* (the audit: half the picture black or empty sky) the lens does not tilt up beyond the horizon (a stadium's rim): in a jump only as far as keeps him in the upper part of the frame */
    if(first||!K.pu) K.pu=new Sd(0.8); const capB=VIEW.C.kind==='stadium'?0.2:0.05, pUp=K.pu.step(crash?0.8:air>1.0?Math.max(capB,el-Math.atan(0.7*tanV)):capB,0.3,dt);   /* (capB: the horizon, or a stadium's rim, stays at about the middle of the frame: the sky is not more than about half of it) */
    let psi=be-Math.atan(xT*tanH); const pit=clamp(el-Math.atan(yT*tanV),-0.7,pUp)+shk*0.4, cp=Math.cos(pit);
    /* (scale) the lens pans at most 115 degrees a second inside the shot (a camera operator's pan): a mount change, a hairpin at walking pace or a rival's push close to the lens no
       longer swing the view faster than the eye may move round him (the hotfix's 120 degrees a second); the tilt is not held back (a landing drops him fast, he stays in frame) */
    if(first||cut||K.psiL==null||!(dt>0)) K.psiL=psi; else { const lim=2.0*dt; psi=K.psiL+clamp(wrapA(psi-K.psiL),-lim,lim); K.psiL=psi; }
    T.set(E.x+Math.cos(psi)*cp*14,E.y+Math.sin(pit)*14,E.z+Math.sin(psi)*cp*14);
    cFocus.copy(S);
    const lean=st?st.lean:(r.lean||0), roll=K.roll.step(crash?0:clamp(lean*0.22,-0.12,0.12),0.35,dt);   /* the bike's lean banks it a little in a berm */
    RG.fov=crash?60:heroFov(r.v); RG.roll=roll; RG.near=0.5; RG.clr=0.4; RG.follow=true;
  }
  /* THE TV SHOT OF A BATTLE (fix 7: the action layer's shots): one rig, five looks (HOLD / mkAct). "side" and "ahead" are fixed trackside long lenses (a crew's spot: beside the line, 16-44 m from it, ahead of the
     pair, panning and zooming with them: real TV's main look); "turn" and "jump" are the same long lens standing at a corner's berm or beside a jump (cornerCam / jumpCam / featCam); "behind" is a camera bike
     following the pair 7-15 m back, a little to the side and two metres up. Whatever the look: the aim leads the riders by a third of a second (the operator anticipates) and follows with a lag (a damped pan,
     0.2-0.32 s, its own angular speed fed forward), the lens is COMPUTED from where every rider of the shot is (both bike ends, tyres and helmets, 14% and one degree of margin: BOTH riders of a battle stay in
     the frame) and zooms OUT at once but IN slowly (an operator catches the action first), the horizon stays level, and a handheld camera wobbles a few hundredths of a degree (deterministic, a function of the
     race clock). It costs a few dozen multiplications a frame. */
  const aF=new THREE.Vector3(), aR=new THREE.Vector3(), aU=new THREE.Vector3(), aV=new THREE.Vector3();
  const ACT_LENS={side:[7,34],ahead:[7,30],turn:[8,42],jump:[9,52],behind:[24,44]};
  function actSubjects(j){ const rs=VIEW.rs, o=[]; const add=i=>{ const q=rs[i]; if(q&&q.pos&&!q.gone&&o.indexOf(q)<0) o.push(q); }; add(j); if(shot.victim!=null) add(shot.victim); if(shot.extra) shot.extra.forEach(add); return o; }
  function rigAct(r,j,dt,snap){
    const K=shot.k, asp=VIEW.W/Math.max(1,VIEW.H), style=shot.style||"side", first=!K.init||snap, port=asp<1, sub=actSubjects(j); if(!sub.length) sub.push(r);
    const n=sub.length; let cx=0,cy=0,cz=0,vx=0,vz=0,latM=0,rear=sub[0],front=sub[0];
    for(let i=0;i<n;i++){ const o=sub[i], sp=o.v||0; cx+=o.pos.x; cy+=o.pos.y; cz+=o.pos.z; vx+=Math.cos(o.th||0)*sp; vz+=Math.sin(o.th||0)*sp; latM+=o.lat||0; if(o.D<rear.D) rear=o; if(o.D>front.D) front=o; }
    cx/=n; cy/=n; cz/=n; vx/=n; vz/=n; latM/=n;
    /* the eye */
    if(style==="behind"){
      const vv=Math.max(6,rear.v||0), spread=Math.max(0,front.D-rear.D), hw=rear.fr?rear.fr.hw:5;
      if(first||+VIEW.T-(K.bkT||0)>0.3){ K.bkT=+VIEW.T; const m=first?-1:clearDist(VIEW.C,(E.x+rear.pos.x)/2,(E.z+rear.pos.z)/2); K.bkG=m>0.7?Math.max(0.55,(K.bkG||1)-0.15):Math.min(1,(K.bkG||1)+0.08); }   /* (brief 84: in a tight turn the line from the camera bike to the pair crosses the inside of it, the fence and the people there: it closes up) */
      const back=clamp(5.0+spread*0.35+Math.max(0,vv-12)*0.12,5.4,9)*(K.bkG||1);
      if(first||K.bSide===undefined) K.bSide=latM>0?-1:1;   /* the side of the track's middle */
      const latE=clamp(latM+K.bSide*2.3,-(hw-0.7),hw-0.7);
      if(first){ K.eD=new Sd(rear.D-back); K.eD.v=vv; K.eL=new Sd(latE); K.eH=new Sd(0); }   /* (brief 84: from the first frame where it will ride; it began 0.45 s of his speed too far forward, beside the rear rider) */
      const eD=K.eD.step(rear.D+vv*0.45-back,0.45,dt), eL=K.eL.step(latE,0.6,dt), pc=pathAt(eD,eL,pa);   /* (fed forward by his speed: no lag: the camera bike keeps its distance) */
      E.x=pc.x; E.z=pc.z; const ex0=E.x, ez0=E.z;
      let near=0; for(let i=0;i<VIEW.rs.length;i++){ const o=VIEW.rs[i]; if((o.gone&&!o.crash)||!o.pos) continue; const fo=Math.cos(o.th||0), go=Math.sin(o.th||0); let tq=(E.x-o.pos.x)*fo+(E.z-o.pos.z)*go; tq=clamp(tq,-1.05,1.05);
        let dx=E.x-(o.pos.x+fo*tq), dz=E.z-(o.pos.z+go*tq), d=Math.hypot(dx,dz); if(d<2.4){ if(d<0.35){ dx=-go*0.35; dz=fo*0.35; d=0.35; } const k=(2.4-d)/d; E.x+=dx*k; E.z+=dz*k; near=Math.max(near,1-d/2.4); } }   /* riders are solid: a rider close to the lens pushes it away and lifts it over his head */
      if(first||!K.pxS){ K.pxS=new Sd(E.x-ex0); K.pzS=new Sd(E.z-ez0); } E.x=ex0+K.pxS.step(E.x-ex0,0.22,dt); E.z=ez0+K.pzS.step(E.z-ez0,0.22,dt);   /* (the audit: the push glides, as the hero chase's: a rider who overtook the camera bike threw it 3.5 m to the other side in one frame) */
      if(VIEW.C.kind==="stadium") inFloor(E);
      const hAir=Math.max(0,(rear.oy!=null&&rear.gy!=null?rear.oy-rear.gy:0)), gE=floorFine(E.x,E.z,rear.pos.y);
      /* (the calm cameraman: up a hill the camera bike climbs with the ground under it (its slope fed forward), instead of lagging two metres under its height and being lifted cell by cell) */
      let ff=0; if(calmAuto()&&dt>0){ if(K.pgP!=null){ const rt=(pc.g-K.pgP)/dt; K.pgR=K.pgR==null?rt:K.pgR+(rt-K.pgR)*Math.min(1,dt/0.15); ff=clamp(K.pgR*0.35,-2.5,3); } K.pgP=pc.g; }
      const yT0=Math.max(pc.g,gE)+2.1+clamp((back-8)*0.12,0,0.7)+0.4*Math.min(2.5,hAir)+1.2*near, yT=yT0+bikeUp(K,first,dt,first||!(+VIEW.T-K.bkWT<0.1)?(K.bkWT=+VIEW.T,K.bkW=bikeLift(yT0,eD,eL,sub,n,trackY)):K.bkW);   /* (2026-12-28: over a rise between it and them, the bike's lens rises until their wheels show: r3d-camfix.js) */
      if(first) K.eH.snap(yT); const yH=K.eH.step(yT+ff,0.35,dt); if(calmAuto()&&yH<gE+0.55){ K.eH.x=gE+0.55; if(K.eH.v<0) K.eH.v=0; } E.y=Math.max(yH,gE+0.55); duck(K,rear.pos,dt);
    } else if(shot.cam) E.copy(shot.cam); else E.copy(shot.cam=trackCam(r.s||0,3));
    /* (brief 84: the shot's own rider is an eighth of the picture's height at least: where the two are too far apart for that, the aim goes toward him and the other may leave the picture) */
    const dR=Math.max(3,Math.sqrt((r.pos.x-E.x)*(r.pos.x-E.x)+(r.pos.y-E.y)*(r.pos.y-E.y)+(r.pos.z-E.z)*(r.pos.z-E.z))), zk=szK(), capF=2*Math.atan(1.85/(2*dR*(n>1?0.128:0.138)*zk));
    if(n>1){ const hiL=(ACT_LENS[style]||ACT_LENS.side)[1]*(port?1.5:1), fM=Math.min(port?Math.min(70,hiL):hiL,Math.max(5,capF*R2D)), hw=Math.min(0.62*asp*1.85/(2*0.128*zk),0.62*asp*dR*Math.tan(fM*PI/360)), ox=cx-r.pos.x, oz=cz-r.pos.z, o1=Math.sqrt(ox*ox+oz*oz); if(o1>hw){ const k=hw/o1; cx=r.pos.x+ox*k; cz=r.pos.z+oz*k; cy=r.pos.y+(cy-r.pos.y)*k; } }
    /* the aim: a point a third of a second ahead of the riders' middle, followed with the operator's lag (its own angular speed fed forward: the pan keeps up with a pair riding past the lens) */
    const tauP=style==="behind"?0.3:(style==="turn"||style==="jump")?0.2:0.32, lead=0.3;
    /* (the aim also leads the riders' climb and fall: a pair going up a jump face is followed up, not caught late) */
    const vyc=first||dt<=0?0:(cy-K.pcy)/dt; K.pcy=cy; K.vyS=(K.vyS||0)+(vyc-(K.vyS||0))*Math.min(1,dt/0.12);
    const tx=cx+vx*lead, tz=cz+vz*lead, ty=cy+0.1+clamp(K.vyS*lead,-2.4,2.4);
    const dx=tx-E.x, dz=tz-E.z, d2=Math.max(1,dx*dx+dz*dz), hd=Math.sqrt(d2), om=clamp((dx*vz-dz*vx)/d2,-1.2,1.2);
    const yawT=Math.atan2(dz,dx)+om*tauP, pitT=Math.atan2(ty-E.y,hd);
    if(first){ K.yaw.snap(yawT); K.pitch.snap(pitT); }
    const yaw=K.yaw.stepA(yawT,tauP,dt), pit=K.pitch.step(pitT,tauP,dt), cp=Math.cos(pit);
    aF.set(Math.cos(yaw)*cp,Math.sin(pit),Math.sin(yaw)*cp); aR.set(-Math.sin(yaw),0,Math.cos(yaw)); aU.crossVectors(aR,aF);
    /* the lens: the angles of every rider's ends (wheels, tyres, helmet) from where the camera really points */
    let hx=0,hy=0;
    for(let i=0;i<n;i++){ const o=sub[i], fo=Math.cos(o.th||0), go=Math.sin(o.th||0);
      for(let e=-1;e<=1;e+=2) for(let h=0;h<2;h++){ aV.set(o.pos.x+fo*1.15*e-E.x,o.pos.y+(h?1.3:-1.05)-E.y,o.pos.z+go*1.15*e-E.z);
        const z=Math.max(0.8,aV.dot(aF)), ax=Math.abs(Math.atan2(aV.dot(aR),z)), ay=Math.abs(Math.atan2(aV.dot(aU),z)); if(ax>hx) hx=ax; if(ay>hy) hy=ay; } }
    const lens=ACT_LENS[style]||ACT_LENS.side, need=Math.max(hy,Math.atan(Math.tan(Math.min(hx,1.4))/asp))*2*1.16+0.0175, lo=lens[0], hi=port?Math.min(70,lens[1]*1.5):lens[1], want=Math.min(clamp(need*R2D,lo,hi),Math.max(5,capF*R2D));
    let wA=want; if(calmAuto()&&style!=="behind"&&(r.v||0)>3&&!r.crash){ const ux=Math.cos(r.th||0), uz=Math.sin(r.th||0), wx=E.x-r.pos.x, wz=E.z-r.pos.z; if(wx*ux+wz*uz>0){ const dm=Math.max(3,Math.abs(wx*uz-wz*ux)), cS=Math.max(5,2*Math.atan(1.85/(2*dR*0.09*zk))*R2D); wA=Math.max(want,Math.min(clamp(need*R2D*Math.min(2,dR/dm),lo,hi),cS)); } }   /* (the calm cameraman: a rider coming at the lens, it is set for where he will be closest; it closes in only once he rides away) */
    if(first) K.fv=new Sd(calmAuto()?wA:Math.min(clamp(want*1.25,lo,hi),Math.max(5,capF*R2D))); let fv=K.fv.step(wA,wA>K.fv.x?0.2:1.4,dt); { const mx=Math.max(wA,Math.max(5,capF*R2D))*1.04; if(fv>mx) fv=K.fv.x=mx; }   /* zooms out fast, in slowly, but never so slowly that he gets small while he rides away (brief 84) */
    K.clip=need*R2D>hi*1.04?(K.clip||0)+Math.max(0,dt):Math.max(0,(K.clip||0)-2*Math.max(0,dt)); if(K.clip>1.4) shot.out=Math.max(shot.out||0,2);   /* the lens cannot hold them (too far apart): the director ends the shot */
    /* a handheld camera's wobble (a long lens shows it most; the camera bike's more): deterministic */
    let wy=0, wp=0; if(motion()==="full"){ const t=+VIEW.T||0, a=(style==="behind"?0.0016:0.0011)*(0.6+fv/45); wy=a*(Math.sin(t*1.9+1.3)*0.6+Math.sin(t*3.7)*0.4); wp=a*(Math.sin(t*2.3+0.4)*0.6+Math.sin(t*4.1+2.0)*0.4); }
    if(first){ K.init=true; }
    const yw=yaw+wy, pw=pit+wp, cw=Math.cos(pw);
    T.set(E.x+Math.cos(yw)*cw*30,E.y+Math.sin(pw)*30,E.z+Math.sin(yw)*cw*30); cFocus.set(cx,cy,cz);
    RG.fov=fv; RG.roll=0; RG.near=0.5; RG.clr=style==="behind"?0.6:style==="turn"||style==="jump"?0.55:1.2; RG.follow=false;
    shot.fovNeed=need*R2D;
  }
  /* onboard: the rider's eyes just in front of the helmet, over the bars; the bike's roll and pitch softened (a helmet camera is stabilised), looking into the corner */
  const oEul=new THREE.Euler(0,0,0,"YZX"), oQ=new THREE.Quaternion(), oV=new THREE.Vector3();
  function rigOnboard(r,j,dt,snap){
    const K=shot.k, st=VIEW.st&&VIEW.st[j], S=r.pos;
    const look=pathAt(r.D+Math.max(3,(r.v||8)*0.32),r.lat,pb);
    if(!K.init||snap){ K.yaw.snap(look.th); K.pitch.snap(0); K.roll.snap(0); K.init=true; }
    const yaw=K.yaw.stepA(look.th,0.1,dt), pitchB=st?st.pitch:0, pitch=K.pitch.step(pitchB*0.8-0.1,0.09,dt), lean=st?st.lean:(r.lean||0), roll=K.roll.step(lean*0.45,0.14,dt);
    if(st&&st.visible){ oEul.set(st.lean,st.yaw,st.pitch,"YZX"); oQ.setFromEuler(oEul); oV.set(0.4,1.32,0).applyQuaternion(oQ); E.set(st.x+oV.x,st.y+oV.y,st.z+oV.z); }   /* on the bars: rigid on the bike's own frame, whatever it does in the air (the rider's helmet is behind the lens) */
    else { const p=pathAt(r.D+0.15,r.lat,pa), cy0=Math.cos(yaw), sy0=Math.sin(yaw); E.set(p.x+cy0*0.4,(r.oy!=null?r.oy:S.y-1)+1.32,p.z+sy0*0.4); }
    if(r.fr&&!r.crash) E.y=Math.max(E.y,groundNear(r,E.x-S.x,E.z-S.z)+0.25);   /* never below the dirt on a landing (QD motion #12: it dipped 13 cm) */
    const cp=Math.cos(pitch); T.set(E.x+Math.cos(yaw)*cp*20,E.y+Math.sin(pitch)*20,E.z+Math.sin(yaw)*cp*20);
    cFocus.copy(T);
    RG.fov=82; RG.roll=roll; RG.near=0.1; RG.clr=0.3; RG.follow=true;
  }
  /* the stadium-wide: a fixed high spot on the stands, a slow crane along them, the aim between the course's middle and the pack */
  function rigWide(r,j,dt,snap,o){
    const K=shot.k, asp=VIEW.W/Math.max(1,VIEW.H), port=asp<1;
    if(!shot.wide){ shot.wide=wideSpot(wideSide++); }
    const w=shot.wide;
    if(w.at&&!port){ K.drift+=Math.max(0,dt)*0.011*(w.a>PI?-1:1); E.copy(w.at(w.a+K.drift)); } else E.copy(w.pos);   /* a slow crane along the stands */
    /* the pack's middle (the riders racing, the leader's end weighted a little) */
    let sx=0,sz=0,n=0,minx=1e9,maxx=-1e9,minz=1e9,maxz=-1e9; VIEW.rs.forEach(x=>{ if(x.gone||!x.pos) return; sx+=x.pos.x; sz+=x.pos.z; n++; minx=Math.min(minx,x.pos.x); maxx=Math.max(maxx,x.pos.x); minz=Math.min(minz,x.pos.z); maxz=Math.max(maxz,x.pos.z); });
    if(!n){ sx=w.mid.x; sz=w.mid.z; n=1; minx=maxx=sx; minz=maxz=sz; } else { sx/=n; sz/=n; }
    const keep=port?0.92:0.5, tx=lerp(w.mid.x,sx,keep), tz=lerp(w.mid.z,sz,keep), ty=terrainAt(tx,tz,0)+0.4;
    if(!K.init||snap){ K.tx.snap(tx); K.ty.snap(ty); K.tz.snap(tz); K.init=true; }
    T.set(K.tx.step(tx,1.4,dt),K.ty.step(ty,1.4,dt),K.tz.step(tz,1.4,dt));
    cFocus.copy(T);
    /* the lens: the whole course in a landscape frame (46 degrees: the stadium_aerial preset's 50 a little tighter, the aim halfway to the pack (milestone 2: the pack was a few pixels wide)); on a phone, the pack's width */
    const dist=E.distanceTo(T); let fov=46;
    if(port){ const wid=Math.max(18,Math.hypot(maxx-minx,maxz-minz)*1.2+12); fov=clamp(2*Math.atan(wid/asp/(2*dist))*R2D,24,72); }
    RG.fov=fov; RG.roll=0; RG.near=0.5; RG.clr=2.5; RG.follow=false;
  }
  /* THE BROADCAST (milestone 2: the camera button's "Broadcast" and the director's once-a-lap establishing shot; the CEO's elevated stadium view, Reference_Crops/broadcast_overview):
     a TV camera on a platform in the stands, 6.5 m over the seats where they are about 10 m high (the lower bowl), on a rail along a long side of the stadium. It dollies slowly
     with the action (tau 3 s), pans with the pack round its rider (a damped follower led by their speed) and zooms so the pack fills about 60% of the frame's width (12-42 degrees
     vertical); it changes sides (a cut) only when the pack comes too close under it or too far across the floor, at most every 5 s. Outdoors: a tower over the terrain. */
  let RAILS=null;
  function bcastRails(){
    if(RAILS) return RAILS;
    const C=VIEW.C, F=C.layout&&C.layout.floor, BY=VIEW.world&&VIEW.world.ctx&&VIEW.world.ctx.bowlY; RAILS=[];
    if(C.kind==="stadium"&&F&&BY){ const cx=(F[0]+F[1])/2;
      for(const sd of [1,-1]){ const z0=sd>0?F[3]:F[2]; let z=z0+sd*6;
        for(let d=6;d<=60;d+=1){ z=z0+sd*d; const b=BY(cx,z); if(b&&b.y>=9.5) break; }
        RAILS.push({z:z,x0:F[0]+26,x1:F[1]-26,side:sd}); } }
    return RAILS;
  }
  const bT=new THREE.Vector3(), bV=new THREE.Vector3();
  function rigBroadcast(r,j,dt,snap){
    const K=shot.k, rs=VIEW.rs, asp=VIEW.W/Math.max(1,VIEW.H), est=shot.why==="wide", BY=VIEW.world&&VIEW.world.ctx&&VIEW.world.ctx.bowlY;
    /* the pack round the rider: everyone within 30 m of race distance (the rider counts three times), its middle and its size */
    let sx=0,sy=0,sz=0,sw=0; const D0=r.D||0;
    for(let i=0;i<rs.length;i++){ const o=rs[i]; if((o.gone&&!o.crash)||!o.pos) continue; if(i!==j&&Math.abs((o.D||0)-D0)>30) continue; const w=i===j?3:1; sx+=o.pos.x*w; sy+=(o.gy!=null?o.gy:o.pos.y-1)*w; sz+=o.pos.z*w; sw+=w; }
    if(!sw){ sx=r.pos.x; sy=r.pos.y-1; sz=r.pos.z; sw=1; } sx/=sw; sy/=sw; sz/=sw;
    let ext=0; for(let i=0;i<rs.length;i++){ const o=rs[i]; if((o.gone&&!o.crash)||!o.pos) continue; if(i!==j&&Math.abs((o.D||0)-D0)>30) continue; ext=Math.max(ext,Math.hypot(o.pos.x-sx,o.pos.z-sz)); }
    ext=Math.min(ext,40);
    const v=r.v||0, th=r.th||0, R=bcastRails(), cr=!R.length&&!!shot.cam;   /* (cr: the crane outdoors, brief 84: near the pack, so the pack may draw the aim only so far that its first rider stays in the picture, and the pan is quicker) */
    if(cr){ const lim=0.55*asp*1.85/(2*0.082*szK()), ox=sx-r.pos.x, oz=sz-r.pos.z, o1=Math.sqrt(ox*ox+oz*oz); if(o1>lim){ const k=lim/o1; sx=r.pos.x+ox*k; sz=r.pos.z+oz*k; } }
    const ld=cr?0.55:0.45, tau=cr?0.45:0.9; bT.set(sx+Math.cos(th)*v*ld,(cr?craneY(sy,r.gy!=null?r.gy:r.pos.y-1):sy)+0.6,sz+Math.sin(th)*v*ld);   /* led by the pack's speed: the pan never trails */
    /* the eye: a rail in the stands (or the outdoor tower) */
    K.bt=(K.bt||0)+Math.max(0,dt);
    if(R.length){
      const eyeOn=(ri,x)=>{ const rl=R[ri], xx=clamp(x,rl.x0,rl.x1), b=BY(xx,rl.z); return bV.set(xx,(b?Math.max(b.y,0):10)+6.5,rl.z); };
      const score=ri=>{ const e=eyeOn(ri,bT.x*0.6), d=Math.hypot(e.x-bT.x,e.z-bT.z), dep=Math.atan2(e.y-bT.y,d)*R2D; return Math.abs(d-55)*0.035+(d<35?(35-d)*0.06:0)+(dep<10?(10-dep)*0.1:0)+(dep>32?(dep-32)*0.1:0)-(ri===K.ri?0.6:0); };   /* across the floor (about 55 m), looking down 10-32 degrees: the far stands behind the pack */
      if(K.ri===undefined||snap){ K.ri=score(0)<=score(1)?0:1; K.bt=0; K.ex=new Sd(clamp(bT.x*0.6,R[K.ri].x0,R[K.ri].x1)); K.init=false; }
      else if(K.bt>5&&R.length>1&&!calmAuto()){ const o=1-K.ri;   /* (the calm cameraman: no jump to the far stands inside a shot (it crosses the line); the shot ends when its riders are specks) */ if(score(o)<score(K.ri)-0.25){ K.ri=o; K.bt=0; K.ex=new Sd(clamp(bT.x*0.6,R[o].x0,R[o].x1)); K.init=false; camS.snap=true; } }   /* a cut to the other side */
      const ex=K.ex.step(clamp(bT.x*0.6,R[K.ri].x0,R[K.ri].x1),3.0,dt); E.copy(eyeOn(K.ri,ex));
    } else if(shot.cam) E.copy(shot.cam); else { if(!shot.wide) shot.wide=wideSpot(0); E.copy(shot.wide.pos); }
    /* the pan and the zoom */
    if(!K.init){ K.tx.snap(bT.x); K.ty.snap(bT.y); K.tz.snap(bT.z); }
    T.set(K.tx.step(bT.x,tau,dt),K.ty.step(bT.y,0.9,dt),K.tz.step(bT.z,tau,dt));
    const dist=Math.max(8,E.distanceTo(T)), wantW=clamp(ext*1.6+12,est&&!cr?60:cr?26:20,est&&!cr?110:70), hf=2*Math.atan(wantW/2/dist);   /* (the pack over about 60% of the frame's width, as in the CEO's broadcast reference: at ext*2+16 it filled a third) */
    let vf=clamp(2*Math.atan(Math.tan(hf/2)/Math.max(0.56,asp))*R2D,cr?9:12,est?50:42); if(cr) vf=Math.max(9,Math.min(vf,2*Math.atan(1.85/(2*Math.max(12,E.distanceTo(r.pos))*0.082*szK()))*R2D));   /* (brief 84: from the crane every rider of the pack is a twelfth of the picture's height at least) */
    /* THE LIGHTS IN THE FRAME (milestone 2 polish, director note N6, the CEO's broadcast reference): the establishing frame and the first 5 s of the Broadcast button widen
       (at most 60 degrees) and tilt so the lowest light bank within 26 degrees of the aim sits in the top of the frame, the pack at about a fifth of the height; then the lens closes in */
    let lift=0; const LB=VIEW.world&&VIEW.world.ctx&&VIEW.world.ctx.lightBanks;
    if(LB&&LB.length&&(est||shot.t<5)){
      const dx=T.x-E.x, dz=T.z-E.z, dh=Math.max(1,Math.hypot(dx,dz)), yaw=Math.atan2(dz,dx), ep=Math.atan2(T.y-E.y,dh); let eb=1e9;
      for(const b of LB){ const bx=b[0]-E.x, bz=b[2]-E.z, bh=Math.hypot(bx,bz); if(bh<dh+10) continue; const dy=wrapA(Math.atan2(bz,bx)-yaw); if(Math.abs(dy)>0.45) continue; eb=Math.min(eb,Math.atan2(b[1]-E.y,bh)); }
      K.bk=eb<1e8?[+(eb*R2D).toFixed(1),+(ep*R2D).toFixed(1)]:null; if(eb<1e8){ const need=(eb+0.075-ep)/0.76*R2D; if(need<=60){ vf=Math.max(vf,need); lift=1; } } }
    if(calmAuto()){ const cap=2*Math.atan(1.85/(2*Math.max(12,dist,E.distanceTo(r.pos))*0.08))*R2D; if(vf>cap){ vf=cap; lift=0; } }   /* (the calm cameraman: the wide picture from the stands frames the pack, every rider a twelfth of the picture's height: never the empty floor) */
    if(!K.init){ K.zoom.snap(vf); K.lift.snap(lift); K.init=true; } vf=K.zoom.step(vf,1.0,dt); const lf=K.lift.step(lift,1.2,dt);
    T.y+=Math.tan(((cr?CRANE_AIM:0.06)+0.23*lf)*vf*PI/180)*dist; K.crane=cr;   /* the pack a little below the middle: the stands and the lights above it (lower still while a light bank is framed: the pack at about a fifth of the height); outdoors the crane aims lower (no stands, the hill: r3d-camfix.js) */
    cFocus.copy(T);
    RG.fov=vf; RG.roll=0; RG.near=0.5; RG.clr=2.5; RG.follow=false;
  }
  /* a heli / crane shot (kept for tests): behind and above, inside the wall */
  function rigHeli(r,j,dt,snap){
    const K=shot.k, S=r.pos, th=r.th||0;
    tv4.set(S.x-Math.cos(th)*16,Math.max(S.y+10,(r.gy||0)+1.9),S.z-Math.sin(th)*16); if(VIEW.C.kind==="stadium"&&VIEW.C.layout.floor){ const p=inFloor({x:tv4.x,z:tv4.z}); tv4.x=p.x; tv4.z=p.z; } safeCam(tv4,3.5);
    if(!K.init||snap){ K.tx.snap(tv4.x); K.ty.snap(tv4.y); K.tz.snap(tv4.z); K.init=true; }
    E.set(K.tx.step(tv4.x,0.4,dt),K.ty.step(tv4.y,0.4,dt),K.tz.step(tv4.z,0.4,dt)); safeCam(E,3.5);
    T.set(S.x+Math.cos(th)*3,S.y-0.5,S.z+Math.sin(th)*3); cFocus.copy(S);
    RG.fov=40; RG.roll=0; RG.near=0.5; RG.clr=3.5; RG.follow=false;
  }
  /* every fixed spot: the gate, the holeshot, the broadcast trackside, the corner, the whoops, the jump, the crash, the yellow flag, the line.
     The camera stands still (kept clear of the dirt); the aim is a damped pan after the subject (and the pack round him), the lens a long
     lens that frames them */
  function rigSpot(sh,r,j,dt,snap){
    const K=shot.k, asp=VIEW.W/Math.max(1,VIEW.H), rs=VIEW.rs;
    if(!shot.cam) shot.cam=trackCam(r.s||0,3);
    E.copy(shot.cam); const low=sh==="corner"||sh==="jump"||sh==="whoops"; safeCam(E,low?0.55:1.2);
    tv4.copy(r.pos); let spread=0, base=sh==="whoops"?6:sh==="jump"?6.5:sh==="turn1"?10:sh==="line"?3.2:sh==="crash"?2.6:sh==="corner"?4.5:2.4, vel=1;
    const cr=sh==="crash"?r.crash:null;
    if(cr){ /* the crash: tight on the rider and the bike while it happens; once the rider is down the marshal's yellow flag joins the frame */
      const t=VIEW.T-cr.T, bp=r.bikeP;
      if(bp){ tv4.lerp(bp,0.35+0.15*sstep(0.6,1.6,t)); spread=Math.min(9,bp.distanceTo(r.pos))*0.9; }   /* (rider and bike both in the frame: the aim moves toward the bike once the two have parted company) */
      if(VIEW.marshal&&VIEW.marshal.grp.visible){ const mp=VIEW.marshal.grp.position, k=sstep(1.3,2.6,t), dm=Math.hypot(mp.x-r.pos.x,mp.z-r.pos.z);
        if(dm<22){ tv4.x+=(mp.x-tv4.x)*0.32*k; tv4.y+=(mp.y+1.5-tv4.y)*0.32*k; tv4.z+=(mp.z-tv4.z)*0.32*k; spread=Math.max(spread,Math.min(9,dm*0.7)*k); } }
      base=2.2; vel=0;
    }
    else if(sh==="crash"){ /* the rider is up and riding off (the tail of a remount) or the look-ahead: the rider and a little of the road ahead of him, a wider lens as he gains speed */
      const P=r.crashPlan, near=P&&P.cz&&!P.cz.late&&P.D!=null?1-sstep(1.1,2.1,(P.D-r.D)/Math.max(5,r.v||0)):0, wa=0.25-0.13*near;   /* (brief 98: the mistake has to be seen: the lens closes in on him for the last second or two before he goes down: about 11 m across, 13 on a jump, it was 19) */
      const ah=pathAt(r.D+Math.max(3,(r.v||0)*0.9),r.lat,pb); tv4.x+=(ah.x-tv4.x)*wa; tv4.z+=(ah.z-tv4.z)*wa; spread=Math.min(10,(r.v||0)*0.9+2)*(1-(P&&P.A?0.5:0.68)*near); base=3.0; vel=0.5; }
    else if(shot.victim!=null&&rs[shot.victim]&&rs[shot.victim].pos){ tv4.lerp(rs[shot.victim].pos,0.45); spread=Math.min(14,rs[shot.victim].pos.distanceTo(r.pos)); }
    else if(sh==="line"&&VIEW.world.fin){ /* the flagger's flag in the frame with the rider */
      const fp=VIEW.world.fin.flagAt, dm=Math.hypot(fp.x-r.pos.x,fp.z-r.pos.z); tv4.set(tv4.x+(fp.x-tv4.x)*0.4,tv4.y+(fp.y+1.6-tv4.y)*0.4,tv4.z+(fp.z-tv4.z)*0.4); spread=Math.min(18,dm*0.9+2); }
    else if(shot.why==="yellow"&&VIEW.marshal&&VIEW.marshal.grp.visible){ /* the yellow section: the marshal waving the flag, the riders coming through
        (the riders join the frame as they arrive; a rider still far off doesn't pull the marshal out of it) */
      const mp=VIEW.marshal.grp.position, dm=Math.hypot(mp.x-r.pos.x,mp.z-r.pos.z);
      if(dm<26){ tv4.set((tv4.x+mp.x)/2,(tv4.y+mp.y+1.4)/2,(tv4.z+mp.z)/2); spread=Math.min(14,dm*0.8); }
      else if(VIEW.yellow){ const sp=secPt(VIEW.yellow.s,1); tv4.set((sp.x+mp.x)/2,(sp.y+mp.y+1.3)/2,(sp.z+mp.z)/2); spread=Math.min(8,Math.hypot(sp.x-mp.x,sp.z-mp.z)); }   /* the section and the flag, waiting for the riders */
      else { const k=4/dm; tv4.set(mp.x+(r.pos.x-mp.x)*k,mp.y+1.3,mp.z+(r.pos.z-mp.z)*k); spread=4; } }
    else if(!cr&&sh!=="gate"&&sh!=="line"){ /* the pack round him: the aim moves toward the riders within 12 m of him along the lap, the lens takes them in */
      let gx=0,gy=0,gz=0,gn=0,gd=0; rs.forEach((x,q)=>{ if(q===j||x.gone||!x.pos||x.crash) return; const dd=Math.abs(x.D-r.D); if(dd>14) return; gx+=x.pos.x; gy+=x.pos.y; gz+=x.pos.z; gn++; gd=Math.max(gd,x.pos.distanceTo(r.pos)); });
      if(gn){ const k=Math.min(sh==="jump"||sh==="whoops"?0.2:0.5,gn*0.18); tv4.x+=(gx/gn-tv4.x)*k; tv4.y+=(gy/gn-tv4.y)*k; tv4.z+=(gz/gn-tv4.z)*k; spread=Math.min(sh==="track"?8:14,gd*0.9); } }
    if(sh!=="crash"&&shot.why!=="yellow"){ const dS=Math.max(4,E.distanceTo(r.pos)), hw=0.5*asp*1.85/(2*(sh==="turn1"||sh==="line"?0.146:0.155)*szK()), ox=tv4.x-r.pos.x, oy=tv4.y-r.pos.y, oz=tv4.z-r.pos.z, o1=Math.sqrt(ox*ox+oz*oz), hw1=Math.min(hw,0.35*dS); if(o1>hw1&&dS>4){ const k=hw1/o1; tv4.x=r.pos.x+ox*k; tv4.y=r.pos.y+oy*k; tv4.z=r.pos.z+oz*k; } }   /* (brief 84: the pack may draw the aim only so far that he stays well inside the picture) */
    tv4.y-=0.3;
    /* the pan: a damped follower with the subject's speed fed forward (no lag behind a fast rider) */
    const lead=sh==="jump"||sh==="whoops"||sh==="corner"?0.13:sh==="crash"?0.07:0.17, th=r.th||0, vx=Math.cos(th)*(r.v||0)*lead*vel, vz=Math.sin(th)*(r.v||0)*lead*vel;
    if(!K.init||snap){ K.tx.snap(tv4.x+vx); K.ty.snap(tv4.y); K.tz.snap(tv4.z+vz); K.init=true; }
    const tau=cr?0.18:sh==="jump"||sh==="whoops"?0.1:sh==="corner"?0.12:0.2;
    T.set(K.tx.step(tv4.x+vx,tau,dt),K.ty.step(tv4.y,tau,dt),K.tz.step(tv4.z+vz,tau,dt)); cFocus.copy(T);
    const dist=E.distanceTo(T), wantW=2.6+spread*0.8+base+(cr?0:Math.max(0,dist-22)*0.05);   /* a far subject: a little more of the scene round it */
    let fov=2*Math.atan(wantW/(2*dist))*R2D*(sh==="track"?1.3:1.6), lo=sh==="line"?12:20, hi=sh==="corner"?58:sh==="jump"||sh==="whoops"?52:sh==="turn1"?52:sh==="track"?35:64;   /* the broadcast long lens: 20-35 degrees */
    fov=clamp(fov,lo,hi);
    if(dist>16&&(sh==="track"||sh==="jump"||sh==="whoops"||sh==="corner")) fov=Math.min(fov,34);   /* a far camera takes a long lens */
    if(sh==="turn1") fov=clamp(fov,26,64);
    if(sh!=="crash"&&shot.why!=="yellow"&&r.pos){ const dS=Math.max(4,E.distanceTo(r.pos)); fov=Math.max(6.5,Math.min(fov,2*Math.atan(1.85/(2*dS*(sh==="turn1"||sh==="line"?0.146:0.155)*szK()))*R2D)); }   /* (brief 84: whatever is round him, he is an eighth of the picture's height or more) */
    if(shot.why==="yellow"){ const as=Math.max(0.8,asp); fov=clamp(2*Math.atan((11+spread*0.5)/as/(2*dist))*R2D,14,52); }   /* the yellow section about 12 m across */
    if(sh==="crash"){ /* the crash: framed by the scene's width (the rider, the bike, then the marshal): about 7 m across, never a speck */
      /* (the width across the screen whatever its shape: an upright phone gets the same scene, taller) */
      const visW=(cr?6.2+spread*1.25:7.5+spread*1.1+Math.max(0,dist-12)*0.3)*(VIEW.W<VIEW.H?0.85:1);
      fov=clamp(2*Math.atan(visW/asp/(2*dist))*R2D,8,VIEW.W<VIEW.H?75:55); }
    RG.fov=fov; RG.roll=0; RG.near=0.5; RG.clr=low?0.55:1.2; RG.follow=false;
  }
  /* THE START (the CEO, 2026-12-19: "the first shot must capture ALL the riders coming off the gate"): a camera behind and above the gate that holds the WHOLE field, from the grid before
     the drop through the first seconds of the launch. The eye hangs over the start straight's middle, back metres behind the last rider (the gate's width and the number of riders set
     it: a wide gate needs more room for the same lens) and a few metres up, and stays there while the field runs away down the straight; the lens
     is COMPUTED every frame from where every rider is (their ends included): the angles of the field's extremes as seen from the eye, 16% and 3 degrees of margin, 24-80 degrees; the
     aim is the middle of those angles (damped). Where a stadium's wall pulls the eye in, the lens opens (or the eye rises) instead of cutting riders off. */
  const stF=new THREE.Vector3(), stR=new THREE.Vector3(), stU=new THREE.Vector3(), stV=new THREE.Vector3(), stP={};
  /* brief 91 round 1 (point 5, "the first ten seconds are never blocked"): THE START SHOT NOW FOLLOWS THE FRONT OF THE PACK AND KEEPS IT IN THE FREE PART OF THE PICTURE.
     - The START tower's steel sinks from the drop (it covered the whole pack 2 s after it, and its banner hung between the lens and the riders as they ran out).
     - The frame set is the riders within 16 m of the leader (everybody on the gate and in the first moments, then the front group; always the first three), not the whole field.
     - The panels: the page says where the picture is free (VIEW.safe: {l, r, t, b} as fractions of the picture, solo: right of the timing table and under the rider's card; the Party TV: nearly all of it); the
       lens and the aim are SOLVED so that the set's angular extent lies in that rectangle (rectFit), not centred on the whole canvas.
     - After the drop the eye follows the leader down the straight (27 m behind him, smoothed) once he has run 14 m, so the front of the pack stays near and big (outdoors a 280 m straight: a fixed eye
       turned the leader into a 10-pixel dot).
     lineFree() is the line test (lens to a rider against the boxes of the structures near the start: the tower's legs, the flagger's stand, the bumpers), a small function the other shots can use. */
  function rectFit(n0,n1,span){ if(n0>-0.02) n0=-0.02; if(n1<0.02) n1=0.02; let lo=0.02, hi=40; for(let k=0;k<28;k++){ const m=0.5*(lo+hi); if(Math.atan(n1*m)-Math.atan(n0*m)<span) lo=m; else hi=m; } return 0.5*(lo+hi); }   /* the half-width (in tangents) of a lens in which the angles [a, a+span] fill the NDC interval [n0, n1] */
  const frR={l:0.03,r:0.97,t:0.12,b:0.90};   /* (one object, rewritten each frame: no allocation) */
  function freeRect(){ const sf=VIEW.safe; if(sf){ frR.l=sf.l; frR.r=sf.r; frR.t=sf.t; frR.b=sf.b; } else { frR.l=0.03; frR.r=0.97; frR.t=0.12; frR.b=0.90; } return frR; }
  const lfBox=[]; let lfC=null;   /* the solid structures round the start, built once per race: {x0,x1,z0,z1,y1} (world axis-aligned boxes: the finish arch's two legs and the flagger's stand with the flagger on it) */
  function lfBuild(){ const C=VIEW.C; if(!C||lfC===C) return; lfC=C; lfBox.length=0; const fin=VIEW.world&&VIEW.world.fin; if(!fin) return;
    let f; try{ f=MX.Course.frame(C,0,{}); }catch(e){ return; } const side=fin.side||-1, th=f.th, ct=Math.cos(th), st=Math.sin(th);
    const add=(fw,lat,r,h)=>{ const x=f.x+ct*fw-st*lat, z=f.z+st*fw+ct*lat; lfBox.push({x0:x-r,x1:x+r,z0:z-r,z1:z+r,y1:(f.y||0)+h}); };
    add(0,-side*(f.hw+2.3),0.45,7.7); add(0,side*(f.hw+3.5),0.45,7.7); add(0.9,fin.lat,1.0,5.6); }
  function slab(o,d,lo,hi,t){ if(Math.abs(d)<1e-9) return (o<lo||o>hi)?null:t; let ta=(lo-o)/d, tb=(hi-o)/d; if(ta>tb){ const q=ta; ta=tb; tb=q; } if(ta>t[0]) t[0]=ta; if(tb<t[1]) t[1]=tb; return t; }
  const lfT=[0,1];
  function lineFree(ex,ey,ez,px,py,pz){   /* true when the segment lens -> point crosses none of the start's boxes (the tower's two legs, the flagger's stand); no allocation */
    for(let k=0;k<lfBox.length;k++){ const b=lfBox[k]; lfT[0]=0; lfT[1]=1;
      if(!slab(ex,px-ex,b.x0,b.x1,lfT)||!slab(ey,py-ey,0,b.y1,lfT)||!slab(ez,pz-ez,b.z0,b.z1,lfT)) continue;
      if(lfT[1]>=lfT[0]&&lfT[1]>=0&&lfT[0]<=1) return false; }
    return true; }
  const PG=createPreGate({view:VIEW,E:E,T:T,RG:RG,pyro:eraPyro(createPyro(THREE,VIEW)),lot:createLot(VIEW),shot:()=>shot,cut:()=>{ camS.snap=true; },terrainAt:terrainAt,safeCam:(p,c)=>safeCam(p,c),free:()=>freeRect()});
  function rigStart(dt,snap){
    const g=VIEW.gate, K=shot.k, rs=VIEW.rs, asp=VIEW.W/Math.max(1,VIEW.H), port=asp<1, racing=VIEW.mode==="race";
    let n=0, minD=1e9, leadD=-1e9, d1=-1e9, d2=-1e9, d3=-1e9;
    for(let i=0;i<rs.length;i++){ const q=rs[i]; if((q.gone&&!q.crash)||!q.pos) continue; n++; if(q.D<minD) minD=q.D; if(q.D>leadD) leadD=q.D; if(q.D>d1){ d3=d2; d2=d1; d1=q.D; } else if(q.D>d2){ d3=d2; d2=q.D; } else if(q.D>d3) d3=q.D; }
    if(!n){ E.copy(gateCam(g)); T.set(g.x,g.y+0.85,g.z); cFocus.copy(T); RG.fov=50; RG.roll=0; RG.near=0.5; RG.clr=1.0; RG.follow=false; return; }
    if(racing&&story&&story.src==="booth"&&story.kind==="holeshot"&&(+VIEW.T||0)<(story.until||0)+1) K.hs=true;   /* (E2: once closed on the front for the holeshot line, it stays closed: no zoom back out when the line ends) */
    const hsT=!!K.hs, lim=Math.min(leadD-(hsT?7:16),d3-0.01);   /* (E1: while Adam names the man who has the holeshot the frame closes on the front: he is big enough to be seen) */   /* the frame set: within 16 m of the leader, and always the first three */
    let m=0, sx=0, sy=0, sz=0; for(let i=0;i<rs.length;i++){ const q=rs[i]; if((q.gone&&!q.crash)||!q.pos||q.D<lim) continue; m++; sx+=q.pos.x; sy+=q.pos.y; sz+=q.pos.z; }
    sx/=m; sy/=m; sz/=m;
    const gw=g.gw||14, back=clamp(gw*0.62+8,13,28)*(port?1.55:1), hgt=clamp(9+gw*0.28,12,20)*(port?1.2:1), follow=27*(port?1.3:1);   /* (high: the gate's truss and banner, 5-7 m up, must not cross the field as it launches) */
    const eT=racing?Math.max(minD-back,leadD-follow):minD-back;   /* (minD - back at the gate: before the drop all stand on the line; the eye then follows the leader) */
    if(!K.sd){ K.sd=new Sd(minD-back); K.cx=new Sd(0); K.cy=new Sd(0); K.hg=new Sd(hgt); K.zm=new Sd(0.4); K.shx=new Sd(0); K.shy=new Sd(0); K.eD0=minD-back; }
    if(snap||!K.init){ K.sd.snap(minD-back); K.hg.snap(hgt); K.eD0=minD-back; }
    const eD=K.sd.step(eT>K.eD0?eT:K.eD0,0.8,dt), p=pathAt(eD,0,stP), hh=K.hg.step(hgt+Math.min(3.5,0.5*Math.max(0,shot.t)),0.8,dt);
    { lfBuild(); let li=-1; for(let i=0;i<rs.length;i++){ const q=rs[i]; if(!q.pos||(q.gone&&!q.crash)) continue; if(li<0||q.D>rs[li].D) li=i; }
      let blk=false; if(li>=0&&lfBox.length){ const q=rs[li].pos, hx=p.x, hz=p.z; blk=!lineFree(hx,p.g+hh,hz,q.x,q.y,q.z); }   /* the line from the eye to the leader crosses an arch leg or the flagger's stand: the eye rises (smoothed) */
      K.eLift=(K.eLift||0)+((blk?5:0)-(K.eLift||0))*Math.min(1,dt*2.5); }
    E.set(p.x,p.g+hh+(K.eLift||0),p.z);
    /* (a stadium: the eye may hang over the wall behind the start like a crane over the stands' front rows: camera() keeps it 2.5 m over the seats; kept inside the floor it was 8 m from the gate's banner and the banner crossed the field) */
    safeCam(E,2.0);
    /* the camera's frame toward the set's middle, then the angles of every rider's ends */
    stF.set(sx-E.x,(sy-0.6)-E.y,sz-E.z).normalize(); stR.set(-stF.z,0,stF.x).normalize(); stU.crossVectors(stR,stF).normalize();
    let a0=1e9,a1=-1e9,b0=1e9,b1=-1e9;
    for(let i=0;i<rs.length;i++){ const q=rs[i]; if((q.gone&&!q.crash)||!q.pos||q.D<lim) continue; const fo=Math.cos(q.th||0), go=Math.sin(q.th||0);
      for(let e=-1;e<=1;e+=1){ stV.set(q.pos.x+fo*1.1*e-E.x,q.pos.y+(e===0?0.7:-0.3)-E.y,q.pos.z+go*1.1*e-E.z); const z=Math.max(1.5,stV.dot(stF)), ax=Math.atan2(stV.dot(stR),z), ay=Math.atan2(stV.dot(stU),z);
        if(ax<a0) a0=ax; if(ax>a1) a1=ax; if(ay<b0) b0=ay; if(ay>b1) b1=ay; } }
    /* the lens and its SHIFT solved for the free rectangle (NDC x -1..1 left to right, y -1..1 bottom to top). Round 2: the camera is NOT turned to put the row beside the panels (turning it tilted the
       row 6 to 8 degrees and brought the foreground in): it looks at the middle of the set, square to the row, and the lens is shifted (the projection's offset, RG.sx / RG.sy) so that the set's
       extremes land on the edges of the free rectangle: tan(+d) / H + s = n1 and tan(-d) / H + s = n0 */
    const fr=freeRect(), nx0=2*fr.l-1, nx1=2*fr.r-1, ny1=1-2*fr.t, ny0=1-2*fr.b, mg=0.035, dxa=Math.min(1.3,(a1-a0)/2*1.06+mg), dya=Math.min(1.3,(b1-b0)/2*1.06+mg);
    const Hx=2*Math.tan(dxa)/Math.max(0.2,nx1-nx0), Hy=2*Math.tan(dya)/Math.max(0.2,ny1-ny0), th=Math.max(Hx/asp,Hy), shx0=(nx0+nx1)/2, shy0=(ny0+ny1)/2;
    const cx0=(a0+a1)/2, cy0=(b0+b1)/2, hf0=Math.atan(th);
    if(!K.init||snap){ K.cx.snap(cx0); K.cy.snap(cy0); K.zm.snap(hf0); K.shx.snap(shx0); K.shy.snap(shy0); }
    const cx=K.cx.step(cx0,0.45,dt), cy=K.cy.step(cy0,0.45,dt), half=Math.max(K.zm.step(hf0,0.4,dt),hf0*0.97);   /* (the lens never lags a widening: it follows a wider set at once) */
    K.init=true;
    T.set(E.x+(stF.x+stR.x*Math.tan(cx)+stU.x*Math.tan(cy))*30,E.y+(stF.y+stR.y*Math.tan(cx)+stU.y*Math.tan(cy))*30,E.z+(stF.z+stR.z*Math.tan(cx)+stU.z*Math.tan(cy))*30); cFocus.copy(T);
    RG.fov=clamp(2*half*R2D,22,port?86:80); RG.roll=0; RG.near=0.5; RG.clr=2.0; RG.follow=false; RG.sx=K.shx.step(shx0,0.45,dt); RG.sy=K.shy.step(shy0,0.45,dt);
    shot.fieldN=m;
    { const st=gateSteel(); if(st){ const k=racing?clamp(shot.t/0.5,0,1):0; if(k>0){ st.position.y=-8.5*k*k; gateSunk=st; } else if(gateSunk===st) gateRestore(); } }
  }

  /* ---------------- the replay: slow motion from recorded frames (render time only: the race is never touched) ----------------
     THE RING (brief 72, the CEO 2026-12-22 "There should be occasional instant replays"; brief 114: the same one on every tier): the riders' drawn pose is NOT a pure function of the race clock (sprung axles, the
     lean and stand followers, the rider's spring rig, the pose blends, the crash scripts), so it is RECORDED, compactly: 15 times a second (30 above the Fire TV tier) for 7 s, every rider's bike pose (position +
     quaternion), what poseBike was given (r3d-riders.js R.pb: suspension, wheels, mud, bars, red plate), his two blob shadows and his 17 bone matrices (3 x 4): LR floats a rider (about 1 KB), about 2.4 MB with 22
     riders at 15 a second, 4.3 MB with 40. A replay draws the LIVE meshes: after the live step has posed and committed them (their springs and plans go on untouched), liteApply() poses the bikes again from the
     ring, writes the recorded bone rows and commits once more from the replay's camera; the live bone rows, the bikes' level-of-detail and wheel-blur memory are put back before the next step (preStep), so the
     live race never sees the replay. The dust, the clods and the number tags are hidden in a replay. (Until brief 114 the tiers above the Fire TV kept copies of the drawn meshes, about 25 MB: they had the live
     lens' level of detail, so a rider who was small in the live picture was a toy when the replay's lens came near him.) */
  const GH=17;   /* a rider's numbers for the replay's camera in every frame of the ring (record()): x, y, z, heading, D, lat, v, oy, gy, in the air, lean, down, gone, s; brief 114: 14..16 = where his bike lies */
  const LSECS=7.0, LB=69, LR=LB+NB*12;   /* seconds kept, the bone block's offset in a rider's row, a rider's row */
  let REC=null, RP=null, replays=0; const replayed=new Set();
  /* THE AUTOMATIC REPLAYS (brief 72): the view's own true moments (race3d.js calls rpEvent: a crash, a pass for the lead, a pass for the podium late on, a big landing; rpFinish:
     the winner's flag) become replays, at most one every 45 s of race clock (30 s Often), 3 a race (5 in a race of more than 8 minutes; Often 5 / 8), none in the first 20 s,
     none from the white flag on (a running one is cut when the white or the checkered flag shows), none while the page says no (RPX.gate: an input asked, a sheet open);
     the finish replay plays after the flag. set = "off" | "some" | "often" (the page's "Instant replays" option). */
  const RPX={dbg:{clr:0,build:0,back:0},why:"",set:"some",n:0,nj:0,lastT:-1e9,pend:[],recent:null,log:[],gate:null,finT:-1,finWin:-1,finInfo:null,finDone:false,cut:""};
  /* the ring's frame: LR floats a rider (layout in recLite), then the numbers the replay's camera is planned from (GH a rider), then where the live lens was */
  function recBuild(){
    const R=VIEW.R; if(!R||!R.grp||!R.pb||!R.bones||!R.M||!R.M.shadow||!R.M.bk) return null;
    const n=VIEW.rs.length, ghOff=n*LR;
    return {lite:true,hz:VIEW.replayOK===false?15:30,R:R,FX:VIEW.FX,total:ghOff+n*GH+3,ghOff:ghOff,camOff:ghOff+n*GH,Q:[],pool:[],lastT:-1e9,nRs:n,sv:{sp:null,cur:null,dist:null,bones:null},dirty:false};
  }
  function recClear(){ if(!REC) return; RPX.dbg.clr++; for(let i=0;i<REC.Q.length;i++) REC.pool.push(REC.Q[i]); REC.Q.length=0; }
  function recDispose(){
    if(!REC) return;
    if(RP) replayEnd(true);
    REC=null; KEPT.e=null; KEPT.Q.length=0; KEPT.done=false; MORE.length=0; WAIT.length=0;
  }
  /* one lite sample: a rider's row = [0..2] the bike's position, [3..6] its quaternion, 7 compF, 8 compR, 9 spinF, 10 spinR, 11 mud (-1 none), 12 the bars' turn, 13 red plate,
     14 drawn (0 / 1), 15 the rider's wind, 16 his mud, [17..48] his two blob shadows' matrices, 49 / 50 their opacities, 51 the dirt on his goggle lens, [52..67] the tear-off film's matrix (brief 82: zero-scaled when none), [68..] his NB bone matrices (12 floats each) */
  const lm4=new THREE.Matrix4(), lq=new THREE.Quaternion();
  function recLite(b){
    const R=REC.R, n=REC.nRs, pb=R.pb, bo=R.bones, nb=NB*12, sm=R.M.shadow.instanceMatrix.array, sc=R.M.shadow.instanceColor?R.M.shadow.instanceColor.array:null, fa=R.film?R.film.instanceMatrix.array:null;
    for(let i=0;i<n;i++){ const o=i*LR, p=i*PB, vis=R.vis[i]?1:0;
      b[o+14]=vis; if(!vis) continue;
      b[o]=pb[p+12]; b[o+1]=pb[p+13]; b[o+2]=pb[p+14];
      lm4.fromArray(pb,p); lq.setFromRotationMatrix(lm4); b[o+3]=lq.x; b[o+4]=lq.y; b[o+5]=lq.z; b[o+6]=lq.w;
      b[o+7]=pb[p+16]; b[o+8]=pb[p+17]; b[o+9]=pb[p+18]; b[o+10]=pb[p+19]; b[o+11]=pb[p+20]; b[o+12]=pb[p+21]; b[o+13]=pb[p+22]; b[o+68]=pb[p+23];
      b[o+15]=R.wind[i]; b[o+16]=R.mud[i];
      b.set(sm.subarray(i*32,i*32+32),o+17); b[o+49]=sc?sc[i*6]:1; b[o+50]=sc?sc[i*6+3]:1;
      b[o+51]=R.lens[i]; if(fa) b.set(fa.subarray(i*16,i*16+16),o+52); else b.fill(0,o+52,o+68);
      b.set(bo.subarray(i*nb,i*nb+nb),o+LB); }
  }
  function record(){
    const T=VIEW.T;
    if(!REC||REC.R!==VIEW.R||REC.FX!==VIEW.FX||REC.nRs!==VIEW.rs.length){ RPX.dbg.build++; recDispose(); REC=recBuild(); if(!REC) return; }
    if(T<REC.lastT-1.0){ recClear(); REC.lastT=-1e9; }   /* the clock went back (a new gate, a race picked up again): start again. (brief 72: the race clock of a time-model race steps back a few hundredths now and then as it follows the model: that is not a new race) */
    if(T<REC.lastT){ RPX.dbg.back++; return; }
    if(T-REC.lastT<1/(REC.hz+0.5)) return;
    REC.lastT=T;
    let e; if(REC.Q.length&&T-REC.Q[0].T>LSECS) e=REC.Q.shift(); else e=REC.pool.length?REC.pool.pop():{T:0,b:new Float32Array(REC.total)};   /* (brief 72: the frames of a cleared ring are kept for reuse: no new megabytes after each replay) */
    e.T=T; const b=e.b; recLite(b);
    let k=REC.ghOff;
    for(let i=0;i<VIEW.rs.length;i++){ const r=VIEW.rs[i], p=r.pos;
      b[k++]=p?p.x:0; b[k++]=p?p.y:0; b[k++]=p?p.z:0; b[k++]=r.th||0; b[k++]=r.D||0; b[k++]=r.lat||0; b[k++]=r.v||0; b[k++]=r.oy!=null?r.oy:0; b[k++]=r.gy!=null?r.gy:0; b[k++]=r.air?1:0; b[k++]=r.lean||0; b[k++]=r.crash?1:0; b[k++]=(r.gone&&!r.crash)||!p?1:0; b[k++]=r.s||0; const bk=r.crash&&r.bikeP?r.bikeP:p; b[k++]=bk?bk.x:0; b[k++]=bk?bk.y:0; b[k++]=bk?bk.z:0; }
    { const c=cam.position, o=REC.camOff; b[o]=c.x; b[o+1]=c.y; b[o+2]=c.z; }
    REC.Q.push(e);
  }
  /* ================ brief 114: THE SHOT IS PLANNED ================
     (the CEO, 2026-12-24: "the camera needs to be way better for instant replays. You gotta be able to see everything")
     The moment is on the ring, so all that will happen in it is known before its first frame is shown: where the rider goes, where the one he passes goes (for a fall: his bike), who else rides through.
     windowOf() says what the action is (who, from when to when, the decisive second) and whether it is worth a replay at all. planStep() tries camera places round it (both sides, ahead, behind, 7 to 22 m away,
     1 to 7 m up, fixed or on a slow cable) and scores each over 9 moments: SEEN (a clear line to man and bike over the dirt, the hills, the blocks, the trees, the arch, the marshal and past the other riders),
     FRAMED (both riders inside the middle 80% of the picture, the main one 18 to 38% of its height), READABLE (they cross the picture at 30 to 75 degrees, from the side of the track the live lens was on). The best
     few are looked at again at every sample of the ring: a place that loses the main rider for more than 0.15 s is out; none left = no automatic replay. Two looks, as on TV: the whole moment at 70% speed, then the
     decisive second from a closer place on the same side at 40%. The lens' way (pan, tilt, zoom) is laid out beforehand and smoothed both ways in time: no lag, no jitter. The work is spread over frames while the
     live race goes on (planStep's budget), so the replay starts without a stall; no frame of it allocates anything. */
  const PHZ=15, PMAX=112, RW=8, GN=80, GC=1.2;   /* the path's samples a second and their most, a rider's numbers in a sample (x, y, z, heading, his bike's x, y, z, 0 riding / 1 down / 2 gone); the local map: cells a side, a cell (m) */
  const PL={X:null,nr:0,K:0,t0:0,pr:new Float32Array(PMAX),x0:0,z0:0,G:new Float32Array(GN*GN),T:new Float32Array(GN*GN),TC:new Float32Array(289),hf:null,fl:0,row:0,trow:0,near:[],post:[],bar:[],px:0,pz:0,ux:1,uz:0};
  const LK=[0,1].map(()=>({on:false,k0:0,k1:0,c:null,yaw:new Float32Array(PMAX),pit:new Float32Array(PMAX),hv:new Float32Array(PMAX),ex:new Float32Array(PMAX),ey:new Float32Array(PMAX),ez:new Float32Array(PMAX)}));   /* the two looks' lens ways */
  const smT=new Float32Array(PMAX);
  let JOB=null, SOL=null;
  /* what stands on the ground round the track (blocks, bales, trees, people, trucks, sign boards, the flagger's stand), once a world: rows of [x, z, radius, top]. One slice a call (120 things at most); true when it is whole */
  function solids(){
    const w=VIEW.world; if(!SOL||SOL.w!==w){ const M=[], gp=VIEW.gate&&VIEW.gate.grp, L=[], fa=w.fin&&w.fin.flagAt; w.root.traverse(o=>{ const m=o.material; if(o.isInstancedMesh&&o.geometry&&m&&o.parent!==gp&&!Array.isArray(m)&&!m.transparent&&!m.isShaderMaterial&&!o.userData.mxClods&&o.count<=1500) M.push(o); });
      ((w.ctx&&w.ctx.signs)||[]).forEach(q=>{ for(let u=-q.hw;u<=q.hw+0.01;u+=0.75) L.push(q.x+q.tx*u,q.z+q.tz*u,0.4,q.h||2.7); }); if(fa) L.push(fa.x,fa.z,0.9,fa.y+1.9);
      SOL={w:w,L:L,M:M,m:0,i:0}; return false; }
    if(SOL.m>=SOL.M.length) return true;
    const o=SOL.M[SOL.m], g=o.geometry; if(!g.boundingBox) g.computeBoundingBox(); const L=SOL.L, b=g.boundingBox, a=o.instanceMatrix.array, hx=(b.max.x-b.min.x)/2, hz=(b.max.z-b.min.z)/2, cx=(b.max.x+b.min.x)/2, cz=(b.max.z+b.min.z)/2, lo=Math.min(hx,hz), hi=Math.max(hx,hz);
    if(lo<0.12||hi>40){ SOL.m++; SOL.i=0; return false; } const n=clamp(Math.round(hi/lo),1,6), r=lo*(hi>1?0.85:1.1), end=Math.min(o.count,SOL.i+120);   /* (a long thing is a row of circles) */
    for(let i=SOL.i;i<end;i++){ const q=i*16, sy=Math.hypot(a[q+4],a[q+5],a[q+6]), sx=Math.hypot(a[q],a[q+2]); if((b.max.y-b.min.y)*sy<0.3) continue;
      for(let j=0;j<n;j++){ const u=n>1?(j/(n-1)*2-1)*(hi-lo):0, lx=cx+(hx>=hz?u:0), lz=cz+(hx>=hz?0:u); L.push(a[q]*lx+a[q+8]*lz+a[q+12],a[q+2]*lx+a[q+10]*lz+a[q+14],r*sx,a[q+13]+b.max.y*sy); } }
    SOL.i=end; if(end>=o.count){ SOL.m++; SOL.i=0; } return false; }
  /* the local map round (cx, cz), 96 m a side: G = the ground (the dirt's tops, the hills, the floor), T = the same with the things that stand on it. mapStep(n): n slices of it; true when it is whole */
  function mapBegin(cx,cz){ PL.x0=cx-GN*GC/2; PL.z0=cz-GN*GC/2; PL.row=0; PL.trow=0; PL.hf=(VIEW.world&&VIEW.world.ctx.hf)||null; PL.fl=VIEW.C.kind==="stadium"?-0.16:-1e9; }
  function mapStep(n){
    const G=PL.G, T=PL.T, H=PL.TC;
    while(n-->0){
      if(PL.hf&&PL.trow<17){ const j=PL.trow++; for(let i=0;i<17;i++) H[j*17+i]=PL.hf(PL.x0+i*6,PL.z0+j*6); continue; }   /* (the hills' height is dear: every 6 m, as coarse as the drawn hills are) */
      if(PL.row<GN){ for(let r=0;r<8&&PL.row<GN;r++){ const j=PL.row++, z=PL.z0+(j+0.5)*GC, v=(j+0.5)/5, jv=Math.min(15,v|0), fv=v-jv;
          for(let i=0;i<GN;i++){ let y=Math.max(dirtCell(PL.x0+(i+0.5)*GC,z),PL.fl); if(PL.hf){ const u=(i+0.5)/5, iu=Math.min(15,u|0), fu=u-iu, a=jv*17+iu, h=(H[a]*(1-fu)+H[a+1]*fu)*(1-fv)+(H[a+17]*(1-fu)+H[a+18]*fu)*fv; if(h>y) y=h; } G[j*GN+i]=T[j*GN+i]=y; } }
        continue; }
      if(!solids()) continue; const L=SOL.L; for(let q=0;q<L.length;q+=4){ const x=L[q]-PL.x0, z=L[q+1]-PL.z0, r=L[q+2]+GC*0.45; if(x<-r||z<-r||x>GN*GC+r||z>GN*GC+r) continue;
        const i0=Math.max(0,Math.floor((x-r)/GC)), i1=Math.min(GN-1,Math.floor((x+r)/GC)), j0=Math.max(0,Math.floor((z-r)/GC)), j1=Math.min(GN-1,Math.floor((z+r)/GC));
        for(let j=j0;j<=j1;j++) for(let i=i0;i<=i1;i++){ const a=(i+0.5)*GC-x, b=(j+0.5)*GC-z; if(a*a+b*b<r*r&&T[j*GN+i]<L[q+3]) T[j*GN+i]=L[q+3]; } }
      /* the posts (the arch's legs, the gate's ends, the marshal) and what hangs between them (the finish and the start banner: riders and lines pass under) */
      steelOf(PL.post,PL.bar); return true; }
    return false; }
  function mapTop(M,x,z){ const a=Math.floor((x-PL.x0)/GC), b=Math.floor((z-PL.z0)/GC); let y=-1e9; for(let j=b-1;j<=b+1;j++) for(let i=a-1;i<=a+1;i++) if(i>=0&&j>=0&&i<GN&&j<GN&&M[j*GN+i]>y) y=M[j*GN+i]; return y; }
  /* 1 = nothing solid between the lens and a point (the last 2 m before the point do not count: it is on that dirt) */
  function lineTo(ex,ey,ez,px,py,pz){
    const dx=px-ex, dy=py-ey, dz=pz-ez, L2=dx*dx+dz*dz||1, d=Math.sqrt(L2), n=Math.ceil(d/1.1), T=PL.T; if(slabHit(ex,ey,ez,dx,dy,dz)) return 0;
    for(let k=1;k<n;k++){ const u=k/n; if((1-u)*d<2) break; const i=((ex+dx*u-PL.x0)/GC)|0, j=((ez+dz*u-PL.z0)/GC)|0; if(i>=0&&j>=0&&i<GN&&j<GN&&T[j*GN+i]>ey+dy*u-0.05&&!under(ex+dx*u,ez+dz*u,ey+dy*u)) return 0; }
    const P=PL.post, B=PL.bar;
    for(let q=0;q<P.length;q+=4){ const u=((P[q]-ex)*dx+(P[q+1]-ez)*dz)/L2; if(u<0.01||u>0.99) continue; const a=ex+dx*u-P[q], b=ez+dz*u-P[q+1]; if(a*a+b*b<P[q+2]*P[q+2]&&ey+dy*u<P[q+3]) return 0; }
    for(let q=0;q<B.length;q+=6){ const bx=B[q+2]-B[q], bz=B[q+3]-B[q+1], den=dx*bz-dz*bx; if(Math.abs(den)<1e-6) continue; const wx=B[q]-ex, wz=B[q+1]-ez, u=(wx*bz-wz*bx)/den, v=(wx*dz-wz*dx)/den; if(u>0&&u<1&&v>0&&v<1){ const y=ey+dy*u; if(y>B[q+4]&&y<B[q+5]) return 0; } }
    return 1; }
  /* 1 = another rider (his wheels, his body, his helmet) stands on that line at sample k */
  const BOD=[0.66,-0.62,0.14, -0.66,-0.62,0.14, 0,-0.15,0.17, 0.05,0.5,0.07];   /* (along his heading, above his hip, the radius squared) */
  function coverd(ex,ey,ez,px,py,pz,k,me){
    const X=PL.X, L=PL.near, dx=px-ex, dy=py-ey, dz=pz-ez, L2=dx*dx+dz*dz||1, L3=L2+dy*dy, d=Math.sqrt(L3);
    for(let q=0;q<L.length;q++){ const j=L[q]; if(j===me) continue; const w=(k*PL.nr+j)*RW, f=X[w+7]; if(f>1.5) continue;
      const jx=X[w]-ex, jz=X[w+2]-ez, u=(jx*dx+jz*dz)/L2; if(u<0.02||u>1.05) continue; const a=jx-dx*u, b=jz-dz*u; if(a*a+b*b>1.7) continue;
      const c=Math.cos(X[w+3]), s=Math.sin(X[w+3]), np=f>0.5?1:4;
      for(let p=0;p<np;p++){ const o=p*3, qx=jx+(np>1?c*BOD[o]:0), qy=X[w+1]-ey+(np>1?BOD[o+1]:-0.3), qz=jz+(np>1?s*BOD[o]:0), t=(qx*dx+qy*dy+qz*dz)/L3; if(t<0||(1-t)*d<0.45) continue; const rx=qx-dx*t, ry=qy-dy*t, rz=qz-dz*t; if(rx*rx+ry*ry+rz*rz<(np>1?BOD[o+2]:0.16)) return 1; } }
    return 0; }
  /* how much of rider i shows at sample k, 0 to 1: helmet, hip, front and rear wheel; down on the dirt: the man (bike = false) or his bike */
  const PTS=[0,0.58,0.3, 0,0.02,0.3, 0.68,-0.6,0.2, -0.68,-0.6,0.2];
  function shows(ex,ey,ez,k,i,bike){
    const X=PL.X, w=(k*PL.nr+i)*RW, c=Math.cos(X[w+3]), s=Math.sin(X[w+3]); let v=0;
    if(X[w+7]>0.5){ const x=X[w+(bike?4:0)], y=X[w+(bike?5:1)]+(bike?0.05:-0.22), z=X[w+(bike?6:2)]; for(let q=0;q<2;q++) if(lineTo(ex,ey,ez,x,y+q*0.4,z)&&!coverd(ex,ey,ez,x,y+q*0.4,z,k,i)) v+=0.5; return v; }
    for(let q=0;q<12;q+=3){ const x=X[w]+c*PTS[q], y=X[w+1]+PTS[q+1], z=X[w+2]+s*PTS[q]; if(lineTo(ex,ey,ez,x,y,z)&&!coverd(ex,ey,ez,x,y,z,k,i)) v+=PTS[q+2]; }
    return v; }
  /* the picture from a lens at sample k: all that must be in it as angles round the main rider, then the lens it takes */
  const EV={ex:0,ey:0,ez:0,ref:0,y0:0,y1:0,p0:0,p1:0,yaw:0,pit:0,hv:0,sh:0,over:false,vA:0,vB:0};
  function fAdd(dx,dz,r,y0,y1){ const h=Math.sqrt(dx*dx+dz*dz)||0.1, a=wrapA(Math.atan2(dz,dx)-EV.ref), w=Math.atan(r/h), p0=Math.atan2(y0,h), p1=Math.atan2(y1,h); if(a-w<EV.y0) EV.y0=a-w; if(a+w>EV.y1) EV.y1=a+w; if(p0<EV.p0) EV.p0=p0; if(p1>EV.p1) EV.p1=p1; }
  function fRider(w,lead){ const X=PL.X, ax=X[w]-EV.ex, ay=X[w+1]-EV.ey, az=X[w+2]-EV.ez;
    if(X[w+7]>0.5){ fAdd(ax,az,0.95,ay-0.6,ay+0.75); return; }
    const c=Math.cos(X[w+3]), s=Math.sin(X[w+3]), h=Math.sqrt(ax*ax+az*az)||0.1; fAdd(ax,az,1.05*Math.abs(c*az-s*ax)/h+0.42*Math.abs(c*ax+s*az)/h,ay-1.02,ay+0.92); if(lead>0) fAdd(ax+c*lead,az+s*lead,0.15,ay-0.5,ay+0.3); }
  const asp0=()=>VIEW.W/Math.max(1,VIEW.H);
  const fitHv=(hw,hh,pm,m)=>Math.max(hh/m,Math.atan(Math.tan(Math.min(1.35,hw*Math.cos(pm)/m))/asp0()));   /* the half height of the lens (rad) that holds a box of half angles hw x hh inside the share m of the picture */
  function eyeAt(c,k){ const p=c.mv?PL.pr[k]*c.mv:0; EV.ex=c.x+PL.ux*p; EV.ey=c.y; EV.ez=c.z+PL.uz*p; }
  function frameAt(J,k,cap){
    const X=PL.X, w=(k*PL.nr+J.a)*RW, t=PL.t0+k/PHZ, ax=X[w]-EV.ex, ay=X[w+1]-EV.ey, az=X[w+2]-EV.ez, d=Math.sqrt(ax*ax+ay*ay+az*az)||0.1;
    EV.ref=Math.atan2(az,ax); EV.y0=EV.p0=1e9; EV.y1=EV.p1=-1e9; fRider(w,1.7);
    if(J.bike&&X[w+7]>0.5) fAdd(X[w+4]-EV.ex,X[w+6]-EV.ez,1.05,X[w+5]-EV.ey-0.4,X[w+5]-EV.ey+(t<J.ev+1.1?1.7:0.8));   /* (his bike: it may turn over in the air for a second) */
    if(J.b>=0&&t>=J.b0&&t<=J.b1) fRider((k*PL.nr+J.b)*RW,0);
    for(let q=0;q<J.pts.length;q+=5) if(t>=J.pts[q+3]&&t<=J.pts[q+4]) fAdd(J.pts[q]-EV.ex,J.pts[q+2]-EV.ez,0.8,J.pts[q+1]-EV.ey,J.pts[q+1]-EV.ey+0.5);
    const al=1.85/d, need=fitHv((EV.y1-EV.y0)/2,(EV.p1-EV.p0)/2,(EV.p0+EV.p1)/2,0.8);
    EV.hv=clamp(Math.max(need,al/(2*cap)),0.05,0.5); EV.over=need>0.5; EV.sh=al/(2*EV.hv); EV.yaw=EV.ref+(EV.y0+EV.y1)/2; EV.pit=(EV.p0+EV.p1)/2; }
  /* one moment of one place, in points */
  function scoreAt(J,c,k,lk){
    eyeAt(c,k); frameAt(J,k,lk?0.36:0.31);
    const X=PL.X, nr=PL.nr, w=(k*nr+J.a)*RW, dn=X[w+7]>0.5, near=Math.abs(PL.t0+k/PHZ-J.ev)<0.5, lo=(lk?0.23:0.185)*Math.min(1,asp0()/1.3), two=J.bike?dn:J.b>=0;
    EV.vA=shows(EV.ex,EV.ey,EV.ez,k,J.a,false); EV.vB=two?(J.bike?shows(EV.ex,EV.ey,EV.ez,k,J.a,true):shows(EV.ex,EV.ey,EV.ez,k,J.b,false)):1;
    let s=3.2*EV.vA+(two?1.8*EV.vB:1.8); if(two&&near&&!J.bike) s-=2.4*Math.max(0,0.85-Math.min(EV.vA,EV.vB));   /* (the moment itself: each of the two clear of the other) */
    s+=EV.sh<lo?-8*(lo-EV.sh)/lo:1.2*Math.min(1,(EV.sh-lo)/0.1); if(EV.over) s-=5;
    const fov=EV.hv*2*R2D; if(fov>36) s-=(fov-36)*0.08;
    const a=Math.max(0,k-2), b=Math.min(PL.K-1,k+2), wa=(a*nr+J.a)*RW, wb=(b*nr+J.a)*RW, mx=X[wb]-X[wa], mz=X[wb+2]-X[wa+2], ml=Math.sqrt(mx*mx+mz*mz);
    if(ml>(b-a)/PHZ*2.5){ const ax=X[w]-EV.ex, az=X[w+2]-EV.ez, h=Math.sqrt(ax*ax+az*az)||0.1, cs=(mx*ax+mz*az)/(ml*h), an=Math.acos(Math.min(1,Math.abs(cs)))*R2D; const lo2=J.sh==="finish"?12:28, hi2=J.b>=0&&!J.bike?62:75; s+=1.5*(J.level&&lk?an/90:an<lo2?an/lo2:an<=hi2?1:1-(an-hi2)/(90-hi2)*(hi2<70&&near?1.2:0.5))-(cs>0?0.45*cs:0.25*cs); }   /* 30 to 75 degrees across the picture; coming at the lens is better than going away from it. Two riders side by side: not from square on, the near one covers the other; but a dead heat at the line is seen from beside it */
    else s+=1.2;
    { const P=PL.post, ax=X[w]-EV.ex, az=X[w+2]-EV.ez, da=Math.sqrt(ax*ax+az*az)-1, hw=Math.atan(Math.tan(EV.hv)*asp0()); for(let q=0;q<P.length;q+=4){ const px=P[q]-EV.ex, pz=P[q+1]-EV.ez, pd=Math.sqrt(px*px+pz*pz); if(pd>=da) continue; const o=Math.abs(wrapA(Math.atan2(pz,px)-EV.yaw)), wd=0.2/Math.max(1,pd); if(o<(EV.y1-EV.y0)/2+wd) s-=2.6; else if(o<hw) s-=0.5+5*Math.min(0.3,wd/hw); } }   /* (a post in front of them: across the riders themselves, or a dark band beside them) */
    const el=-EV.pit*R2D; if(el>24) s-=(el-24)*0.07; else if(el<1) s-=0.3;
    return s; }
  /* the places of a look round the decisive spot */
  const WIDE={ph:[28,50,74,104,134],R:[11,16,22]}, CLOSE={ph:[22,42,64,90,118],R:[7.5,10.5,14,18]}, LINE={ph:[62,78,90,102,120],R:[8,11,15,19]}, AHEAD=[{ph:[12,26,44,68,104],R:[12,17,23]},{ph:[10,20,32,48,140],R:[9,12,16,20]}], HTS={pass:[[2,3.8,6.2],[1.4,2.8,4.8]],crash:[[1.5,3,5.4],[1.1,2.3,4.6]],jump:[[1.2,2.6,5],[1,2,4.6]],finish:[[1.6,3.2,5.4],[1.2,2.6,4.6]]};
  function places(J,lk){ const out=[], S=J.level&&lk?LINE:J.sh==="finish"?AHEAD[lk]:lk?CLOSE:WIDE, sd1=lk?[LK[0].c.sd]:[1,-1];
    const put=(sd,ph,R,mv)=>{ const c=Math.cos(ph/R2D), s=Math.sin(ph/R2D)*sd; out.push({x:J.cx+R*(c*PL.ux-s*PL.uz),z:J.cz+R*(c*PL.uz+s*PL.ux),y:0,h:0,sd:sd,ph:ph,R:R,mv:mv,tot:-1e6,hid:0,hb:0}); };
    sd1.forEach(sd=>{ S.ph.forEach(ph=>S.R.forEach(R=>put(sd,ph,R,0))); if(!lk) [[52,13],[76,13],[76,18],[104,16]].forEach(q=>put(sd,q[0],q[1],0.5)); });   /* (0.5: a cable camera that goes along at half his speed) */
    return out; }
  /* one place: its best height and its points over the moments of the look */
  function tryPlace(J,c,lk){
    const x0=c.x, z0=c.z; inFloor(c); if(Math.hypot(c.x-x0,c.z-z0)>2.5) return; if(blocked(c.x,c.z,0.2)) return;
    const cd=clearDist(VIEW.C,c.x,c.z), gy=mapTop(PL.G,c.x,c.z); if(mapTop(PL.T,c.x,c.z)-gy>1.2) return;   /* (in a tree, a truck, a sign) */
    const H=HTS[J.sh][lk], M=J.mom[lk];
    for(let q=0;q<3;q++){ const h=H[q]; if(cd<1.2&&h<4.5) continue; if(c.mv&&h<2.5) continue;   /* over a lane only as a crane or a cable, above the riders */
      c.y=gy+h; let s=0, ws=0, hid=0, vis=0, py=0, pan=0;
      for(let m=0;m<M.length;m++){ const k=M[m], w=Math.abs(PL.t0+k/PHZ-J.ev)<0.8?2:1; s+=w*scoreAt(J,c,k,lk); ws+=w; vis+=EV.vA; if(EV.vA<0.45) hid++; if(m){ const dy=Math.abs(wrapA(EV.yaw-py))*PHZ/Math.max(1,k-M[m-1])*(lk?0.4:0.7)*R2D; if(dy>pan) pan=dy; } py=EV.yaw;
        if(hid>3) break; }
      let t=s/ws-hid*(lk?2.5:1.6); if(pan>42) t-=(pan-42)*0.04; if(c.mv) t-=0.35; if(!lk&&J.side) t+=c.sd===J.side?0.8:-0.8; if(cd<1.2) t-=0.25;
      if(lk){ const a=LK[0].c, d=Math.abs(wrapA(Math.atan2(c.z-J.cz,c.x-J.cx)-Math.atan2(a.z-J.cz,a.x-J.cx)))*R2D; if(d<24) t-=0.9*(1-d/24); }   /* (the second look from another angle than the first: the same angle twice is a jump in the picture, not a cut) */
      if(t>c.tot){ c.tot=t; c.h=h; } }
    c.y=gy+c.h; }
  /* every sample of the look: how long he is hidden, whether the lens comes too near to anybody or the dirt. false = out */
  function verify(J,c,k0,k1){
    const X=PL.X, nr=PL.nr; let hid=0, hb=0, n=0;
    for(let k=k0;k<=k1;k++){ eyeAt(c,k); if(EV.ey<mapTop(PL.T,EV.ex,EV.ez)+0.75) return false; if(c.mv){ const lg=archLegs(); if(lg) for(let q=0;q<2;q++) if(Math.hypot(EV.ex-lg[q].x,EV.ez-lg[q].z)<3) return false; }
      for(let q=0;q<PL.near.length;q++){ const w=(k*nr+PL.near[q])*RW; if(X[w+7]>1.5) continue; const a=X[w]-EV.ex, b=X[w+1]-EV.ey, d=X[w+2]-EV.ez; if(a*a+b*b+d*d<(PL.near[q]===J.a?16:6.5)) return false; }
      const dn=X[(k*nr+J.a)*RW+7]>0.5, two=J.bike?dn:J.b>=0; n++; if(shows(EV.ex,EV.ey,EV.ez,k,J.a,false)<0.4) hid++; if(two&&shows(EV.ex,EV.ey,EV.ez,k,J.bike?J.a:J.b,J.bike)<0.4) hb++; }
    c.hid=hid; c.hb=hb/Math.max(1,n); return true; }
  /* a moving average over +-h samples, n times; past the ends the line goes on as it was going: a smooth way with no lag */
  const past=(a,k0,k1,q)=>q<k0?2*a[k0]-a[Math.min(k1,2*k0-q)]:q>k1?2*a[k1]-a[Math.max(k0,2*k1-q)]:a[q];
  function smooth(a,k0,k1,h,n){ for(let p=0;p<n;p++){ for(let k=k0;k<=k1;k++){ let s=0; for(let j=-h;j<=h;j++) s+=past(a,k0,k1,k+j); smT[k]=s/(2*h+1); } for(let k=k0;k<=k1;k++) a[k]=smT[k]; } }
  /* the lens' whole way for the chosen place: where it points (the middle of the action), how long a lens; opened where the smoothed way would lose something */
  function layLens(J,c,L,k0,k1,lk){
    const h=lk?3:5, cap=lk?0.36:0.31; L.k0=k0; L.k1=k1; L.c=c; L.on=true;
    for(let k=k0;k<=k1;k++){ eyeAt(c,k); frameAt(J,k,cap); L.ex[k]=EV.ex; L.ey[k]=EV.ey; L.ez[k]=EV.ez; L.yaw[k]=k===k0?EV.yaw:L.yaw[k-1]+wrapA(EV.yaw-L.yaw[k-1]); L.pit[k]=EV.pit; L.hv[k]=EV.hv; }
    smooth(L.yaw,k0,k1,h,2); smooth(L.pit,k0,k1,h,2);
    for(let k=k0;k<=k1;k++){ eyeAt(c,k); frameAt(J,k,cap); const a=EV.ref-L.yaw[k], b=wrapA(a), hw=Math.max(Math.abs(b+EV.y0),Math.abs(b+EV.y1)), hh=Math.max(Math.abs(EV.p0-L.pit[k]),Math.abs(EV.p1-L.pit[k])); L.hv[k]=clamp(Math.max(EV.hv*0.97,fitHv(hw,hh,L.pit[k],0.86)),0.045,0.52); }
    for(let k=k0;k<=k1;k++){ let m=0; for(let j=-h;j<=h;j++){ const q=clamp(k+j,k0,k1); if(L.hv[q]>m) m=L.hv[q]; } smT[k]=m; } for(let k=k0;k<=k1;k++) L.hv[k]=smT[k];   /* (the widest near by, then smoothed: never tighter than it must be) */
    smooth(L.hv,k0,k1,h,1); smooth(L.hv,k0,k1,2,1); }
  /* the lens at race time t: a curve through the samples (no corner in the pan) */
  function cubic(a,k0,k1,x){ const i=clamp(Math.floor(x),k0,Math.max(k0,k1-1)), u=clamp(x-i,0,1), p0=past(a,k0,k1,i-1), p1=a[i], p2=a[Math.min(k1,i+1)], p3=past(a,k0,k1,i+2); return p1+0.5*u*(p2-p0+u*(2*p0-5*p1+4*p2-p3+u*(3*(p1-p2)+p3-p0))); }
  /* ---------------- what the moment is ---------------- */
  const gv=(q,i,f)=>REC.Q[q].b[REC.ghOff+i*GH+f];   /* a rider's number f in the ring's frame q */
  const byIdx=s=>s==null?-1:VIEW.rs.findIndex(x=>x.seat===s);
  const frameOf=t=>{ let q0=0; for(let q=0;q<REC.Q.length;q++) if(REC.Q[q].T<=t) q0=q; return q0; };   /* the ring's frame at race time t */
  function mateOf(i,t,rng){ const q=frameOf(t); let c=-1, bd=rng; for(let j=0;j<REC.nRs;j++){ if(j===i||gv(q,j,12)>0.5) continue; const d=Math.hypot(gv(q,j,0)-gv(q,i,0),gv(q,j,2)-gv(q,i,2)); if(d<bd){ bd=d; c=j; } } return c; }   /* the rider nearest to him then, within rng metres (-1: nobody) */
  /* a pass (a = the one who goes by, b = the one he passes): the instant their places change on the drawn track, and a real one: he comes from behind and is clear in front after it, nobody down. null = not shown yet, false = none */
  function passOf(a,b,T0,now){
    const Q=REC.Q, half=VIEW.C.L/2; let x=-1, bd=1e9; if(b<0||a<0) return false;
    for(let q=1;q<Q.length;q++){ const t=Q[q].T; if(t<T0-3.2) continue; const g0=gv(q-1,a,4)-gv(q-1,b,4), g1=gv(q,a,4)-gv(q,b,4); if(Math.abs(g1)>half) return false; if(g0<=0&&g1>0&&Math.abs(t-T0)<bd){ bd=Math.abs(t-T0); x=q; } }
    if(x<0) return now-T0<3.6?null:false;   /* (the drawn pass can come a few seconds after the tower's: a rider held up in the pack) */
    const tx=Q[x].T; if(now<tx+1.42) return null;
    let mn=0, mx=0, t0=tx-2.3; for(let q=0;q<Q.length;q++){ const t=Q[q].T; if(t<tx-2.5||t>tx+1.5) continue; if(gv(q,a,11)>0.5||gv(q,b,11)>0.5||gv(q,a,12)>0.5||gv(q,b,12)>0.5) return false; const g=gv(q,a,4)-gv(q,b,4); if(t<tx){ mn=Math.min(mn,g); if(g<-11&&t<tx-1.3) t0=Math.max(t0,t); } else mx=Math.max(mx,g); }
    if(mn>-0.8||mx<0.8) return false;
    return {sh:"pass",a:a,b:b,b0:-1e9,b1:1e9,bike:false,ev:tx,t0:t0,t1:tx+1.38,d0:tx-0.75,d1:tx+0.6,pts:[]}; }
  /* a fall that began at T0: from 1.5 s before it (he sees why) until man and bike lie still */
  const leadOf=l=>clamp(l||0,1.5,2.3);   /* how long before the fall its replay begins (s) */
  function crashOf(i,T0,now,lead){
    const Q=REC.Q; let still=-1, n=0;
    for(let q=1;q<Q.length;q++){ const t=Q[q].T, dt=t-Q[q-1].T; if(t<T0+0.9||!(dt>0)) continue; if(gv(q,i,11)<0.5) { still=t-0.3; break; } const m=Math.hypot(gv(q,i,0)-gv(q-1,i,0),gv(q,i,2)-gv(q-1,i,2))/dt, b=Math.hypot(gv(q,i,14)-gv(q-1,i,14),gv(q,i,16)-gv(q-1,i,16))/dt; if(m<0.7&&b<0.7){ if(++n>=2){ still=t; break; } } else n=0; }
    if(still<0){ if(now<T0+3.5) return null; still=T0+3.1; }
    const t1=clamp(still+0.45,T0+1.7,T0+3.5); if(now<t1+0.05) return null; const ld=leadOf(lead);   /* (brief 98: the replay starts before the mistake: the take-off of the jump, the touch) */
    return {sh:"crash",a:i,b:mateOf(i,T0,3.4),b0:T0-0.9,b1:T0+0.25,bike:true,ev:T0,t0:T0-ld,t1:t1,d0:T0-(lead>0?0.85:0.4),d1:T0+(lead>0?0.75:1.0),pts:[]}; }   /* (b: the one he touched, if any: in the picture round the moment) */
  /* the finish: the winner over the line and the man behind him; false when he is more than about a second back (no photo finish), or when the drawn race has somebody else in front at the line (a dead heat the
     setbacks turned round: slow motion would show the wrong man first) */
  function finishOf(a,T0,now){
    const q0=frameOf(T0), Dl=gv(q0,a,4); let b=-1, bd=-1e9;
    for(let j=0;j<REC.nRs;j++){ if(j===a||gv(q0,j,11)>0.5||gv(q0,j,12)>0.5) continue; const d=gv(q0,j,4); if(d>Dl+0.05) return false; if(d>bd){ bd=d; b=j; } }
    if(b<0) return false; const dt=(Dl-bd)/Math.max(5,gv(q0,b,6)); if(dt>1.15) return false;
    const t1=T0+Math.max(0.8,dt+0.5); if(now<t1+0.05) return null; const f=MX.Course.frame(VIEW.C,0,{}), y=MX.Course.ground(VIEW.C,0,0);
    return {sh:"finish",level:dt<0.2,a:a,b:b,b0:-1e9,b1:1e9,bike:false,ev:T0,t0:T0-1.8,t1:t1,d0:T0-0.6,d1:T0+Math.max(0.5,dt+0.25),pts:[f.x,y,f.z,T0-0.35,T0+0.1]}; }
  function jumpOf(i,T0,T1,now){ if(now<T1+0.75) return null; const a=frameOf(T0), b=frameOf(T1);
    return {sh:"jump",a:i,b:-1,b0:0,b1:0,bike:false,ev:T0+(T1-T0)*0.75,t0:T0-0.8,t1:T1+0.7,d0:T0+(T1-T0)*0.3,d1:T1+0.35,pts:[gv(a,i,0),gv(a,i,8),gv(a,i,2),T0-0.1,T0+(T1-T0)*0.35,gv(b,i,0),gv(b,i,8),gv(b,i,2),T0+(T1-T0)*0.6,T1+0.1]}; }
  function windowOf(e,now){ if(!REC||REC.Q.length<2) return null;
    return e.k==="crash"?crashOf(e.i,e.T,now,e.info.lead):e.k==="finish"?finishOf(e.i,e.T,now):e.k==="jump"?jumpOf(e.i,e.info.ev!=null?e.info.ev:e.T-1.2,e.T,now):passOf(e.i,byIdx(e.info.by),e.T,now); }
  /* ---------------- the plan, step by step ---------------- */
  function newJob(A,e,must){ const J=A; J.k=e.k; J.info=e.info||{}; J.must=!!must; J.st=0; J.lk=0; J.cut=0; J.n=0; J.ms=0; J.frames=0; J.maxMs=0; J.ok=false; J.done=false; J.mom=[[],[]]; J.list=null; return J; }
  function sample(J){
    const Q=REC.Q, n=REC.nRs, K=clamp(Math.floor((J.t1-J.t0)*PHZ)+1,2,PMAX); if(!PL.X||PL.nr!==n){ PL.X=new Float32Array(PMAX*n*RW); PL.nr=n; } PL.K=K; PL.t0=J.t0; const X=PL.X; let q=0;
    for(let k=0;k<K;k++){ const t=J.t0+k/PHZ; while(q<Q.length-2&&Q[q+1].T<=t) q++; const a=Q[q], z=Q[Math.min(Q.length-1,q+1)], f=z.T>a.T?clamp((t-a.T)/(z.T-a.T),0,1):0, A=a.b, Z=z.b, N1=f<0.5?A:Z;
      for(let i=0;i<n;i++){ const o=REC.ghOff+i*GH, w=(k*n+i)*RW, cr=N1[o+11]>0.5; for(let j=0;j<3;j++) X[w+j]=A[o+j]+(Z[o+j]-A[o+j])*f; X[w+3]=N1[o+3]; for(let j=0;j<3;j++) X[w+4+j]=cr&&A[o+11]>0.5&&Z[o+11]>0.5?A[o+14+j]+(Z[o+14+j]-A[o+14+j])*f:N1[o+(cr?14+j:j)]; X[w+7]=N1[o+12]>0.5?2:cr?1:0; } }
    /* the decisive spot, the way they ride there, how far along it he is (the cable camera's drive), who comes near, which side the live lens was on */
    const ke=clamp(Math.round((J.ev-J.t0)*PHZ),1,K-2), at=(k,i)=>(clamp(k,0,K-1)*n+i)*RW, k2=J.bike?clamp(ke+Math.round(1.1*PHZ),0,K-1):ke, a0=at(ke-(J.bike?5:3),J.a), a1=at(ke+(J.bike?0:3),J.a), wb=J.bike?at(k2,J.a):J.b>=0?at(ke,J.b):at(ke,J.a), we=at(ke,J.a);
    let ux=X[a1]-X[a0], uz=X[a1+2]-X[a0+2]; const ul=Math.hypot(ux,uz); if(ul>0.3){ ux/=ul; uz/=ul; } else { ux=Math.cos(X[we+3]); uz=Math.sin(X[we+3]); } PL.ux=ux; PL.uz=uz;
    J.cx=(X[we]+X[wb+(J.bike?4:0)])/2; J.cz=(X[we+2]+X[wb+(J.bike?6:2)])/2; J.ke=ke;
    for(let k=0;k<K;k++){ const w=(k*n+J.a)*RW; PL.pr[k]=(X[w]-J.cx)*ux+(X[w+2]-J.cz)*uz; } smooth(PL.pr,0,K-1,5,2);
    PL.near.length=0; for(let i=0;i<n;i++){ let ok=false; for(let k=0;k<K&&!ok;k+=3){ const w=(k*n+i)*RW; ok=X[w+7]<1.5&&Math.hypot(X[w]-J.cx,X[w+2]-J.cz)<36; } if(ok) PL.near.push(i); }
    { const b=Q[frameOf(J.ev)].b, o=REC.camOff, x=b[o]-J.cx, z=b[o+2]-J.cz, d=Math.hypot(x,z), s=(-x*uz+z*ux)/(d||1); J.side=d<70&&Math.abs(s)>0.25?(s>0?1:-1):0; } }
  /* the moments a look is scored on: spread over it, the decisive one among them */
  function moments(J,lk){ const M=J.mom[lk], k0=lk?J.k2:J.k0, k1=lk?J.k3:PL.K-1, n=lk?6:9; M.length=0; for(let i=0;i<n;i++) M.push(Math.round(k0+(k1-k0)*i/(n-1))); if(J.ke>k0&&J.ke<k1){ let b=1; for(let i=1;i<n-1;i++) if(Math.abs(M[i]-J.ke)<Math.abs(M[b]-J.ke)) b=i; M[b]=J.ke; } }
  /* one small piece of the work (well under a millisecond) */
  function planBit(J){
    if(J.st===0){ sample(J); J.k0=0; J.k2=clamp(Math.round((J.d0-J.t0)*PHZ),0,PL.K-2); J.k3=clamp(Math.round((J.d1-J.t0)*PHZ),J.k2+1,PL.K-1); mapBegin(J.cx,J.cz); J.st=1; return; }
    if(J.st===1){ if(mapStep(1)) J.st=2; return; }
    if(J.st===2){ moments(J,J.lk); J.list=places(J,J.lk); J.i=0; J.st=3; return; }
    if(J.st===3){ if(J.i<J.list.length){ tryPlace(J,J.list[J.i++],J.lk); J.n++; return; } J.list=J.list.filter(c=>c.tot>-1e5).sort((a,b)=>b.tot-a.tot); J.i=0; J.best=null; J.worst=null; J.st=4; return; }
    if(J.st===4){ const c=J.list[J.i], k0=J.lk?J.k2:J.k0, k1=J.lk?J.k3:PL.K-1, B=J.best;
      if(c&&J.i<14&&!(B&&(J.i>=7||c.tot<B.t2))){ J.i++; if(verify(J,c,k0,k1)){ c.t2=c.tot-4*c.hb-0.4*c.hid; if(c.hid<=(J.lk?0:1)){ if(!B||c.t2>B.t2) J.best=c; } else if(!J.worst||c.hid<J.worst.hid||(c.hid===J.worst.hid&&c.t2>J.worst.t2)) J.worst=c; } return; }
      const c1=J.best||(J.must?J.worst||J.list[0]:null);
      if(!J.lk){
        if(!c1){ if(J.cut<2&&J.ev-(J.t0+J.k0/PHZ)>1.35){ J.cut++; J.k0=Math.min(J.k2,J.k0+Math.round(0.45*PHZ)); J.st=2; return; } J.done=true; J.why="no place"; return; }   /* (nothing sees all of it: once more with a shorter run-in; then no replay) */
        if(!J.must&&c1.t2<(J.sh==="crash"?3.6:4.2)){ J.done=true; J.why="poor "+c1.t2.toFixed(1); return; }
        layLens(J,c1,LK[0],J.k0,PL.K-1,0); J.lk=1; J.st=2; LK[1].on=false; J.t2=c1.t2; return; }
      if(c1&&(c1.t2==null||c1.t2>3.4)) layLens(J,c1,LK[1],J.k2,J.k3,1); else { LK[1].on=false; }
      J.ok=true; J.done=true; } }
  /* the plan's work for this frame: at most ms milliseconds of it. true when the plan is done (J.ok: there is a picture) */
  function planStep(J,ms){ const a=now(); let b=a; while(!J.done){ planBit(J); b=now(); if(b-a>=ms) break; } J.ms+=b-a; J.frames++; if(b-a>J.maxMs) J.maxMs=b-a; return J.done; }
  /* o = {A (the planned action: newJob, its looks in LK), auto, fin (the finish replay: not cut by the flag), k, info (for the announcers)}. Never on a hidden page, in reduced motion, or with a ring too short */
  function replayStart(o){
    const A=o.A;
    if(RP||!A||!A.ok||!VIEW.R||!VIEW.rs.length||VIEW.mode!=="race"||motion()==="off") return false;
    if(typeof document!=="undefined"&&document.hidden) return false;
    if(!REC||REC.R!==VIEW.R||!REC.Q.length||!VIEW.rs[A.a]) return false;
    const Q=REC.Q, ev=A.ev, ts=PL.t0+LK[0].k0/PHZ, te=PL.t0+LK[0].k1/PHZ; if(Q[0].T>ts+0.25) return false;   /* (the ring has let its first frames go meanwhile) */
    RP={tp:ts,te:te,ts:ts,ev:ev,subj:A.a,i:0,real:0,style:0,A:A,k:o.k||"manual",auto:!!o.auto,fin:!!o.fin||!!VIEW.finished,info:o.info||{},T0:+VIEW.T||0,frames:0,maxReal:14,cut:true,sw:false,b0:null,b1:null,f:0,e0T:0,e1T:0,dtp:0,log:null};
    if(VIEW.FX&&VIEW.FX.group) VIEW.FX.group.visible=false;   /* (the live meshes are re-posed from the ring; the dust and the clods are not recorded) */
    replays++; camS.snap=true; if(shot&&shot.type==="crash"&&shot.seq&&o.k==="crash"&&shot.subj===A.a) shot.seq.over=true;   /* (brief 84: he has been seen going down twice: after this the race again) */
    if(KEPT.e&&(!KEPT.done||(o.k==="crash"&&KEPT.e.i===A.a))) keepDrop();   /* (brief 84: a held fall's own recording goes when this replay shows that very fall, or when it is not whole yet: the ring stops now and starts again after the replay, so its last seconds would never come and the picture would stand still) */
    WAIT.length=0; for(let q=MORE.length-1;q>=0;q--) if(!MORE[q].done||o.k==="crash"&&MORE[q].e.k==="crash"&&MORE[q].e.i===A.a&&Math.abs(MORE[q].e.T-ev)<2) dropMore(q);
    /* where the moment was (for the talk: "in turn three") and where the replay's first frame has him (the tests: within 1 m of the race at that time) */
    const r=VIEW.rs[A.a], gi=REC.ghOff+A.a*GH; let ge=Q[0], g0=Q[0]; for(let q=0;q<Q.length;q++){ if(Q[q].T<=ev) ge=Q[q]; if(Q[q].T<=ts) g0=Q[q]; }
    const sec=VIEW.C&&VIEW.C.L>0?clamp(ge.b[gi+13]/VIEW.C.L,0,1):null;
    RP.log={k:RP.k,auto:RP.auto,T:+(+VIEW.T||0).toFixed(2),ev:+ev.toFixed(2),ts:+ts.toFixed(2),te:+te.toFixed(2),seat:r?r.seat:-1,i:A.a,by:A.b,lite:true,frames:0,real:0,cut:"",
      p0:[+g0.b[gi].toFixed(2),+g0.b[gi+1].toFixed(2),+g0.b[gi+2].toFixed(2)],p0T:+g0.T.toFixed(3),sector:sec!=null?+sec.toFixed(3):null,plan:planInfo(A)};
    RPX.log.push(RP.log); if(RPX.log.length>40) RPX.log.shift();
    RPX.lastT=+VIEW.T||0;
    const inf=Object.assign({},RP.info,{s:r?r.seat:-1,kind:RP.k,auto:RP.auto,sector:sec});
    try{ const S=GLB.MXWar&&GLB.MXWar.Sfx; if(S&&S.replay) S.replay("in"); }catch(e){}
    if(VIEW.emit) VIEW.emit("replay",inf);
    return true;
  }
  /* (the tests) what was planned: the places tried, the two chosen (angle to the way they ride, metres away, metres up, points, samples hidden), the work in ms */
  function planInfo(A){ const o=L=>L.on?{ph:L.c.ph*L.c.sd,R:L.c.R,h:+L.c.h.toFixed(1),mv:L.c.mv,tot:+(L.c.tot||0).toFixed(1),t2:+(L.c.t2||0).toFixed(1),hid:L.c.hid,hb:+L.c.hb.toFixed(2),n:L.k1-L.k0+1}:null; return {n:A.n,cut:A.cut,ms:+A.ms.toFixed(1),frames:A.frames,maxMs:+A.maxMs.toFixed(2),side:A.side,a:o(LK[0]),b:o(LK[1])}; }
  function replayEnd(quiet){
    if(!RP) return;
    const P=RP;
    if(VIEW.FX&&VIEW.FX.group) VIEW.FX.group.visible=true;
    RP=null; if(REC) recClear();   /* the ring starts again (live frames recorded after the gap would not join the old ones) */
    if(P.log){ P.log.frames=P.frames; P.log.real=+P.real.toFixed(2); P.log.cut=RPX.cut||""; P.log.endT=+(+VIEW.T||0).toFixed(2); }
    RPX.cut="";
    camS.snap=true; if(!quiet&&shot&&VIEW.mode==="race") pickShot(true,null,true);
    try{ const S=GLB.MXWar&&GLB.MXWar.Sfx; if(S&&S.replay&&!quiet) S.replay("out"); }catch(e){}
    if(VIEW.emit) VIEW.emit("replayEnd",{kind:P.k,s:P.log?P.log.seat:-1});
  }
  /* brief 72: the live riders' memory a lite replay frame (or the full replay's bone write) borrowed is given back before the next live step */
  function preStep(){
    if(!REC||!REC.dirty) return; REC.dirty=false;
    const R=VIEW.R, sv=REC.sv; if(!R||R!==REC.R) return;
    if(sv.bones&&sv.bones.length===R.bones.length) R.bones.set(sv.bones);
    if(sv.lite){ sv.lite=false; R.vis.set(sv.vis); R.pos.set(sv.pos); R.mud.set(sv.mud); if(sv.lens) R.lens.set(sv.lens); if(sv.fa&&R.film) R.film.instanceMatrix.array.set(sv.fa); R.wind.set(sv.wind); R.M.shadow.instanceMatrix.array.set(sv.sm); if(sv.sc&&R.M.shadow.instanceColor) R.M.shadow.instanceColor.array.set(sv.sc); }
  }
  function saveBones(){ const R=VIEW.R, sv=REC.sv||(REC.sv={}); if(!sv.bones||sv.bones.length!==R.bones.length) sv.bones=new Float32Array(R.bones.length); if(!REC.dirty) sv.bones.set(R.bones); REC.dirty=true; }
  function copyTo(dst,src){ if(!dst||dst.length!==src.length) dst=new src.constructor(src.length); dst.set(src); return dst; }
  /* one lite frame onto the live meshes, from the replay's camera (called at the end of camera(), once the lens is placed) */
  const lS={kc:0,compF:0,compR:0,spinF:0,spinR:0,mud:0,steer:0,red:false,lodD:0,lodCut:false}, lP=new THREE.Vector3(), lQ0=new THREE.Quaternion(), lQ1=new THREE.Quaternion(), lS1=new THREE.Vector3(1,1,1), lBM=new THREE.Matrix4(), lV=new THREE.Vector3(), lCQ=new THREE.Quaternion();
  function liteApply(P){
    const R=REC.R; if(!P.b0||!R||R!==VIEW.R) return;
    const K=R.M.bk, n=REC.nRs, b0=P.b0, b1=P.b1, f=P.f, nb=NB*12, sv=REC.sv, cam=VIEW.cam;
    const sm=R.M.shadow.instanceMatrix.array, sc=R.M.shadow.instanceColor?R.M.shadow.instanceColor.array:null, fa=R.film?R.film.instanceMatrix.array:null;
    sv.sp=copyTo(sv.sp,K.sp); sv.cur=copyTo(sv.cur,K.cur); sv.dist=copyTo(sv.dist,K.dist); saveBones();
    if(!sv.lite){ sv.vis=copyTo(sv.vis,R.vis); sv.pos=copyTo(sv.pos,R.pos); sv.mud=copyTo(sv.mud,R.mud); sv.lens=copyTo(sv.lens,R.lens); sv.fa=fa?copyTo(sv.fa,fa):null; sv.wind=copyTo(sv.wind,R.wind); sv.sm=copyTo(sv.sm,sm); sv.sc=sc?copyTo(sv.sc,sc):null; sv.lite=true; }   /* (the live riders' drawn state: put back by preStep) */
    const th2=Math.tan(cam.fov*PI/360), dtE=Math.max(1e-3,P.e1T-P.e0T);
    cam.updateMatrixWorld(); lCQ.copy(cam.quaternion).invert();
    const rpf=GLB.MXWar&&GLB.MXWar.Engine&&GLB.MXWar.Engine.rpFeed;   /* the bikes' sound in a slow-motion replay: the engines play the ring's riders (mxsound.js rpFeed) */
    for(let i=0;i<n;i++){ const o=i*LR, Bn=f<0.5?b0:b1;
      if(!(Bn[o+14]>0.5)||!(b0[o+14]>0.5)&&!(b1[o+14]>0.5)){ hideBike(R.M,i); R.vis[i]=0; sm.fill(0,i*32,i*32+32); continue; }
      const A=b0[o+14]>0.5?b0:b1, Z=b1[o+14]>0.5?b1:b0, L=k=>A[o+k]+(Z[o+k]-A[o+k])*f;   /* (a rider shown in only one of the two samples: that one) */
      lP.set(L(0),L(1),L(2)); lQ0.set(A[o+3],A[o+4],A[o+5],A[o+6]); lQ1.set(Z[o+3],Z[o+4],Z[o+5],Z[o+6]); lQ0.slerp(lQ1,f); lBM.compose(lP,lQ0,lS1);
      lS.compF=L(7); lS.compR=L(8); lS.spinF=L(9); lS.spinR=L(10); lS.mud=Bn[o+11]>=0?L(11):null; lS.steer=L(12); lS.red=Bn[o+13]>0.5; lS.kc=Bn[o+68]|0;
      { const q=R.pb, ob=i*24, e=lBM.elements; if(q){ for(let k=0;k<16;k++) q[ob+k]=e[k]; q[ob+16]=lS.compF; q[ob+17]=lS.compR; q[ob+18]=lS.spinF; q[ob+19]=lS.spinR; q[ob+20]=lS.mud!=null?lS.mud:-1; q[ob+21]=lS.steer; q[ob+22]=lS.red?1:0; q[ob+23]=lS.kc|0; } }   /* brief 99: the bike's pose as R.pb has it, so the level of detail is worked out again from the lens as drawn (r3d-riders.js relod) */
      if(rpf){ const gi=REC.ghOff+i*GH; rpf(i,lP.x,lP.y,lP.z,A[gi+6]+(Z[gi+6]-A[gi+6])*f,A[gi+9]>0.5&&Z[gi+9]>0.5,A[gi+11]>0.5||Z[gi+11]>0.5,P.style?0.4:0.7); }
      const dx=lP.x-cam.position.x, dy=lP.y-cam.position.y, dz=lP.z-cam.position.z, dd=Math.sqrt(dx*dx+dy*dy+dz*dz);   /* the level of detail as from the replay's lens (race3d.js rider(): the same rule) */
      lV.set(dx,dy+0.6,dz).applyQuaternion(lCQ); const dz2=-lV.z, off=dz2<-1||Math.abs(lV.x)>th2*cam.aspect*dz2+4||Math.abs(lV.y)>th2*dz2+4;
      lS.lodD=(dz2>0.5?Math.min(dd,dz2*1.02):dd)*(th2/0.577)*(off?2.6:1); lS.lodCut=!!P.cut;
      const vx=(Z[o]-A[o])/dtE, vz=(Z[o+2]-A[o+2])/dtE, dSp=Math.sqrt(vx*vx+vz*vz)*P.dtp/BIKE.WR;   /* the wheels' blur: how far they turn in this frame of the slowed clock */
      K.sp[i*2]=lS.spinF-dSp; K.sp[i*2+1]=lS.spinR-dSp;
      poseBike(R.M,i,lBM,lS);
      R.pos[i*3]=lP.x; R.pos[i*3+1]=lP.y; R.pos[i*3+2]=lP.z; R.vis[i]=1; R.wind[i]=L(15); R.mud[i]=L(16); R.lens[i]=L(51);
      if(fa){ const fo=i*16; for(let k=0;k<16;k++) fa[fo+k]=A[o+52+k]+(Z[o+52+k]-A[o+52+k])*f; }
      const bb=i*nb, ob=o+LB, bo=R.bones; for(let k=0;k<nb;k++) bo[bb+k]=A[ob+k]+(Z[ob+k]-A[ob+k])*f;
      for(let k=0;k<32;k++) sm[i*32+k]=A[o+17+k]+(Z[o+17+k]-A[o+17+k])*f;
      if(sc){ const a=L(49), c2=L(50); sc[i*6]=sc[i*6+1]=sc[i*6+2]=a; sc[i*6+3]=sc[i*6+4]=sc[i*6+5]=c2; } }
    const sdt=R.dt; commit(R,cam,0); R.dt=sdt;   /* (dt 0: the riders' clock and their springs' step are the live race's) */
    R.M.shadow.instanceMatrix.needsUpdate=true; if(R.M.shadow.instanceColor) R.M.shadow.instanceColor.needsUpdate=true;
    K.sp.set(sv.sp); K.cur.set(sv.cur); K.dist.set(sv.dist);   /* (the bikes' level-of-detail hysteresis and wheel-blur memory are the live race's) */
    P.cut=false;
  }
  /* one replay frame: advance the playhead, place the camera on its planned way (the riders are drawn from the ring once the lens is placed: liteApply) */
  function replayFrame(dt){
    const Q=REC.Q, P=RP;
    /* back to live: the flag (the white flag, or the checkered one for any replay but the finish's), the race view leaving the race */
    if(!P.fin&&(VIEW.finished||(P.auto&&(VIEW.flag==="white"||VIEW.flag==="checkered")))){ RPX.cut="flag"; replayEnd(); return; }
    if(!Q.length){ RPX.cut="ring"; replayEnd(); return; }
    if(P.sw){ P.sw=false; P.cut=true; camS.snap=true; }
    const sp=P.style?0.4:0.7, tp0=P.tp;   /* the whole moment at 70% speed, then the decisive second at 40% */
    P.tp=Math.min(P.te,P.tp+Math.max(0,dt)*sp); P.real+=Math.max(0,dt); P.dtp=P.tp-tp0; P.frames++;
    while(P.i<Q.length-2&&Q[P.i+1].T<=P.tp) P.i++;
    while(P.i>0&&Q[P.i].T>P.tp) P.i--;
    const e0=Q[P.i], e1=Q[Math.min(Q.length-1,P.i+1)], f=e1.T>e0.T?clamp((P.tp-e0.T)/(e1.T-e0.T),0,1):0, b0=e0.b, b1=e1.b;
    P.b0=b0; P.b1=b1; P.f=f; P.e0T=e0.T; P.e1T=e1.T;   /* (drawn at the end of camera(), from the placed lens: liteApply) */
    /* the lens: the planned way (layLens), read at the playhead */
    const L=LK[P.style], x=(P.tp-PL.t0)*PHZ, k0=L.k0, k1=L.k1, yw=cubic(L.yaw,k0,k1,x), pt=cubic(L.pit,k0,k1,x), hv=clamp(cubic(L.hv,k0,k1,x),0.04,0.55), gi=REC.ghOff+P.subj*GH;
    tv4.set(b0[gi]+(b1[gi]-b0[gi])*f,b0[gi+1]+(b1[gi+1]-b0[gi+1])*f,b0[gi+2]+(b1[gi+2]-b0[gi+2])*f);
    E.set(cubic(L.ex,k0,k1,x),L.ey[k0],cubic(L.ez,k0,k1,x)); { const d=Math.max(3,E.distanceTo(tv4)), c=Math.cos(pt)*d; T.set(E.x+Math.cos(yw)*c,E.y+Math.sin(pt)*d,E.z+Math.sin(yw)*c); } cFocus.copy(tv4);
    { const a=asp0(); RG.fov=2*(a<1?Math.atan(Math.tan(hv)*Math.max(0.78,Math.pow(a,0.55))):hv)*R2D; FS.snap(lensFov(RG.fov,a,"replay")); }   /* (the zoom is the plan's own: no follower behind it; upright phones: lensFov widens every shot, the plan has the width already) */
    RG.roll=0; RG.near=0.5; RG.clr=0.7; RG.follow=true;
    if(P.frames===1&&P.log) P.log.first=[+tv4.x.toFixed(3),+tv4.y.toFixed(3),+tv4.z.toFixed(3),+P.tp.toFixed(3)];   /* (the tests: the subject where the replay's first frame draws him, against the race at that clock) */
    if(P.tp>=P.te-1e-4&&P.style===0&&LK[1].on){ const M=LK[1]; P.style=1; P.i=0; P.tp=PL.t0+M.k0/PHZ; P.te=PL.t0+M.k1/PHZ; P.sw=true; return; }   /* the second look: a clean cut (this frame is the first look's last) */
    if(P.tp>=P.te-1e-4||P.real>P.maxReal){ RPX.cut=P.tp>=P.te-1e-4?"":"time"; replayEnd(); }
  }
  /* THE AUTOMATIC REPLAYS (brief 72; brief 114: which moments, and each one planned). rpEvent(kind, i, info): a true moment of the picture (race3d.js: "crash" as the bike goes down, "lead" / "podium" as the
     tower's order changes on the track, "jump" a big landing of the leader or the person's rider); the biggest ones score first: the leader's crash 6, the person's own 5.5, a top-five crash 5, a pass for the
     lead 4.5, any other fall 4 (since brief 110 a race has 1 to 5 of them), a pass for the podium late in the race 3.5, a big jump 2 (Often only); never a rider a lap down. A moment waits until the live picture has
     shown it (a crash 3.2 s, a pass 2.4 s) and its replay is planned meanwhile (windowOf: is it a real one, is all of it on the ring; planStep: where the lens stands). No good place = no replay. A pass for the
     lead or a big crash LIVE ends a replay that has run 2 s (back to live). */
  function rpLimits(){ const often=RPX.set==="often", est=(+VIEW.lenLaps||0)*((VIEW.C&&VIEW.C.Tlap)||60), long=est>480; return {gap:often?30:45,max:often?(long?8:5):(long?5:3),long:long}; }
  function isMeI(i){ const r=VIEW.rs[i]; return !!(r&&VIEW.meSeats&&VIEW.meSeats.indexOf(r.seat)>=0); }
  function rpEvent(k,i,info){
    if(VIEW.mode!=="race"||i==null||i<0||!VIEW.rs[i]||VIEW.clip) return;   /* (number 14: nothing is kept while a clip plays the race again) */
    info=info||{}; const T=+VIEW.T||0, rank=info.rank!=null?info.rank:-1, me=isMeI(i);
    RPX.dbg["e_"+k]=(RPX.dbg["e_"+k]|0)+1;
    let sc=0;
    if(k==="crash"&&VIEW.hurt&&VIEW.hurt(i)) return;   /* (number 9: no slow-motion replay of a fall that hurt a man) */
    if(k==="crash"){ const li=VIEW.leaderIdx(), lap=li>=0&&VIEW.C&&(VIEW.rs[li].D||0)-(VIEW.rs[i].D||0)>VIEW.C.L*0.95; sc=rank===0?6:me?5.5:lap?0:(rank>=0&&rank<5)?5:4; if(!sc) RPX.why="crash: a lap down"; }
    else if(k==="lead") sc=4.5;
    else if(k==="podium") sc=3.5;
    else if(k==="jump") sc=RPX.set==="often"?2:0;
    else if(k==="pass"){ if(RPX.set==="off"||RP||!((info.sc||0)>=LM().sc)) return; WAIT.push({k:k,i:i,T:T,ev:T,sc:info.sc,info:info,wait:0,no:false}); if(WAIT.length>8) WAIT.shift(); return; }   /* (number 38: a pass that means something: a replay only when the picture did not show it) */
    if(sc<=0) return;
    const ev=k==="jump"&&info.ev!=null?(info.ev+T)/2:T+(k==="crash"?0.35:0), e={k:k,i:i,T:T,ev:ev,sc:sc,info:info,wait:k==="crash"?3.2:k==="jump"?1.0:2.4,no:false};
    if(sc>=3.5) RPX.recent=e;   /* (the Replay button's "last big moment") */
    if(RPX.set==="off") return;
    RPX.pend.push(e); if(RPX.pend.length>8) RPX.pend.shift(); if(k!=="jump"&&!RP&&DR()){ WAIT.push(e); if(WAIT.length>8) WAIT.shift(); }
    if(RP&&!RP.fin&&sc>=5.5&&RP.real>2){ RPX.cut="live:"+k; replayEnd(); }   /* (the leader or the person's rider goes down LIVE: back to live at once) */
  }
  /* the winner's flag (race3d.js, as the checkered flag is shown): the finish replay after it */
  function rpFinish(i,info){ if(RPX.finT>=0||i==null||i<0) return; RPX.finT=+VIEW.T||0; RPX.finWin=i; RPX.finInfo=info||{}; RPX.recent={k:"finish",i:i,T:RPX.finT,ev:RPX.finT,sc:7,info:RPX.finInfo,wait:2.6}; }
  function gateOK(){ if(VIEW.finished&&VIEW.dir&&VIEW.dir.soon(7)) return false; if(typeof RPX.gate!=="function") return true; try{ return RPX.gate()!==false; }catch(e){ return true; } }
  /* the leader is about to start his last lap (or is on it): no automatic replay now (it would cover the last lap) */
  function lastLapNear(){
    if(VIEW.flag==="white"||VIEW.flag==="checkered") return true;
    const n=+VIEW.lapNo||0, L=+VIEW.lenLaps||0; if(L>0&&n>=L) return true;
    if(L>0&&n===L-1&&VIEW.C){ const li=VIEW.leaderIdx(), r=li>=0?VIEW.rs[li]:null; if(r&&!r.onStart){ const tl=(VIEW.C.L-(r.s||0))/Math.max(4,r.v||8); if(tl<11) return true; } }
    return false;
  }
  /* brief 84: A FALL THE PICTURE DID NOT SHOW (holdFall): its frames, from the mistake before it (1.7 to 2.5 s) to 3.7 s after it, are copied off the ring as they come (four a frame at most: well under a tenth of a millisecond each) and
     wait, one fall at a time (the biggest), for the next quiet moment: no big story for 2 s, not the last lap, no other replay in the last 30 s, the race's own number of replays not used up, 45 s at the longest.
     Then it is planned and shown like any other (windowOf, planStep, replayStart): only the frames come from KEPT.Q. */
  const KEPT={e:null,Q:[],T:0,done:false};
  /* number 38 ("we can always pan back to a certain moment"): MORE = the other missed moments' clips (KEPT is the next one to be shown), WAIT = the moments of the last seconds: were they in the live picture? (r3d-director.js missed) */
  const MORE=[], WAIT=[], DR=()=>VIEW.dir, lifeOf=e=>DR()?DR().life(e):45, LM=()=>DR()?DR().limits(RPX.set):{max:0,gap:30,sc:9};
  const freeQ=Q=>{ if(REC) while(Q.length) REC.pool.push(Q.pop()); Q.length=0; }, dropMore=q=>{ freeQ(MORE[q].Q); MORE.splice(q,1); };
  function putBy(){ if(KEPT.e){ MORE.push({e:KEPT.e,Q:KEPT.Q,T:KEPT.T,done:KEPT.done}); KEPT.e=null; KEPT.Q=[]; KEPT.done=false; } while(MORE.length>2){ let w=0; for(let q=1;q<MORE.length;q++) if(MORE[q].e.sc<MORE[w].e.sc) w=q; dropMore(w); } }   /* (three clips at the most, the least of them goes) */
  function pickKept(T){ for(let q=MORE.length-1;q>=0;q--){ const m=MORE[q]; if(T-m.e.T>lifeOf(m.e)||T<m.e.T||m.done&&DR()&&DR().stale(m.e)) dropMore(q); } if(JOB&&KEPT.e&&JOB.src===KEPT.e||!MORE.length||KEPT.e&&!KEPT.done) return; let b=-1; for(let q=0;q<MORE.length;q++) if(MORE[q].done&&(b<0||MORE[q].e.sc>MORE[b].e.sc)) b=q; if(b<0||KEPT.e&&KEPT.e.sc>=MORE[b].e.sc) return; const m=MORE.splice(b,1)[0]; putBy(); KEPT.e=m.e; KEPT.Q=m.Q; KEPT.T=m.T; KEPT.done=true; }
  /* a moment that has run its course: was it in the live picture? Not: its frames are kept for a quiet spell */
  function missStep(){ const T=+VIEW.T||0, D=DR(); if(!D||!REC||!REC.Q.length) return; for(let q=WAIT.length-1;q>=0;q--){ const e=WAIT[q]; if(e.kept||T<e.T||T-e.T>5.2){ WAIT.splice(q,1); continue; } if(T-e.T<1.2) continue; const A=windowOf(e,T); if(A===null) continue; WAIT.splice(q,1); if(!A){ RPX.dbg["x_"+e.k]=(RPX.dbg["x_"+e.k]|0)+1; continue; } if(!D.missed(e,A)){ RPX.dbg["s_"+e.k]=(RPX.dbg["s_"+e.k]|0)+1; continue; }
      const p=RPX.pend.indexOf(e); if(p>=0) RPX.pend.splice(p,1); if(JOB&&JOB.src===e) JOB=null; if(MISS.length<60) MISS.push({k:e.k,s:seatOf(e.i),T:+e.T.toFixed(2),sc:e.sc}); if(REC.Q[0].T>A.t0+0.3) continue; const low=MORE.length>=2&&KEPT.e&&MORE.every(m=>m.e.sc>=e.sc)&&KEPT.e.sc>=e.sc; if(low) continue; putBy(); KEPT.e=e; e.kept=true; e.wait=0; KEPT.T=A.t0-0.25; e.to=A.t1+0.12; } }
  const MISS=[];
  function keepDrop(){ if(REC) while(KEPT.Q.length) REC.pool.push(KEPT.Q.pop()); KEPT.Q.length=0; KEPT.e=null; KEPT.done=false; }
  function keepFall(i,T0){ if(RPX.set==="off"||!REC||REC.R!==VIEW.R) return; const p=RPX.pend.filter(x=>x.k==="crash"&&x.i===i&&Math.abs(x.T-T0)<0.6)[0]; if(!p) return;
    RPX.pend.splice(RPX.pend.indexOf(p),1); if(JOB&&JOB.src===p) JOB=null; if(DR()){ const n=DR().pile(i,T0); if(n>1){ p.pile=n; p.sc+=0.4*Math.min(n-1,4); if(KEPT.e&&KEPT.e.pile&&Math.abs(KEPT.e.T-T0)<1.8) keepDrop(); for(let q=MORE.length-1;q>=0;q--) if(MORE[q].e.pile&&Math.abs(MORE[q].e.T-T0)<1.8) dropMore(q); } putBy(); } else { if(KEPT.e&&KEPT.e.sc>=p.sc&&T0-KEPT.e.T<30) return; keepDrop(); } KEPT.e=p; p.wait=0; p.kept=true; if(MISS.length<60) MISS.push({k:p.k,s:seatOf(p.i),T:+p.T.toFixed(2),sc:p.sc,held:1}); KEPT.T=p.T-leadOf(p.info.lead)-0.25; }
  function keepStep(){ keepClip(KEPT); for(let q=0;q<MORE.length;q++) keepClip(MORE[q]); }
  function keepClip(K){ const Q=REC&&REC.Q; if(!K.e||K.done||!Q) return; let n=0; for(let q=0;q<Q.length&&n<4;q++){ const f=Q[q]; if(f.T<=K.T) continue; if(f.T>(K.e.to||K.e.T+3.75)){ K.done=true; break; }
      let c=REC.pool.length?REC.pool.pop():{T:0,b:new Float32Array(REC.total)}; c.T=f.T; c.b.set(f.b); K.Q.push(c); K.T=f.T; n++; } }
  function onRing(Q,f){ const q=REC.Q; REC.Q=Q; try{ return f(); } finally{ REC.Q=q; } }
  const quiet=T0=>{ const M=bigNow(), t=+VIEW.T||0; if(M?(M.kind==="lead-change"||M.kind==="pass"||t-T0<waitFor(M)+4):t-BIG.end<=2) return false; if(calmAuto()&&(SOON.leadAt<=6||DR()&&(actScan(),DR().breaks(ACT,M)))) return false; return quietShot(); };   /* (the calm cameraman: no replay that the live race would cut after two seconds: a new leader coming, a fall ahead) */
  const quietShot=()=>!HELD.length&&shot&&shot.type!=="crash"&&shot.type!=="line"&&shot.type!=="gate"&&shot.type!=="turn1"&&shot.t>(calmAuto()?Math.min(shot.min,7):1.5)&&!lastLapNear();   /* (calm: a replay of a moment that waits comes where the live shot would end anyway) */
  let autoT=0, BUD=1.5;   /* ms of planning a frame: about 9% of the frame's length (1.5 at 60 frames a second, 3 at 30: a slow device must be done in time too) */
  const minRing=()=>+GLB.__mxRpMinN>0?+GLB.__mxRpMinN:6;   /* (a test of a page drawn at 1 frame a second, headless, sets fewer: never the game) */
  const ringOK=()=>{ const Q=REC?REC.Q:null, n=minRing(); return !!Q&&Q.length>=n&&Q[Q.length-1].T-Q[0].T>=(n<6?0.5:2.0); };   /* (2 s of race: by time, not by count: a slow device records fewer frames a second) */
  /* a planned job goes on for this frame's share, then starts once the live picture has had its time (ready); true while it is this job's turn */
  function jobTurn(ready,fin){
    const J=JOB; if(!J) return false;
    const kq=J.src===KEPT.e&&KEPT.e?KEPT.Q:null, RQ=kq||(REC&&REC.Q);
    if(!REC||REC.R!==VIEW.R||!RQ.length||RQ[0].T>J.t0+J.k00){ RPX.dbg.late=(RPX.dbg.late|0)+1; JOB=null; if(kq) keepDrop(); return false; }   /* (its first frames have left the ring) */
    if(!J.done){ if(kq) onRing(kq,()=>planStep(J,BUD)); else planStep(J,BUD); return true; }
    if(!J.ok){ RPX.dbg["no_"+J.k]=(RPX.dbg["no_"+J.k]|0)+1; RPX.why=J.k+": "+J.why; if(J.src) J.src.no=true; JOB=null; if(kq) keepDrop(); return false; }
    if(!ready||!gateOK()||(!fin&&shot&&(shot.t<2.0||young()||shot.type==="crash"&&shot.t<3.5))) return true;   /* (the audit: no second cut inside two seconds of the last) */
    if(!kq&&!fin&&DR()&&J.src){ const M=bigNow(); if(M&&M.hot&&(M.kind!=="lead-change"||FRONT[0]&&FRONT[0].gap<=2.6)){ const e=J.src, p=RPX.pend.indexOf(e); if(p>=0) RPX.pend.splice(p,1); JOB=null; putBy(); KEPT.e=e; KEPT.Q.length=0; KEPT.done=false; e.kept=true; e.wait=0; KEPT.T=J.t0-0.25; e.to=J.t1+0.12; return false; } }   /* (number 38: two are side by side at the front right now: this replay waits for a quiet spell too) */
    if(kq){ const d9=(+VIEW.T||0)-J.src.T; if(d9>lifeOf(J.src)||DR()&&DR().stale(J.src)){ JOB=null; keepDrop(); return false; } if(VIEW.finished&&DR()?DR().soon(9):!quiet(J.src.T)||busy9(d9,J.src)) return true; J.src.shown=true; recClear(); KEPT.Q=REC.Q; REC.Q=kq; KEPT.e=null; KEPT.done=false; RPX.dbg.kept=(RPX.dbg.kept|0)+1; }   /* (the kept frames are the ring now: the replay's end clears it as ever) */
    JOB=null; const ok=replayStart({A:J,k:J.k,auto:true,fin:fin,info:J.info}); if(ok&&!fin){ if(kq&&DR()) RPX.nk=(RPX.nk|0)+1; else RPX.n++; if(RP&&RP.log){ RP.log.missed=!!kq; RP.log.age=+((+VIEW.T||0)-J.src.T).toFixed(1); RP.log.live={big:BIG.kind,top:ACT.top?+ACT.top.score.toFixed(2):0,g:FRONT.map(f=>f?+f.gT.toFixed(2):null),place:J.src.info&&(J.src.info.place||0)}; } if(J.k==="jump") RPX.nj++; RPX.pend.length=0; } if(!ok&&kq) recClear(); return true; }
  const busy9=(age,e)=>{ const D=DR(); if(!D) return ""; actScan(); const w=D.busy(ACT,bigNow(),age,e); if(w) RPX.why="waits: "+w; return w; };
  function jobFor(e,A){ const J=newJob(A,e,false); J.src=e; J.k00=0.2; JOB=J; }
  /* number 38: a moment of the last lap (or one that found no quiet spell) that the picture missed: once, after the winner's show, when nobody who matters is about to come to the line */
  function afterFlag(T){ const D=DR(); if(VIEW.fight&&VIEW.fight.on) return;   /* (a fight after the flag waits for this replay; none starts while it is on) */
    if(!D||RPX.set==="off"||mode!=="auto"||VIEW.show||RPX.pf||T-RPX.finT<3||T-RPX.finT>60||T-RPX.lastT<4||!REC){ RPX.dbg.pf=[VIEW.show?1:0,RPX.pf|0,+(T-RPX.finT).toFixed(1),+(T-RPX.lastT).toFixed(1)].join(); return; } if(JOB){ if(JOB.src!==KEPT.e){ JOB=null; return; } jobTurn(!D.soon(9),false); if(RP) RPX.pf=1; return; } pickKept(T); const e=KEPT.e; RPX.dbg.pf="k"+(e?e.k+KEPT.done+D.soon(12):"-"); if(!e||!KEPT.done||e.sc<4||D.soon(12)||KEPT.Q.length<8) return; const A=onRing(KEPT.Q,()=>windowOf(e,T)); if(A) jobFor(e,A); else keepDrop(); }
  function replayAuto(){
    if(RP||VIEW.mode!=="race") return;
    const T=+VIEW.T||0; BUD=clamp((T-autoT)*90,1.5,14); autoT=T;
    if(VIEW.finished){   /* after the winner's flag: one look at the finish when it was a close one, then nothing */
      RPX.pend.length=0; if(JOB&&JOB.k!=="finish"&&!RPX.finDone) JOB=null;
      if(RPX.finT<0){ RPX.finT=T; RPX.finWin=VIEW.leaderIdx(); RPX.finInfo={}; }
      if(RPX.finDone){ afterFlag(T); return; } const w=T-RPX.finT, sh=!!VIEW.show;   /* (number 12: while the finish show has the picture a close finish is planned and its frames are kept (RPX.keep: the ring rests); its replay comes after the winner's trick) */
      if(RPX.set==="off"||mode!=="auto"||(w>=5.2&&!RPX.keep)||RPX.finWin<0||T-RPX.lastT<=8){ RPX.finDone=true; RPX.keep=false; JOB=null; return; }
      if(JOB){ if(sh&&JOB.done&&JOB.ok){ RPX.keep=true; return; } jobTurn(w>=1.5&&!sh,true); if(RP||!JOB){ RPX.finDone=true; RPX.keep=false; } return; }
      if(w<0.8||!ringOK()) return;
      const e={k:"finish",i:RPX.finWin,T:RPX.finT,info:RPX.finInfo||{}}, A=windowOf(e,T); if(A===false){ RPX.finDone=true; RPX.why="finish: not close"; } else if(A) jobFor(e,A);
      return;
    }
    if(RPX.set==="off"||mode!=="auto"||!REC||!REC.Q.length){ RPX.pend.length=0; JOB=null; return; }
    if(JOB&&KEPT.e&&JOB.src===KEPT.e&&RPX.pend.some(x=>!x.no&&x.sc>KEPT.e.sc)) JOB=null;   /* (a bigger moment, shown live just now, goes first) */
    if(JOB){ if(lastLapNear()){ if(JOB.src===KEPT.e&&DR()&&KEPT.e){ JOB=null; return; } JOB=null; return; } jobTurn(T>=JOB.src.T+JOB.src.wait,false); return; }
    pickKept(T); if(KEPT.e){ const e=KEPT.e, D9=DR(), L9=LM(); if(T-e.T>lifeOf(e)||T<e.T||!D9&&lastLapNear()||KEPT.done&&D9&&D9.stale(e)) keepDrop(); else if(KEPT.done&&T-RPX.lastT>=(D9?L9.gap:30)&&(D9?(RPX.nk|0)<L9.max:RPX.n<rpLimits().max)&&quiet(e.T)&&!busy9(T-e.T,e)&&gateOK()&&!RPX.pend.some(x=>x.sc>e.sc)){ const A=onRing(KEPT.Q,()=>KEPT.Q.length>8?windowOf(e,T):false); if(A){ jobFor(e,A); return; } keepDrop(); } }
    if(!RPX.pend.length) return;
    for(let q=RPX.pend.length-1;q>=0;q--){ const e=RPX.pend[q]; if(e.no||T<e.T||T-e.ev>(e.k==="crash"?4.6:e.k==="jump"?4.1:5.6)){ if(!e.no) RPX.why=e.k+": too late"; RPX.pend.splice(q,1); } }   /* (a pass: the ring only has to hold the picture's own moment, windowOf) */
    const L=rpLimits();
    if(T<20||RPX.n>=L.max||T-RPX.lastT<L.gap||lastLapNear()||!gateOK()||!ringOK()) return;   /* (the moments keep waiting: one that expires meanwhile is simply not replayed) */
    let best=null, bA=null; for(let q=0;q<RPX.pend.length;q++){ const e=RPX.pend[q]; if(e.k==="jump"&&(RPX.nj>=2||RPX.n>=L.max-2)) continue;   /* (Often: a big jump takes at most 2 of the slots and never the last 2: a crash or a lead change late in the race still gets its replay) */
      if(best&&e.sc<=best.sc) continue; const A=windowOf(e,T); if(A===false){ e.no=true; RPX.why=e.k+": not a real one"; continue; } if(!A){ if(e.sc>=4){ best=e; bA=null; } continue; } best=e; bA=A; }   /* (a bigger one that is not over yet: wait for it) */
    if(best&&bA) jobFor(best,bA);
  }
  /* the Replay button: the last big moment while the ring still holds its lead-in, else the last seconds of the person's rider (or the leader), with whoever is near him. Planned at once (a few ms); a place that hides
     something is better than nothing here (must) */
  function replayNow(o){
    if(RP||!REC||REC.R!==VIEW.R||!ringOK()) return false; const Q=REC.Q, T=+VIEW.T||0, tl=Q[Q.length-1].T;
    let e=o&&o.subj!=null?{k:o.k||"manual",i:o.subj,T:o.ev!=null?o.ev:T,ev:o.ev!=null?o.ev:T,info:{}}:RPX.recent, A=null;
    if(e&&VIEW.rs[e.i]&&Q[0].T<=e.ev-1.0&&T-e.ev>=1.0&&T-e.ev<=5.0){ if(e.k!=="manual") A=windowOf(e,Math.max(T,tl)+(e.k==="crash"?1:0));
      if(A&&A.t0<Q[0].T) A.t0=Q[0].T; if(A&&A.t1>tl) A.t1=tl;
      if(!A){ let b=byIdx(e.info&&e.info.by); if(b<0) b=mateOf(e.i,e.ev,9); A={sh:e.k==="crash"?"crash":"pass",a:e.i,b:b,b0:-1e9,b1:1e9,bike:e.k==="crash",ev:Math.min(e.ev,tl-0.3),t0:Math.max(Q[0].T,e.ev-2.2),t1:Math.min(tl,e.ev+1.5),d0:e.ev-0.6,d1:Math.min(tl,e.ev+0.7),pts:[]}; } }
    else { const me=meList(), i=o&&o.subj!=null?o.subj:me.length?me[0]:VIEW.leaderIdx(); if(i<0) return false;
      e={k:"manual",info:{}}; A={sh:"pass",a:i,b:mateOf(i,tl-1.3,9),b0:-1e9,b1:1e9,bike:false,ev:tl-1.3,t0:Math.max(Q[0].T,tl-4.4),t1:tl,d0:tl-2.0,d1:tl-0.5,pts:[]}; }
    if(A.t1-A.t0<1.0) return false;
    JOB=null; const J=newJob(A,e,true); planStep(J,1e9); if(!J.ok&&A.b>=0){ A.b=-1; planStep(newJob(A,e,true),1e9); }
    return replayStart({A:A,k:e.k,info:e.info});
  }
  function replayCancel(why,loud){ JOB=null; if(RP){ RPX.cut=why||"cancel"; replayEnd(!loud); } }   /* (loud: a skip cuts back with the whoosh and a fresh live shot; the view stopping, a new race or a camera change end it quietly) */

  /* ---------------- the camera: the chosen rig, the lens, the safety, then the THREE camera ---------------- */
  /* THE HAND (r3d-calm.js): the look the rig asked for, turned by a hand that cannot jerk, with room ahead of the rider (not the chase: its rig places him; not the gate, the onboard, the shows, the finish line, a replay) */
  const HK={chase:{om:9,amax:9,jmax:80,wmax:1.55},wide:{om:3.5,amax:1.6,jmax:14,wmax:0.9},crash:{om:6,amax:5,jmax:45,wmax:1.35},fixed:{om:5.5,amax:3.6,jmax:30,wmax:1.35,fit:1},tear:{om:7,amax:6,jmax:50,wmax:1.55}};   /* (wmax: 89, 52, 77 degrees a second at the most) */
  function calmLook(dt,snap,sh,r,have){
    const tear=sh==="show"&&shot.style==="tear"&&shot.rig===rigTear;   /* (the tear-off close-up rides with him: the hand keeps the bike's shake out of it too) */
    if(RP||!calmAuto()||motion()==="off"||sh==="gate"||sh==="onboard"||sh==="show"&&!tear||sh==="line"||shot.rig&&!tear||!have||window.__noHand){ HAND.reset(); return; }
    const vf=FS.x*PI/360, hf=Math.atan(Math.tan(vf)*(VIEW.W/Math.max(1,VIEW.H))); let lead=0;
    if(sh!=="chase"&&!tear&&r&&!r.crash&&(r.v||0)>3){ const dx=T.x-E.x, dz=T.z-E.z, L=Math.hypot(dx,dz)||1, sp=Math.cos(r.th||0)*(-dz/L)+Math.sin(r.th||0)*(dx/L); lead=clamp(sp*1.4,-1,1)*(shot.victim!=null?0.18:0.3); }
    const o=tear?HK.tear:sh==="chase"||sh==="act"&&shot.style==="behind"?HK.chase:sh==="bcast"||sh==="wide"||sh==="heli"?HK.wide:sh==="crash"?HK.crash:HK.fixed; o.lead=lead; o.hf=hf; o.vf=vf; o.P=r&&r.pos||null;
    HAND.step(E,T,dt,snap,o); }
  function camera(dt){
    if(!shot) return;
    const sh=shot.type, off=motion()==="off"; if(SG.i>=0&&SG.G&&!off) sightFill(VIEW.mode==="race"?14:60); else if(VIEW.mode!=="race"&&VIEW.C&&VIEW.world&&VIEW.world.fin&&!VIEW.world.fin.__line) lineCam();
    if(!RP&&VIEW.mode==="race"&&!off&&VIEW.R&&RPX.set!=="off"&&!VIEW.clip){ if(!RPX.keep){ record(); if(mode==="auto"&&!VIEW.finished) missStep(); keepStep(); } }   /* (brief 72: nothing with Instant replays Off) */
    else if(REC&&!RP&&RPX.set==="off") recDispose();
    let snap=camS.snap||dt<=0;
    const j=shot.subj>=0?shot.subj:VIEW.leaderIdx();
    const r=j>=0?VIEW.rs[j]:null, have=!!(r&&r.pos);
    if(PG.held()&&!(sh==="gate"&&VIEW.gate&&!RP&&!off&&!shot.rig)) PG.reset();   /* (the gate shot is over: the flames, the dark house, the name in the corner and the lot end with it) */
    let set=true; RG.sx=0; RG.sy=0;   /* (the start shot's lens shift: set by rigStart each frame, nothing else shifts the lens) */
    if(RP){ replayFrame(dt); if(!RP){ camera(dt); return; } snap=camS.snap||dt<=0; }   /* (brief 114: the frame in which a replay ends is the live picture already, not the live riders from the replay's lens) */
    else if(off&&VIEW.mode==="race"){
      /* reduced motion: a still wide frame, re-placed every few seconds (inside the wall in a stadium, never in the stands) */
      if(have&&(snap||!camS.offT||now()-camS.offT>6000)){ camS.offT=now(); cTarget.copy(r.pos); const p=inFloor({x:r.pos.x+24,z:r.pos.z+20}); E.set(p.x,r.pos.y+24,p.z); safeCam(E,6); camS.offE=E.clone(); }
      if(camS.offE) E.copy(camS.offE); T.copy(cTarget); RG.fov=50; RG.roll=0; RG.near=0.5; RG.clr=6; RG.follow=false;
    } else if(shot.rig&&(have||shot.free)){ shot.rig(dt,snap,E,T,RG,shot); cFocus.copy(T); }   /* (a shot that brings its own rig: r3d-finish.js) */
    else if(sh==="gate"&&VIEW.gate){ if(PG.rig(dt)) cFocus.copy(T); else rigStart(dt,snap||PG.back()); }
    else if(!have){ set=false; /* nothing to follow */ }
    else if(sh==="chase"){ if(shot.wide) rigChase(r,j,dt,snap,{back:CHASE.back,up:CHASE.up,side:shot.why==="launch"?-1.5:CHASE.side,fov:CHASE.fov}); else rigHero(r,j,dt,snap); }   /* the hero chase (milestone 2) unless the shot asks for the wide one */
    else if(sh==="act") rigAct(r,j,dt,snap);
    else if(sh==="onboard") rigOnboard(r,j,dt,snap);
    else if(sh==="bcast") rigBroadcast(r,j,dt,snap);
    else if(sh==="wide") rigWide(r,j,dt,snap);
    else if(sh==="heli") rigHeli(r,j,dt,snap);
    else rigSpot(sh,r,j,dt,snap);
    if(!set){ KEEP.w=0; return; }
    /* the chase's own rider (milestone 2): a sphere round his hip that the riders' and bikes' near-lens fade could spare (a REQUEST to r3d-riders.js / r3d-bike.js: their dither eats
       whatever is within 1.7 m of the lens, the subject's own rear wheel too, which is why the hero chase sits 2.6 m behind him and not the cover's 2 m); w = 0: no subject to spare */
    if(!RP&&sh==="chase"&&!r.crash) KEEP.set(r.pos.x,r.pos.y,r.pos.z,1.6); else KEEP.w=0;
    snap=snap||camS.snap;   /* a rig may cut inside its own shot (the broadcast changing sides): the lens snaps with it */
    /* the lens: smoothed across frames (a cut snaps it); a phone held upright gets a wider vertical field so the sides crop and the riders stay big */
    const asp=VIEW.W/Math.max(1,VIEW.H), fov=lensFov(RG.fov,asp,RP?"replay":sh);
    if(snap){ FS.snap(fov); ROLL.snap(RG.roll); camS.snap=false; } else { FS.step(fov,sh==="chase"&&!RP?0.12:sh==="gate"?0.16:(sh==="act"||sh==="show")&&!RP?0.04:0.3,dt); ROLL.step(RG.roll,0.05,dt); }   /* (the hero chase aims with the lens it asked for: a quick follower keeps its composition) */
    /* E1 (v131, the CEO: "zooming in, zooming out, zooming in, zooming out"): inside one shot the lens drifts one way only (or stands) at 6 degrees a second at most; a cut, a snap and the replay's own plan are free */
    if(!RP&&sh!=="gate"&&(sh!=="show"||shot.style==="tear")&&!window.__noZG){ const Tn=+VIEW.T||0; if(snap||ZG.T==null){ ZG.d=0; ZG.last=FS.x; } else { const ds=Tn-ZG.T, step=Math.max(Math.max(0,dt),ds>0&&ds<0.5?ds:0), was=FS.x; FS.x=zoomStep(ZG,was,step,shot&&(shot.out||0)>0.1); if(FS.x!==was) FS.v=0; } ZG.T=Tn; }   /* (the calm cameraman, r3d-calm.js: 6 % of the focal length a second at most, one way a shot) */
    camS.fov=FS.x;
    /* never inside the dirt, a berm or a wall: the fixed spots are kept above the grid's dirt, the followers above the exact ground under them */
    if(!RG.follow){ safeCam(E,RG.clr); if(VIEW.C.kind==="stadium"&&sh!=="wide"&&sh!=="heli"&&sh!=="gate"&&!(sh==="bcast"&&!RP)) inFloor(E); }   /* (the broadcast stands in the stands, like the stadium-wide) */
    /* never inside the stands (the stadium's real seats, not the base profile): at least 2.5 m above whatever the bowl has under the eye; on the floor (d < 0) nothing changes */
    { const BY=VIEW.world&&VIEW.world.ctx&&VIEW.world.ctx.bowlY; if(BY&&!RG.outside){ const b=BY(E.x,E.z); if(b&&b.d>-0.5&&E.y<b.y+2.5) E.y=b.y+2.5; } }
    calmLook(dt,snap,sh,r,have);
    if(have&&!RP&&sh==="bcast"&&shot.k&&shot.k.crane) T.y=craneKeep(shot.k,E,T,r.pos,r.gy!=null?r.gy:r.pos.y-1,camS.fov,dt,snap);   /* (2026-12-28: the crane's own rider never sinks to the picture's foot: r3d-camfix.js) */
    if(calmAuto()&&!RP&&(sh==="bcast"||sh==="wide"||sh==="heli")) shot.tiny=nobody()?(shot.tiny||0)+Math.max(0,dt):0;
    if(calmAuto()&&!RP){ const li=VIEW.leaderIdx(); if(li>=0&&seeIdx(li,false)===1) calmLeadT=+VIEW.T||0; }   /* (when the leader was last in the picture) */
    cTarget.copy(T);
    cam.position.copy(E); cam.lookAt(T);
    if(RG.roll) cam.rotateZ(-ROLL.x);
    if(Math.abs(cam.near-RG.near)>1e-4){ cam.near=RG.near; cam.updateProjectionMatrix(); }
    if(Math.abs(cam.fov-camS.fov)>0.01){ cam.fov=camS.fov; cam.updateProjectionMatrix(); }
    if(sh!=="gate"){ const q2=RP?null:shot.victim!=null?VIEW.rs[shot.victim]:null; GUARD.frame(cam,camS.fov,RP?cFocus:(have?r.pos:null),q2&&q2.pos?q2.pos:null,VIEW.safe,dt,snap,RG); }   /* (the audit: the rider is kept out from under the timing list and the bars, by the lens shift) */
    if(RG.sx||RG.sy||camShifted){ cam.updateProjectionMatrix(); const pe=cam.projectionMatrix.elements; pe[8]=-RG.sx; pe[9]=-RG.sy; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); camShifted=!!(RG.sx||RG.sy); }   /* (round 2: the lens shift: the picture's centre moves to (sx, sy) in NDC, the camera is not turned) */
    camS.roll=ROLL.x;
    if(RP) liteApply(RP);   /* brief 72: the replay's frame onto the live meshes, from the lens just placed */
    else if(VIEW.mode==="race"&&VIEW.dir&&RPX.set!=="off"&&!VIEW.clip) VIEW.dir.saw(cam,null);
    /* is the person's rider in the frame? (the director brings him back after 5 s out of it: milestone 2) */
    /* is the shot's subject in the frame? (shot.out: seconds he has been out of it: the director ends a shot whose subject is gone, and the tests read it) */
    if(!RP&&VIEW.mode==="race"&&shot.subj>=0&&!shot.free&&sh!=="gate"&&sh!=="wide"&&(sh!=="bcast"||shot.cam)&&(sh!=="line"||rolledOn())&&sh!=="onboard"){ const q=VIEW.rs[shot.subj]; if(q&&q.pos){ cam.updateMatrixWorld(); tv3.copy(q.pos).project(cam); shot.out=(tv3.z<1&&Math.abs(tv3.x)<0.98&&Math.abs(tv3.y)<0.98)?0:(shot.out||0)+Math.max(0,dt);
      if(calmAuto()&&sh==="act"&&shot.style!=="behind"){ const dy=cam.position.y-q.pos.y, dh=Math.hypot(cam.position.x-q.pos.x,cam.position.z-q.pos.z); shot.steep=dy>Math.max(2.5,dh)?(shot.steep||0)+Math.max(0,dt):0; if(shot.steep>0) shot.out=Math.max(shot.out,shot.steep); }   /* (the calm cameraman: a planted lens that has to look down on him from above, as he rides under it, has had its picture: it ends as if he had left it) */
      shot.empty=shot.out>(calmAuto()?0.1:0.3)&&nobody()?(shot.empty||0)+Math.max(0,dt):0;
      shot.wT=(shot.wT||0)+Math.max(0,dt); if(shot.wT>=0.1||shot.seen===undefined){ const d9=shot.wT, sv=seenNow(cam.position.x,cam.position.y,cam.position.z,shot.subj), sz=1.85/(2*Math.max(1,cam.position.distanceTo(q.pos))*Math.tan(camS.fov*PI/360)); shot.seen=sv; shot.sz=sz; shot.hid=sv<0.4?(shot.hid||0)+d9:Math.max(0,(shot.hid||0)-1.5*d9); shot.small=sz<(calmAuto()&&shot.type==="act"?0.08:0.115)*szK()?(shot.small||0)+d9:0; shot.wT=0; } } }   /* (brief 84: how much of him shows, how big he is: the director leaves a shot that has lost him) */
    { const me=VIEW.mode==="race"&&!RP?meList():null; if(me&&me.length){ const q=VIEW.rs[me[0]]; if(q&&q.pos){ cam.updateMatrixWorld(); tv3.copy(q.pos).project(cam); youOut=(shot.type==="onboard"&&shot.subj===me[0])||(tv3.z<1&&Math.abs(tv3.x)<1&&Math.abs(tv3.y)<1)?0:youOut+Math.max(0,dt); } } }   /* (his own onboard: his eyes are the picture) */
  }

  /* ---------------- E1 (v131): WHO IS IN THE PICTURE (the announcers talk about what the camera shows) ----------------
     see(i, hide): rider index i is in the live picture: in the frame (inside 96 % of both half-sides), at least a tenth of the picture high and, with hide, not behind anything solid or another rider (seenNow >= 0.5).
     0 = no; -1 = unknown (an instant replay is on: the frame holds other moments). seeSeat(seat, hide) the same by the game's seat. Cheap (no allocation): the announcers ask it for a handful of riders. */
  function seeIdx(i,hide){
    const r=VIEW.rs[i]; if(!r||!r.pos) return 0; if(RP) return -1; if(r.gone&&!r.crash) return 0;
    cam.updateMatrixWorld(); const m=cam.matrixWorldInverse.elements, p=r.pos, tn=Math.tan(cam.fov*PI/360), as=cam.aspect||1.78, z=-(m[2]*p.x+m[6]*p.y+m[10]*p.z+m[14]); if(z<0.8) return 0;
    const x=(m[0]*p.x+m[4]*p.y+m[8]*p.z+m[12])/(z*tn*as), y=(m[1]*p.x+m[5]*p.y+m[9]*p.z+m[13])/(z*tn); if(Math.abs(x)>0.96||Math.abs(y)>0.96||1.85/(2*z*tn)<0.10) return 0;
    return hide&&!(seenNow(cam.position.x,cam.position.y,cam.position.z,i)>=0.5)?0:1; }
  /* E2: nobody is in the live picture (no rider on the track inside the frame at 3 % of its height): cheap, no allocation; asked only while the subject is out of the frame */
  const EMPTY_T=()=>calmAuto()?0.2:0.5;   /* (the calm cameraman: an empty track is cut at once, and a rider under a twentieth of the picture is nobody) */
  function nobody(){ const m=cam.matrixWorldInverse.elements, tn=Math.tan(cam.fov*PI/360), as=cam.aspect||1.78, rs=VIEW.rs, hm=calmAuto()?0.05:0.03; for(let i=0;i<rs.length;i++){ const r=rs[i]; if(!r||!r.pos||(r.gone&&!r.crash)) continue; const p=r.pos, z=-(m[2]*p.x+m[6]*p.y+m[10]*p.z+m[14]); if(z<0.8||1.85/(2*z*tn)<hm) continue; const x=(m[0]*p.x+m[4]*p.y+m[8]*p.z+m[12])/(z*tn*as), y=(m[1]*p.x+m[5]*p.y+m[9]*p.z+m[13])/(z*tn); if(Math.abs(x)<0.96&&Math.abs(y)<0.96) return false; } return true; }
  const seeSeat=(seat,hide)=>{ const i=VIEW.rs.findIndex(x=>x.seat===seat); if(i<0) return 0; const v=seeIdx(i,hide); return v===1&&calmAuto()&&shot&&!RP&&!calmOwn(i)?0:v; };
  /* (the calm cameraman: the booth talks about a rider the picture is about: the shot's own riders, a wide picture, or one riding with them; not a man crossing the background of another's shot) */
  function calmOwn(i){ if(isWide(shot)) return true; const a=shot.subj, b=shot.victim!=null&&shot.victim>=0?shot.victim:-1, r=VIEW.rs[i]; if(i===a&&a>=0||i===b&&b>=0) return true; if(shot.type==="chase"&&r){ const q=VIEW.rs[a]; if(q&&(+r.D||0)<(+q.D||0)-1.5) return false; }   /* (behind the chased man he is behind the camera bike in a moment) */
    return !!r&&(nearD(a,r)||nearD(b,r)); }
  const nearD=(j,r)=>{ if(j==null||j<0) return false; const q=VIEW.rs[j]; return !!q&&Math.abs((+q.D||0)-(+r.D||0))<12; };   /* (rider j rides within 12 m of r; no new object per question) */
  /* E1: can the picture go to this rider at once (he is on the track, not gone)? -1 = an instant replay is on */
  const canSeat=seat=>{ if(RP) return -1; const i=VIEW.rs.findIndex(x=>x.seat===seat); if(i<0) return 0; const r=VIEW.rs[i]; if(!(r&&r.pos&&(!r.gone||r.crash))) return 0; return !calmAuto()||seeIdx(i,false)===1||calmTake(i)?1:0; };   /* (the calm cameraman: only when the director would go to him now) */
  function seeAll(out,hide){ const n=VIEW.rs.length; for(let i=0;i<n;i++) out[i]=seeIdx(i,hide); return n; }
  /* ================ E5: THE TEAR-OFF SHOT (the CEO, 2026-12-27: "I still haven't seen a rider ... rip their tear strip off"; 2026-12-23: "Have the riders rip off their tear strips on their goggles when it collects too much dirt") ================
     VIEW ONLY: nothing here reaches the model (the order, the times, the falls and the saved races are not touched). A man with a dirty lens tears the film off on a calm stretch (r3d-rider-pose.js tearStep, brief 82) but nobody had ever been
     on him close enough. When nothing is going on (the director's own calm test, r3d-director.js busy()), no replay, no story, not the first 12 s and not the last lap, and not within 60 s of the last one, the director cuts to a tight shot from the
     front quarter of a man who can do it now (calm for 0.35 s, the road plain for 30 m, nobody in front, someone ahead of him whose roost would have dirtied his lens: it is brought to half a lens, which is what that roost would have done): the
     lens is seen dirty for 0.7 s, then he is asked (st.toCmd) and the hand goes up to the goggles' outer edge, rips the film off sideways, the film flutters back in the wake, the lens flashes clean, the hand goes back to the bar. 3.4 s at the most.
     tearScan() counts every tear-off that happens in the live picture (the helmet's share of the picture's height, the seconds he was in the frame, big enough and not hidden): CAMS.tearLog() is what the tests and the shows read. */
  const TEAR_KEEP=/^(crash|start|holeshot|yellow|checkered|podium|pass|lead-change|battle|war|fall|restart)$/;   /* (the booth's filler lines about the man in front: the picture may leave them for 3 s; a pass, a fight, a fall, a lead change, the person or a war it may not) */
  const TEARX={fm:[],last:-1e9,n:0,chk:0,seq:[],log:[],best:null,why:"",h:{},ends:[],tr:[],sh:null};
  const tearWrapD=d=>{ const L=VIEW.C&&VIEW.C.L>0?VIEW.C.L:0; return L&&(d>L*0.5||d<-L*0.5)?d-L*Math.round(d/L):d; };
  function tearEye(r,yaw,d,s,o){ const c=Math.cos(yaw), sn=Math.sin(yaw), g=(r.gy!=null?r.gy:r.pos.y-1); o.set(r.pos.x+c*d+sn*s,g+1.28,r.pos.z+sn*d-c*s); return o; }   /* (forward = (cos, sin), his left = (sin, -cos)) */
  /* E5 round 2: the best tear-off of the race is one entry for the race show (TEARX.best, CAMS.tearInfo().best) and is shown ONCE as a slow-motion replay (the replay machine's own speed) in a quiet moment: right after the tear shot, never over a pass, a fall, the last lap or the finish */
  function tearOffer(T0){ const ev=TEARX.ev; TEARX.ev=null; if(!ev||TEARX.rep||RP||VIEW.finished||lastLapNear()||HELD.length) return; const D=DR(); if(!D) return; actScan(); if(D.busy(ACT,bigNow(),30,null)) return;
    if(shot&&(shot.type==="crash"||shot.type==="line"||shot.why==="start")) return; if(T0-ev.T>4.6) return;
    try{ if(replayNow({subj:ev.i,ev:ev.T,k:"manual"})){ TEARX.rep=true; TEARX.repT=T0; } }catch(e){} }
  function tearPick(){
    const R=VIEW.R, rs=VIEW.rs, n=rs.length; let best=-1, bs=-1e9;
    for(let i=0;i<n;i++){ const r=rs[i], st=VIEW.st[i], to=R&&R.rig&&R.rig[i]&&R.rig[i].to; if(!r||!r.pos||!st||!to||r.gone||r.crash||r.onStart||r.rem||r.boot||!st.toGo||!st.toHold||to.on||to.cool>0||to.stack<=0||(r.v||0)<9||(st.lens||0)<0) continue;
      let ahead=false, near=false; for(let q=0;q<n;q++){ const o=rs[q]; if(o===r||o.gone||!o.pos) continue; const dd=tearWrapD((o.D||0)-(r.D||0)); if(dd>3&&dd<45&&Math.abs((o.lat||0)-(r.lat||0))<4) ahead=true; }
      if(!ahead&&(st.lens||0)<0.4) continue;
      tearEye(r,r.th||0,3.6,1.3,tv4); for(let q=0;q<n;q++){ const o=rs[q]; if(o===r||o.gone||!o.pos) continue; if(Math.hypot(o.pos.x-tv4.x,o.pos.z-tv4.z)<3.0&&Math.abs(o.pos.y-tv4.y)<3){ near=true; break; } } if(near) continue;
      const sc=(st.lens||0)+(ahead?0.3:0)+(isMe(i)?0.2:0)+(st.toSee>0?0.15:0)-0.004*Math.abs((r.D||0)-(rs[VIEW.leaderIdx()]&&rs[VIEW.leaderIdx()].D||0)); if(sc>bs){ bs=sc; best=i; } }
    return best; }
  function tearStart(i,why){ const r=VIEW.rs[i], st=VIEW.st[i], to=VIEW.R.rig[i].to; const T0=+VIEW.T||0;
    if((st.lens||0)<0.5){ st.lens=0.5; if(VIEW.R.lens) VIEW.R.lens[i]=0.5; }
    TEARX.last=T0; TEARX.n++; st.toCmd=false; setShot({type:"show",style:"tear",subj:i,victim:null,pri:7.5,min:3.9,max:4.3,rig:rigTear,why:"tear",reason:why||"goggles",c0:to.cnt}); }
  /* once a frame, from director(), after the replay and the show have had their say: the count of tear-offs in the picture, the abort of a shot that cannot go on, the decision to cut to one */
  function tearDirect(dt){
    const T0=+VIEW.T||0;
    if(TEARX.R!==VIEW.R){ TEARX.R=VIEW.R; TEARX.last=-1e9; TEARX.n=0; TEARX.seq.length=0; TEARX.log.length=0; TEARX.best=null; TEARX.fm.length=0; TEARX.rep=false; TEARX.ev=null; TEARX.h={}; TEARX.ends.length=0; TEARX.tr.length=0; TEARX.sh=null; }   /* (a new race: the count and the minute start again) */
    tearScan(dt);
    if(TEARX.sh&&TEARX.sh!==shot&&TEARX.sh.why==="tear"){ TEARX.ends.push({t:+TEARX.sh.t.toFixed(2),hid:+(TEARX.sh.hid||0).toFixed(2),small:+(TEARX.sh.small||0).toFixed(2),out:+(TEARX.sh.out||0).toFixed(2),cmd:TEARX.sh.cmdT||0,next:shot?shot.type+":"+(shot.why||""):"",reason:shot&&shot.reason||""}); if(TEARX.ends.length>12) TEARX.ends.shift(); }   /* (the lead: no replay offer; tearOffer below stays unused) */ TEARX.sh=shot;
    if(shot.why==="tear"){ const i=shot.subj, r=VIEW.rs[i], st=VIEW.st[i], to=VIEW.R&&VIEW.R.rig[i]&&VIEW.R.rig[i].to, t=shot.t;
      if(!TEARX.ev&&VIEW.R&&VIEW.R.fl&&VIEW.R.fl[i*16]===1) TEARX.ev={i:i,T:T0};
      if(TEARX.tr.length<80) TEARX.tr.push([+t.toFixed(2),st.toHold?1:0,to.on?1:0,+(to.A||0).toFixed(2),+(st.lens||0).toFixed(2),to.cnt,r.air?1:0,+(r.v||0).toFixed(1),+(shot.hid||0).toFixed(2),shot.out?+shot.out.toFixed(2):0,st.toWhy|0,st.toGo?1:0,st.toOK?1:0,+(r.toQ||0).toFixed(2),to.cool>0?1:0,to.stack|0,+(to.u||0).toFixed(2),to.stg|0]);
      if(!r||!st||!to||r.crash||r.gone){ if(st) st.toCmd=false; TEARX.last=T0-40; pickShot(true); return true; }
      if(!shot.cmdT&&!to.on&&to.cnt===shot.c0){ if(!st.toHold&&t<1.0&&!shot.ab){ shot.ab=1; TEARX.last=T0-40; TEARX.h.abortHold=(TEARX.h.abortHold|0)+1; shot.max=MIN_SHOT; return true; } if(t>=0.45&&!shot.ab){ st.toCmd=true; shot.cmdT=t; } }   /* (E2: a tear-off that cannot be is a 3.5 s look at him) */
      else if(shot.cmdT&&!to.on&&to.cnt===shot.c0&&t>Math.max(shot.cmdT+2.6,MIN_SHOT)){ st.toCmd=false; TEARX.why="no go"; TEARX.last=T0-40; TEARX.h.noGo=(TEARX.h.noGo|0)+1; pickShot(true); return true; }
      if(to.on&&!shot.ext){ shot.ext=1; shot.min=Math.max(shot.min,t+2.3); shot.max=Math.max(shot.max,t+2.6); }   /* (a tear-off that starts late (the road was not plain) takes the shot's time with it: the film still has its 1.8 s) */
      if(t>=shot.max){ pickShot(true); return true; }
      return true; }   /* (the director's own leaving rules (a line that is ending, a man who is a little small) do not cut the tear-off shot short: it plays its 3 s) */
    VIEW.tearWant=false;
    { const why=VIEW.mode!=="race"||mode!=="auto"?"mode":RP?"replay":VIEW.finished||VIEW.show?"finished":T0<12?"early":T0-TEARX.last<60?"60 s":lastLapNear()?"last lap":!shot||shot.own||shot.pri>=9.3?"shot protected":shot.t<1.0||young()?"shot young":calmAuto()&&shot.t<shot.min?"shot stays":story&&story.src==="booth"&&story.names&&T0<story.until-0.5?"line on":shot.story&&TEAR_KEEP.test(shot.story.kind)&&!(TEARX.n===0&&T0>30&&/^(battle|war)$/.test(shot.story.kind))?"line on":(story&&!story.applied)?"line waits":HELD.length?"fall held":
        (shot.type==="crash"||shot.type==="line"||shot.type==="gate"||shot.type==="turn1"||shot.type==="show"||shot.why==="start"||shot.why==="yellow"||shot.why==="launch"||shot.why==="holeshot")?"shot type":"";
      if(why){ TEARX.why=why; TEARX.h[why]=(TEARX.h[why]|0)+1; return false; } }
    VIEW.tearWant=true;   /* (race3d.js works out who could go for every man while the director looks) */
    if(T0-TEARX.chk<0.25) return false; TEARX.chk=T0; const D=DR(); if(!D) return false; actScan(); const w=D.busy(ACT,bigNow(),30,null); if(w&&!(TEARX.n===0&&T0>35&&!/crash|fall|start|flag|pass|lead/i.test(w))){ TEARX.why="busy: "+w; TEARX.h.busy=(TEARX.h.busy|0)+1; return false; }
    const i=tearPick(); if(i<0){ TEARX.why="nobody"; TEARX.h.nobody=(TEARX.h.nobody|0)+1; return false; }
    if(!calmOK({type:"show",style:"tear",subj:i,victim:null,pri:7.5,why:"tear"})||calmAuto()&&shotRiders(shot).indexOf(i)<0&&!(rankOf(i)<=4)){ TEARX.why="calm"; return false; }   /* (and the man is the picture's own rider or one of the first five: no close-up of a stranger in the middle of a story) */   /* (the calm cameraman: never A, B, A; not in the air, not in a pass) */
    tearStart(i,"goggles"); return true; }
  /* the shot: from the front quarter, 3.6 m ahead and 1.3 m to his left (the hand that tears is the left one), the lens at the height of his chest, aimed at his head; it closes to 2.9 m / 1.1 m as the lens is seen and the hand goes up, and
     opens a little as the film leaves so that the film and the flash are in the picture; his own heading, smoothed (a rider's yaw is not steady) */
  function rigTear(dt,snap,E,T,RG,sh){
    const r=VIEW.rs[sh.subj]; if(!r||!r.pos) return; const K=sh.k, t=sh.t||0, asp=VIEW.W/Math.max(1,VIEW.H), th=r.th||0;
    if(!K.hyT){ K.hyT=new Sd(th); K.tx2=new Sd(r.pos.x); K.tz2=new Sd(r.pos.z); } const yaw=K.hyT.stepA(th,0.2,dt);
    const u=sstep(0,1.3,t), d=3.6-0.7*u+0.25*sstep(1.5,2.6,t), s=1.3-0.2*u;
    tearEye(r,yaw,d,s,E); const g=(r.gy!=null?r.gy:r.pos.y-1);
    if(calmAuto()&&r.s!=null&&!r.onStart){ const gA=MX.Course.ground(VIEW.C,r.s+d,(r.lat||0)-s); if(isFinite(gA)&&gA>g) E.y+=gA-g; }   /* (the calm cameraman: up a hill the lens ahead of him stands on the ground there, not under it: it was lifted out of the dirt cell by cell) */
    T.set(r.pos.x+Math.cos(yaw)*0.05,g+1.46+0.02*Math.sin(t*2),r.pos.z+Math.sin(yaw)*0.05);
    /* the lead (2026-12-27): THE LENS STAYS WITH THE MAN. (It went with the film: two seconds of a strip over empty dirt and no rider.) The film whips back past his shoulder by itself; the aim leans a quarter of the way toward it for half a second, then his clean goggles have the picture */
    { const R=VIEW.R, fl=R&&R.fl, o=sh.subj*16, live=fl&&fl[o]===1; if(live&&K.fT===undefined) K.fT=t; const a=K.fT===undefined?9:t-K.fT, w0=live&&a<1.0?0.26*sstep(0,0.18,a)*(1-sstep(0.45,1.0,a)):0; K.fW=(K.fW||0)+(w0-(K.fW||0))*Math.min(1,dt*9);
      if(K.fW>0.002&&live){ const fx=fl[o+2]-T.x, fy=fl[o+3]-T.y, fz=fl[o+4]-T.z, d2=Math.hypot(fx,fy,fz)||1, q=Math.min(1,1.6/d2)*K.fW; T.x+=fx*q; T.y+=fy*q; T.z+=fz*q; } }
    RG.fov=(asp<1?1.45:1)*(25+7*sstep(1.1,1.9,t)); RG.roll=0; RG.near=0.25; RG.clr=0.45; RG.follow=false; }
  /* the count: every tear-off in the live picture, from the first lift of the hand to the hand back on the bar */
  const tearHead=new THREE.Vector3();
  function tearScan(dt){
    const R=VIEW.R; if(!R||!R.rig||RP||VIEW.mode!=="race"||!(dt>0)) return; const n=VIEW.rs.length;
    cam.updateMatrixWorld(); const tn=Math.tan(cam.fov*PI/360);
    for(let i=0;i<n;i++){ const to=R.rig[i]&&R.rig[i].to, r=VIEW.rs[i]; if(!to||!r) continue; let q=TEARX.seq[i];
      { const fl=R.fl, fo=i*16, fm=TEARX.fm[i];   /* the film in the picture: its width as a share of the picture width, the seconds it is in the frame at 3 % or more, the best share */
        if(fl&&fl[fo]===1){ tearHead.set(fl[fo+2],fl[fo+3],fl[fo+4]); const dx=tearHead.x-cam.position.x, dy=tearHead.y-cam.position.y, dz=tearHead.z-cam.position.z, dd=Math.sqrt(dx*dx+dy*dy+dz*dz), wf=0.28/(2*Math.max(0.2,dd)*tn*(VIEW.W/Math.max(1,VIEW.H)));
          tearHead.project(cam); const inF=tearHead.z<1&&Math.abs(tearHead.x)<0.98&&Math.abs(tearHead.y)<0.98; const m=fm||(TEARX.fm[i]={vis:0,max:0,t:0,seat:r.seat}); m.t+=dt; if(inF&&wf>=0.03) m.vis+=dt; if(inF&&wf>m.max) m.max=wf; }
        else if(fm){ TEARX.fm[i]=null; for(let k=TEARX.log.length-1;k>=0;k--){ const e=TEARX.log[k]; if(e.seat===fm.seat&&e.fw===undefined){ e.fw=+(fm.max*100).toFixed(1); e.fvis=+fm.vis.toFixed(2); break; } } } }
      if(to.on&&r.pos){ if(!q) q=TEARX.seq[i]={T0:+(+VIEW.T||0).toFixed(2),vis:0,max:0,off:false,offOK:false,offSz:0,c0:to.cnt,lens:+(to.lens0||0).toFixed(2),how:to.cmd?"shot":to.seen?"seen":"own",shot:(shot?shot.type+":"+(shot.why||shot.style||""):"")};
        tearHead.set(r.pos.x,(r.gy!=null?r.gy:r.pos.y-1)+1.5,r.pos.z); const dx=tearHead.x-cam.position.x, dy=tearHead.y-cam.position.y, dz=tearHead.z-cam.position.z, dd=Math.sqrt(dx*dx+dy*dy+dz*dz), sz=0.30/(2*Math.max(0.3,dd)*tn);
        tearHead.project(cam); const inF=tearHead.z<1&&Math.abs(tearHead.x)<0.96&&Math.abs(tearHead.y)<0.94, ok=inF&&sz>=1/12&&seenNow(cam.position.x,cam.position.y,cam.position.z,i)>=0.5;
        if(ok) q.vis+=dt; if(sz>q.max&&inF) q.max=sz; if(to.off&&!q.off){ q.off=true; q.offOK=ok; q.offSz=sz; } }
      else if(q){ TEARX.seq[i]=null; if(to.cnt>q.c0){ const e={T:q.T0,seat:r.seat,lens:q.lens,how:q.how,shot:q.shot,vis:+q.vis.toFixed(2),size:+q.max.toFixed(3),offSize:+q.offSz.toFixed(3),clear:q.offOK&&q.vis>=0.45?1:0}; TEARX.log.push(e); if(TEARX.log.length>200) TEARX.log.shift(); if(e.clear&&(!TEARX.best||e.vis*e.size>TEARX.best.vis*TEARX.best.size)) TEARX.best=e; } } } }

  /* ---------------- the presets and the tools ---------------- */
  function setMode(m){ if(!m) return mode; if(!MODES.some(x=>x.id===m)) return mode; if(m===mode) return mode; mode=m; camS.snap=true; replayCancel("camera"); if(shot&&shot.type!=="gate"&&VIEW.mode==="race") pickShot(true,null,true); return mode; }
  function nextMode(){ const i=MODES.findIndex(x=>x.id===mode); return setMode(MODES[(i+1)%MODES.length].id); }
  /* tests: hold a shot as it would be chosen (pri 99: nothing cuts it) */
  function force(spec){ const s=Object.assign({pri:99,min:1e9,max:1e9,why:"test"},spec); if(s.type==="wide"||s.type==="bcast") lapWide=VIEW.lapNo; setShot(s); return shot; }

  return {
    get shot(){ return shot; }, subject:function(){ return shot&&shot.subj!=null?shot.subj:-1; }, replaying:function(){ return !!RP; }, replayDue:function(){ if(RP) return true; if(!VIEW.finished||RPX.finT<0||RPX.set==="off"||mode!=="auto"||!REC||(+VIEW.T||0)-RPX.finT>60) return false; if(JOB||!RPX.finDone) return true;   /* (a job left over once the 60 s after the flag are gone never runs: nothing is due) */ return !!(DR()&&!RPX.pf&&KEPT.e&&KEPT.done&&KEPT.e.sc>=4&&KEPT.Q.length>=8); },   /* (after the flag: a replay still to come; the fight waits for it) */ get replayT(){ return RP?RP.tp:-1; },   /* (brief 93: replayT = the race time a replay is showing, -1 = live: the blocks beside the track are drawn as they were then) */   /* (the engine sounds' two cheap reads, every frame: the rider the lens follows, and a replay on) */
    get shotLog(){ return shotLog; }, get featLog(){ return featLog; }, get target(){ return cTarget; }, get focus(){ return cFocus; }, get keep(){ return KEEP; }, camS:camS, calm:()=>({zg:ZG,fs:FS.x,mem:MEM,soon:SOON,hand:HAND}),   /* (r3d-calm.js: the calm cameraman's state, for the tests) */
    /* a new course: the grid of the dirt's heights (so no camera sits inside a jump), the corners; a new race: forget the shots */
    buildGrid:function(){ HG=heightGrid(); sightGrid(); buildCorners(); RAILS=null; }, way:way,
    reset:function(){ MEM.clear(); SOON.reset(); HAND.reset(); calmLeadT=0; gateRestore(); holeShown=false; camS.gp=null; shotLog=[]; featLog=[]; cornLog=[]; story=null; dLog=[]; recent=[]; crashShown=new Map(); evT=-1e9; ordPrev=null; leadPrev=-1; evPend={}; lastEvT=-1e9; evDeb={}; storyAlt=0; lastBoothT=-1e9; share=0.5; youOut=0; ACT.T=-1e9; ACT.pairs.clear(); ACT.list=[]; ACT.top=null; ACT.rank=[]; pairShown.clear(); styleLog=[]; lastBlimpT=-1e9; dirT=null; earlyT=-1e9; onbBlk=false; onbClrT=-1e9; lapWide=-1; launched=false; onbCool=0; wideSide=0; camS.offE=null; recDispose(); replayed.clear(); replays=0;
      RPX.n=0; RPX.nj=0; RPX.nk=0; RPX.pf=0; MORE.length=0; WAIT.length=0; MISS.length=0; if(VIEW.dir) VIEW.dir.reset(); RPX.lastT=-1e9; RPX.pend.length=0; RPX.recent=null; RPX.log=[]; RPX.finT=-1; RPX.finWin=-1; RPX.finInfo=null; RPX.finDone=false; RPX.keep=false; RPX.cut=""; RPX.why=""; JOB=null; if(SOL&&SOL.w!==VIEW.world) SOL=null;
      XS.eT=XS.lT=XS.t0=-1e9; BIG.T=-1e9; BIG.kind=""; BIG.end=-1e9; HELD.length=0; MINE.clear(); CUTF.clear(); FRONT[0]=FRONT[1]=FRONT[2]=null; lateSt=null; KEPT.e=null; KEPT.Q.length=0; KEPT.done=false; XS.hon=false; XS.gi=0; XS.last=""; XS.tg=0; XS.tq=0; XS.roll=XS.way=XS.race=0; { const w=VIEW.world; if(w&&w.crew) w.crew.ex=()=>VIEW.exit; } },   /* (number 13: the marshal at the way out reads who comes next) */   /* (the old world is not kept alive by the list of its solid things) */
    snap:function(){ camS.snap=true; }, recFree:recDispose, pgEnd:function(){ PG.reset(); },   /* (r3d-mem.js: the replay ring is given back when a view or a race is let go) */
    modes:function(){ return MODES.map(m=>({id:m.id,name:m.name})); }, mode:setMode, nextMode:nextMode, replayNow:replayNow,
    /* brief 72: the automatic replays' moments (race3d.js), the live memory given back before each step, the page's controls (the setting, its gate, skip), the tests' log */
    rpEvent:rpEvent, rpFinish:rpFinish, preStep:preStep, replayCancel:replayCancel, fell:fell, big:function(){ const M=bigNow(); return M?{kind:M.kind,a:seatOf(M.a),b:seatOf(M.b),hot:M.hot}:null; }, held:function(){ return {held:HELD.map(h=>({s:seatOf(h.i),T:+h.T.toFixed(2),rank:h.rank,cut:h.cut})),kept:KEPT.e?{s:seatOf(KEPT.e.i),n:KEPT.Q.length,done:KEPT.done}:null,more:MORE.map(m=>({k:m.e.k,s:seatOf(m.e.i),n:m.Q.length,done:m.done,sc:m.e.sc})),missed:MISS.slice()}; },
    replaySet:function(s){ if(s==="off"||s==="some"||s==="often"){ RPX.set=s; if(s==="off"){ RPX.pend.length=0; replayCancel("off"); } } return RPX.set; },
    replayGate:function(fn){ RPX.gate=typeof fn==="function"?fn:null; },
    replayLog:function(){ return RPX.log.map(x=>Object.assign({},x)); },
    replayInfo:function(){ const L=rpLimits(); return {set:RPX.set,n:RPX.n,max:L.max,gap:L.gap,long:L.long,lastT:RPX.lastT,pend:RPX.pend.map(e=>({k:e.k,i:e.i,T:+e.T.toFixed(2),sc:e.sc})),finT:RPX.finT,lite:!!(REC&&REC.lite),
      recFrame:REC?REC.total*4:0,recN:REC?REC.Q.length:0,subj:RP?RP.subj:-1,k:RP?RP.k:"",plan:RP?planInfo(RP.A):JOB?{st:JOB.st,n:JOB.n}:null,why:RPX.why||"",real:RP?+RP.real.toFixed(2):0,style:RP?RP.style:-1,tp:RP?+RP.tp.toFixed(2):0,dbg:Object.assign({},RPX.dbg)}; },
    state:function(){ const sd=i=>{ const q=i!=null&&i>=0?VIEW.rs[i]:null; return q?q.seat:-1; }; return {mode:mode,shot:shot?{type:shot.type,style:shot.style||"",why:shot.why||"",kind:shot.story?shot.story.kind:"",subj:shot.subj,subjSeat:sd(shot.subj),victimSeat:sd(shot.victim),mount:shot.k&&shot.k.mount||"",fov:+camS.fov.toFixed(1),need:shot.fovNeed!=null?+shot.fovNeed.toFixed(1):0,out:+(shot.out||0).toFixed(1),lift:+(shot.lift||shot.k&&shot.k.bkL&&shot.k.bkL.x||0).toFixed(2),drop:+(shot.k&&shot.k.ckD&&shot.k.ckD.x>0?shot.k.ckD.x:0).toFixed(2)}:null,act:ACT.top?{kind:ACT.top.kind,seats:ACT.top.idx.map(sd),score:+ACT.top.score.toFixed(2),n:ACT.list.length}:null,youOut:+youOut.toFixed(1),replay:!!RP,replays:replays,rec:REC?REC.Q.length:0,recMB:REC?+((REC.Q.length+KEPT.Q.length+(REC.pool?REC.pool.length:0))*REC.total*4/1048576).toFixed(1):0,recLite:!!(REC&&REC.lite),share:+share.toFixed(2)}; },
    setShot:setShot, pickShot:pickShot, director:director, camera:camera, force:force, focus:focus,
    tearLog:function(){ return TEARX.log.map(x=>Object.assign({},x)); },
    tearNow:function(){ if(RP||!shot||shot.why!=="tear"||shot.subj<0) return null; const to=VIEW.R&&VIEW.R.rig[shot.subj]&&VIEW.R.rig[shot.subj].to; return {s:seatOf(shot.subj),k:TEARX.n,off:!!to&&(to.cnt!==shot.c0||to.on&&(to.u||0)>0.45),left:to?to.stack|0:0}; },   /* (the booth: whose goggles the picture is on, and whether the strip is off yet) */
    tearInfo:function(){ return {n:TEARX.n,last:+TEARX.last.toFixed(1),why:TEARX.why,h:TEARX.h,best:TEARX.best,ends:TEARX.ends,tr:TEARX.tr}; }, tearGo:function(i){ if(i==null||i<0||!VIEW.rs[i]||!VIEW.R) return false; tearStart(i,"test"); return true; },   /* (E5: the tests) */
    /* the director's decision log (every cut: race time, shot, subject, why) and the story now on: the tests read them */
    get dirLog(){ return dLog; }, clearLog:function(){ dLog.length=0; }, story:function(){ return story?{kind:story.kind,seats:story.seats.slice(),src:story.src,until:+story.until.toFixed(2),applied:story.applied}:null; },
    solidList:()=>{ for(let i=0;i<8&&!(SOL&&SOL.w===VIEW.world&&SOL.m>=SOL.M.length);i++) solids(); return SOL&&SOL.m>=SOL.M.length?SOL.L:null; },   /* (number 14: the things that stand on the ground, for the show's lenses) */
     see:seeSeat, canSeat:canSeat, storyReady:storyReady, voiceStart:voiceStart, seeIdx:seeIdx, seeAll:seeAll,   /* E1 */
     sees:sees, safeCam:safeCam, safeWith:safeWith, dirtTop:dirtTop, terrainAt:terrainAt, inFloor:inFloor, corners:()=>CORN,
    trackCam:trackCam, featCam:featCam, cornerCam:cornerCam, lineCam:lineCam, crashCam:crashCam, yellowCam:yellowCam, gateCam:gateCam, turn1Cam:turn1Cam, spotCam:spotCam, secPt:secPt
  };
}
