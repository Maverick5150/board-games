/* MOTOCROSS WAR 3D — the RACE VIEW (the CEO, 2026-10-16 20:06: "i want 3D perfection on every track the results of the cards is what moves
   the driver ... People will want to watch the race with perfect physics, if they lose a war double war the rider crashes and gets back up.
   If they lose a triple war they crash and dont return for the whole race. When a rider crashes the yellow flag comes out. I wanna see the
   whoop section and jumps. With great graphics."; ~21:10: "A lap on screen takes a REAL lap time"). ES module on three.js r160 (vendored:
   ui/vendor/three-0.160.0.module.min.js, MIT).
   - REAL TIME: the race clock runs at 1x from the gate drop; every lap takes the track's real lap time (course.js: a lap-time simulation of
     this layout, a stadium lap about 50 s, outdoors about 2 min). Nothing ever zips.
   - THE CARDS MOVE THE RIDERS. One battle = one lap: when the leader starts a lap the view tells the game (hooks.onLap), the cards turn, and
     V.lap(result) moves every rider's GAP (seconds behind the leader's schedule) from where it is to the new standings over the rest of the
     lap, never more than 16% faster or slower than the schedule: the lap's winner surges and passes, losers fade, passes are smooth and
     spread over the lap, on another line (riders keep their spacing). The running order on track becomes the order of the cards.
   - PHYSICS THAT LOOKS REAL: each axle is a sprung, damped mass on its own wheel (the suspension compresses on landings and soaks the
     whoops while the riders skim them), ballistic arcs over every jump (the exact take-off speed, the bike pitching to the arc, the rider
     standing, a whip on the big ones), leaning into turns (lean = atan(v^2 k / g)), braking into berms, seated in turns with the inside
     foot out, roost when the throttle opens, dust on landings.
   - CRASHES (CRASH-CONTRACT.md): at the engine's crash sector a double-war loser tumbles, lies, gets up, lifts the bike, remounts and
     rejoins further back; a triple-war loser tumbles and walks off (out), the bike left on its side; a marshal waves the YELLOW flag there,
     and the next lap nobody passes in that section.
   - A TV CAMERA DIRECTOR shows the whole lap at real speed, cutting between sections as the leader rides them: the gate from the front,
     the holeshot into turn 1, the whoops from the side, the big jump from below, a battle for position, a crash about to happen, the
     yellow flag, chase cams on the leader or on You, a wide heli shot, the white flag and the checkered flag at the line.
   - Performance: every part type is one instanced draw call (about 26-32 draw calls), low-poly (about 80k triangles with 22 riders), the
     pixel ratio capped (phone 1.75, TV at most 1280 x 720, Reduce effects 960 x 540) and lowered on the fly when frames run long; the
     clock stops while the page is hidden or the race isn't on screen; reduced motion = a still wide frame every 2 s, no camera moves.
   API (game.js): supported(); create(host, hooks {onLap(n), onFinish(), lost(), shown(kind, info)}) -> V: V.setRace(o), V.gate(), V.drop(), V.lap(result) -> show
   {at(name): Promise (holeshot | pass | crash | yellow | line | done)}, V.hold(o), V.standings(order, cnt, lap), V.setFlag(k), V.setRed(s),
   V.markOut(s), V.show(on), V.resize(), V.skip(), V.state(), V.stats(), V.shot(name) (tests).
   THE FILE SPLIT (2026-10-17, no visual change): this file is the view's core (create(), the race state machine, rider motion and the cards
   sync, crash scripts, the frame loop). Everything a specialist owns lives in its own module and is created / called from a marked hook
   zone ("// [hook:<role>]" ... "// [/hook:<role>]") here: r3d-util.js (shared helpers), r3d-look.js (renderer settings, lights, fog, the post
   slot), r3d-quality.js (adaptive pixel ratio, weak GPU), r3d-track.js (the dirt surface), r3d-world.js (the stadium and everything round
   the track), r3d-bike.js, r3d-riders.js, r3d-fx.js (roost, dust), r3d-cams.js (the director and every camera). See CONTRACT.md. */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
import {apartPrepare} from "./r3d-apart.js";
import * as MOT from "./r3d-motion.js";   /* the physics audit: the drawn line, the back wheel on its line, the wheels' road speed, the start's sideways give at a bike's pace (view only) */
import {clamp,sstep,now,clear,MX_KEEP} from "./r3d-util.js";
import {isTV,motionMode,createQuality} from "./r3d-quality.js";
import {createLook} from "./r3d-look.js";
import {setRutsWanted,setRutsGL} from "./r3d-track.js";   /* number 20: ruts that remember where every bike went (r3d-ruts.js) */
import {moodKey} from "./r3d-mood.js";   /* light and air team: the day (hour, weather) of a round makes its world new */
import * as MEM from "./r3d-mem.js";
import {createGuard} from "./r3d-guard.js";   /* 2026-12-27: frames > 60 ms for 5 s, or the heap near its limit: FIRE TV LITE for this visit, quietly */   /* 2026-12-27: everything a view made is given back (disposeTree, V.dispose) */
import {buildWorld,gateBuild,flaggerBuild,flagTex} from "./r3d-world.js";
import {snake} from "./r3d-start-go.js";   /* the gate team: the front row's tyres stand right behind the plates (courseOf) */
import {createRiders,poseRider,hideRider,shadowAt,tagAt,commit,relod,jointsOf,looseAt,NB,ridersKeep,ridersBack,setRed as atlasRed} from "./r3d-riders.js";
import {BIKE,kickCode,gripAt,hideBike,setPlateOverride} from "./r3d-bike.js";
import {createFx} from "./r3d-fx.js";
import {createPhoneGfx} from "./r3d-phonegfx.js";   /* number 33: the phone's pieces (crumbs, grass blades, the shadows of blocks) */
import {shoulderY} from "./r3d-surf.js";   /* the dirt beside the track as drawn: the fall rests on it */
import {createBrawl,findSpot,toWorld} from "./r3d-brawl.js";   /* (2026-12-27: the fist fight, second version: r3d-brawl-plan.js, r3d-brawl.js, r3d-brawl-look.js, r3d-brawl-cam.js) */
import {createBrawlLook} from "./r3d-brawl-look.js";   /* N4 (2026-12-27): the bare heads, the helmets on the ground and the blood of a fight (one mesh) */   /* number 11: two riders come to blows after the flag, security pulls them apart */
import {handsOfFight} from "./r3d-hand.js"; const FGH=["RELAX","RELAX",null,null,0,0];   /* (2026-12-28: the fighters' gloves are fists while they are up, open hands out wide, a flat palm on the dirt: r3d-hand.js) */
import {createCams} from "./r3d-cams.js";
import {shapeCourse,straights,lapOne,flightOf} from "./r3d-jumps.js";   /* number 17: ramps, flights and straights that obey physics */
import {airStep,airPre,HC,evenLanes,flyLine,latOn,flyHead} from "./r3d-air.js";   /* number 17: scrubs, whips, the body over a jump */
import {fly as flyPath,on as flyOn,lipV,paceOf,paceAt} from "./r3d-flow.js";   /* the motion that is seen: the way through the air leaves the lip the way the bike goes */
import {createLanes} from "./r3d-lanes.js";   /* N1: the lane a rider holds beside others */
import {airLean,lipLean,offLean,sway,swayLean} from "./r3d-lean.js";   /* N1: how he leans over a jump and into the landing */
import {createSolid,steer} from "./r3d-solid.js";   /* N1: two bikes never stand in the same place */
import {leapStep,leapOn,leapLand,leapAim,leapNear,whoopIn,hopOn} from "./r3d-leap.js";   /* 2026-12-27: in the air the bike is one body, and it comes down on both wheels */
import {createLines,seamS,tail as lineTail} from "./r3d-lines.js";   /* 2026-12-26: every rider his own line through every turn */
import {crispBegin} from "./r3d-crisp.js";   /* crystal clear surfaces: the tier the lettering pictures are drawn for */
import {createPile} from "./r3d-pile.js"; import {createFates} from "./r3d-pilefate.js"; import {createLay} from "./r3d-pilelay.js"; import {createBump} from "./r3d-pilebump.js";   /* 2026-12-27: past a fall on the ground: slow, round it, never over anybody */
import {createLineup} from "./r3d-lineup.js";   /* the men in the line: a foot on the ground, their heads, hands and own moments (the audit of the start) */
import {soakAt} from "./r3d-settle.js";   /* point J: his legs over small rollers */
import {createHome} from "./r3d-home.js";   /* number 29: the home crowd's signs */
import {shockPlace,setFour} from "./r3d-era-bike.js";   /* the bikes of the older seasons: where their shocks sit */
import {OLD,layout as oldLayout} from "./r3d-olddays.js";   /* the old seasons (1972-1999): the era table, the picture's own track of the time */
import {startRoad,clearGate,closing,inner,evenStep,joinOn,overLap} from "./r3d-startroad.js";   /* N1: a stretched old stadium's start road runs into its lap again */
import {evenOne,soften} from "./r3d-even.js"; import {askOf,ahead,softly} from "./r3d-short.js";   /* N1: lap one by a speed plan a bike can ride */
import {rideable,berms,ridden,hollows} from "./r3d-rideable.js"; import {createLineOne} from "./r3d-lineone.js";   /* N1: the line at the end of lap 1 is no step */
import {straighten,gradual} from "./r3d-straight.js";   /* N1: a traced straight that swings from side to side is drawn out; a bend begins and ends gradually */
import {pull,lipFree,grip} from "./r3d-gas.js"; import {crest,hop} from "./r3d-mound.js"; import {hold as edgeHold,E0,EB} from "./r3d-edge.js";   /* N1: gas and brakes grow and fade */ import {createStart} from "./r3d-zip.js";   /* N1: the field plans its start together */
import {catchAll} from "./r3d-catch.js";   /* a landing under every flight that came down on flat dirt (view only) */
import "./engines.js";   /* which engine each man rides (MXWar.Eng): the engine sounds (mxsound.js) and the drawn bike follow it */
import {createFlight} from "./r3d-flight.js";   /* brief 118: the flight over the campground (or the track) before the first race of a round */
/* brief 60 (2026-12-21): the round's lap time re-fits the course's speeds only within these bounds of its own natural lap (was 0.87 .. 1.15): the quicker race pace (beat.js PACE_SX / PACE_MX) is mostly met by quicker straights, corners and accelerations (course.js TOPCAP) instead of by squeezing the jump arcs */
const FIT_LO=0.70, FIT_HI=1.15;
import * as RD from "./r3d-riding.js"; import * as CR from "./r3d-crash.js";   /* fix46d: the crash kinds (lowside, highside, over the bars, case, whoops, collision, tip-over): the same file on the solo page and the Party TV */
const THREE=THREE_NS;
const GL=typeof window!=="undefined"?window:globalThis;
const MX=GL.MXWar;
const G=9.81, PI=Math.PI, GRATE=0.16;

/* WebGL2 is required (the riders' GPU skinning reads bone matrices with texelFetch from a float data texture, the dirt and the post chain use half-float targets): a WebGL1-only device runs the 2D track instead.
   ?gl=0 in the page's address forces that fallback (tests, a device that misbehaves). */
let SUP=false;   /* (a yes is asked once a page: every probe context is one of the page's few, and the oldest live one is dropped by the browser when the limit is hit) */
export function supported(){
  try{ if(/[?&]gl=0(&|$)/.test(GL.location.search)) return false; if(SUP) return true; const c=document.createElement("canvas"), g=GL.WebGL2RenderingContext&&c.getContext("webgl2"); if(g){ SUP=true; try{ const x=g.getExtension("WEBGL_lose_context"); if(x) x.loseContext(); }catch(e){} } return !!g; }catch(e){ return false; }
}

let BOOT=null;   /* the renderer and the listener of the view being made: a throw while it is made (a GPU that fails after its context was made) gives them back, the owner falls back to the 2D track */
export function create(host,hooks){
  BOOT={}; try{ const v=create0(host,hooks); BOOT=null; return v; }
  catch(e){ const b=BOOT; BOOT=null; if(b){ try{ if(b.off) b.off(); }catch(x){} try{ MEM.freeTextures(); }catch(x){} try{ const r=b.r; if(r){ r.dispose(); r.forceContextLoss(); r.domElement.remove(); } }catch(x){} } throw e; }
}
function create0(host,hooks){
  hooks=hooks||{};
  const tv=isTV, motion=motionMode;   /* (r3d-quality.js) */
  let LO=motion()!=="full";
  /* ---------------- renderer, look, quality ---------------- */
  // [hook:perf]
  const QUAL=createQuality({host:host,lo:LO,setShadows:on=>LOOK.setShadows(on),shadowsOn:()=>LOOK.shadows,W:()=>W,H:()=>H,resized:(w,h,p)=>LOOK.resize(w,h,p),redraw:()=>{ if(C&&!V.lost) LOOK.render(scene,cam); }});   /* the renderer, the tier (GPU class + probe + ?quality=), anisotropy, the adaptive ladder (r3d-quality.js) */
  if(QUAL.tier.pieces) QUAL.phoneDraw(true,QUAL.dev.tv?{fps:30,w:1280}:{fps:QUAL.targetFps,w:0});   /* number 33: a phone or laptop that plays alone on HIGH / ULTRA gets the same pieces and cuts, sized to its own screen; a TV page on those tiers (a strong box, ?tv=1&quality=high) draws as a phone draws for the TV */
  const GUARD=createGuard({tier:()=>QUAL.tierName,passOff:()=>{ try{ const u=QUAL.up; if(u&&u.ok&&u.on&&u.level!=="off"&&u.active()){ u.request("off","the guard saw slow frames"); return true; } }catch(e){} return false; },atFloor:()=>{ try{ return QUAL.rung>=QUAL.ladder.n-1; }catch(e){ return true; } },step:n=>{ QUAL.stepDown(n,"guard","the guard: the picture is far too slow, or the memory is near its limit"); },say:i=>{ try{ if(hooks.guard) hooks.guard(i); }catch(e){} }});   /* (r3d-guard.js: the world follows at the next race, as Q.demote does) */
  if(QUAL.up) QUAL.up.racingFn=()=>mode==="race"&&running;
  const renderer=QUAL.renderer; BOOT.r=renderer; setRutsGL(renderer);
  /* THE FRAME CAP: a 30 fps target (FIRE TV always; BALANCED on a TV) draws every second vsync (an even 33 ms cadence instead of a 16 / 33 / 50 ms mix, and the GPU idles half the time: a Fire TV Stick throttles when it
     runs hot). Done by shadowing requestAnimationFrame inside this view: the loop (tick, start) calls this one; QUAL.skipFrame(t) says "not this time" and the request is simply renewed. 60 fps targets, tests (fixed ratio) and the harness are untouched. */
  let rafNow=0, rafCb=null, rafGo=null;   /* (the newest request's id, and one callback for the one loop: a skipped frame is renewed with no new closure, and cancelAnimationFrame below takes the renewal too: stop + start in the gap left two loops) */
  const requestAnimationFrame=cb=>{ if(cb!==rafCb){ rafCb=cb; rafGo=t=>{ if(QUAL.skipFrame(t)){ rafNow=GL.requestAnimationFrame(rafGo); return; } cb(t); }; } return (rafNow=GL.requestAnimationFrame(rafGo)); };
  const cancelAnimationFrame=id=>{ GL.cancelAnimationFrame(rafNow); GL.cancelAnimationFrame(id); };
  let lastRace=null, builtTier="";   /* the last setRace argument and the tier key the current world was built with (V.setQuality rebuilds when they differ) */
  let revOn=false, revT0=0, revLen=2200, dropWall=0;   /* brief 91: the rev window before the drop (V.revUp): started at revT0 (wall ms), revLen ms long; dropWall = the wall time of the last drop */
  /* 2026-12-27 (the CEO: the 125s sound like 125s, the 250s like 250s, the 450s like 450s): the engine of every rider of this race, in the order of the riders ("250-2", "450-4" ...; mxwar/engines.js: the season's row, the facts of the day, the class rule), made once a race;
     null when the season's data or the module is not there: the sounds then use the year's and the class's usual engine, as before */
  let engCache=null, engGen=-1;
  const engList=()=>{
    if(engCache&&engGen===raceGen) return engCache; engGen=raceGen; engCache=null;
    try{ const o=lastRace, EN=window.MXWar&&window.MXWar.Eng, G0=o&&o.season?o.season():null, D=G0&&window.MXWarData&&window.MXWarData[G0.sid]; if(!EN||!D||!o.riders) return null;
      const opt={date:o.cal&&o.cal.date,round:o.round}; engCache=o.riders.map(r=>EN.code(EN.of(D,r.name,opt))); }catch(e){ engCache=null; }
    return engCache;
  };
  /* the look of the engines of this field (K2): four-stroke bikes when most of them are; the small class's own number plate */
  const bikeEngines=o=>{ try{ const L=engList(), G0=o&&o.season?o.season():null, D=G0&&window.MXWarData&&window.MXWarData[G0.sid]; let four=null, pl=null;
      if(L&&L.length){ let n4=0; L.forEach(c=>{ if(/-4$/.test(c||"")) n4++; }); four=n4*2>=L.length; }
      if(D&&D.tier===2&&(D.cc===125||(o.year|0)>=1994)) pl="250";   /* ("250" is the class table's black plate with the pale numerals) */
      setFour(four); setPlateOverride(pl); }catch(e){ setFour(null); setPlateOverride(null); } };
  let warmPending=false, raceGen=0;   /* the shader warm-up (r3d-perf-warm.js): owed by every new race; raceGen stops a warm that belongs to a race already replaced */
  /* THE WARM HOLD (milestone 2 merge, perf REQUEST 2 / director note N7): in the game a new race draws NOTHING and its clock waits until V.warm() has compiled its shaders in parallel,
     so no frame waits for a program and the page never blocks on a compile (HIGH on this laptop: one 12.7 s task entering the race). The stadium's environment capture waits too
     (LOOK.apply deferEnv, then LOOK.envCapture()), and V.drop() waits for the warm. A caller that never calls V.warm() is released on the next task (the old behaviour). The capture page
     (demo.html) warms synchronously inside setRace and never holds, unless ?warm=async (tools that test the game's own path). drawHold = holding; warmHold = that warm's Promise. */
  let drawHold=false, warmHold=null;
  const holdWanted=()=>!GL.DEMO||/[?&]warm=async/.test(GL.location.search);
  // [/hook:perf]
  const LOOK=createLook(renderer,{shadows:QUAL.shadowsWanted(LO),lo:LO,tv:tv(),weak:QUAL.weakGPU,host:host});   /* colour space, tone mapping, shadow map, the light rig, fog, the environment map, the post chain, the quality flags (r3d-look.js) */
  const scene=LOOK.scene, SUN=LOOK.SUN;
  const HOME=createHome(THREE_NS); scene.add(HOME.mesh);   /* (number 29) */   /* SUN = the sun's direction (LOOK.apply updates it for each venue) */
  const cv=renderer.domElement; cv.className="mx-v3__cv"; cv.setAttribute("aria-hidden","true"); host.appendChild(cv);
  const V={lost:false};
  // [hook:harness]
  V.camHook=null;   /* the capture harness (demo.js) sets V.camHook=function(dt,riders,T){ return null | {eye:[x,y,z],target:[x,y,z],fov} } to place the camera; null = the director's */
  // [/hook:harness]
  Object.defineProperty(V,"world",{get:()=>world,enumerable:false});   /* (tests: V.world.crew.people, V.world.props) */
  Object.defineProperty(V,"mode",{get:()=>mode,enumerable:false}); Object.defineProperty(V,"rs",{get:()=>rs,enumerable:false});   /* (the pages ask both before a show starts: "is the 3D picture at the gate?"; they were never there, so every show before a race waited out its 14 s first) */
  Object.defineProperty(V,"prFixed",{get:()=>QUAL.fixed,set:v=>{ QUAL.fixed=!!v; },enumerable:true});   /* (tests freeze the pixel-ratio ladder with V.prFixed = true; V.fixPR(p) does it too) */
  cv.addEventListener("webglcontextlost",e=>{ if(V.disposed) return; e.preventDefault(); V.lost=true; V.stop(); GUARD.lostContext(); if(hooks.lost) hooks.lost(); },false);   /* (the owner makes the view again at FIRE TV LITE: game.js lost3D, the Party TV make()) */
  const cam=new THREE.PerspectiveCamera(50,1,0.5,4200);
  let W=0,H=0;
  /* ---------------- state ---------------- */
  let C=null, look=null, world=null, worldKey="", R=null, FX=null, rs=[], N=0, list=[], gate=null, flagger=null, marshal=null;
  let T=0, lapNo=1, lenLaps=30, mode="idle", show=null, holdInfo=null, flag=null, running=false, want=false, raf=0, lastT=0, yellow=null, lapPlan=null, finished=false, stillT=0;
  let meSeats=[], redSeat=-1, lappedK=[], shownHs=false, rvOf=null;   /* (rvOf, brief 95 B: how hot it is between two seats of this race, "a|b" -> 0..1; null = no rivalries) */   /* (the announcers' seam, hooks.shown: lappedK = how many laps down each rider was last seen, shownHs = the holeshot was called) */
  const texFlags={};
  const stats={frames:0,ms:0,msMax:0,calls:0,tris:0,fpsT0:now(),fpsN:0,fps:0,ft:[]};
  const tmpO={}, tmpO2={}, q=new THREE.Quaternion(), eul=new THREE.Euler(0,0,0,"YZX"), v3=new THREE.Vector3(), sc1=new THREE.Vector3(1,1,1);

  /* ---------------- the cameras (r3d-cams.js) read the view's LIVE state through VIEW (getters: always the current value) ---------------- */
  // [hook:cams]
  /* brief 91 round 1: the part of the picture the page leaves free of its panels ({l, r, t, b} as fractions of the picture): the page gives a function (V.setSafeFn), measured at most twice a second */
  let safeFn=null, safeV=null, safeT=-1e9; const safeGet=()=>{ if(!safeFn) return null; const t=now(); if(t-safeT>150){ safeT=t; try{ safeV=safeFn(); }catch(e){ safeV=null; } } return safeV; };
  const VIEW={cam:cam,leaderIdx:leaderIdx,get flying(){ return FLY.on; },   /* (r3d-pregate.js: the gate's own pictures rest while the flight is on) */
    hurt:i=>{ const r=rs[i]; if(HOMES||!r||!V.injOf) return false; const c=r.crash; if(c&&c.hq!==undefined) return c.hq; const q=V.injOf(r.seat), h=!!(q&&q.out&&q.sev>=3); if(c) c.hq=h; return h; },   /* number 9: a man the model has hurt in his fall: no replay of it, no close look at him later (the camera stays with the race) */
    get C(){ return C; }, get world(){ return world; }, get rs(){ return rs; }, get gate(){ return gate; }, get marshal(){ return marshal; }, get scene(){ return scene; }, get renderer(){ return renderer; }, get list(){ return list; }, get opts(){ return QUAL.options(LO); },   /* (the opening show before the gate: r3d-pyro.js, r3d-pregate.js) */
    get T(){ return T; }, get lapNo(){ return lapNo; }, get lenLaps(){ return lenLaps; }, get mode(){ return mode; }, get year(){ return lastRace&&lastRace.year?lastRace.year|0:0; },
    /* (brief 84) is the leader, as he is drawn, on the race's real last lap? A timed race knows its number of laps only when its clock has run out (beat.js tm.Lf); lenLaps is the estimate it began with. null: not a race of the beat model */
    get finalLap(){ const tm=LIVE&&LIVE.G&&LIVE.G.tm; if(!tm||tm.v!==4||!C) return null; if(tm.fmt&&tm.Lf==null) return false; const r=rs[leaderIdx()]; return !!r&&r.D>=MX.Course.lapStartD(C,tm.L); },
    get holdInfo(){ return holdInfo; }, get yellow(){ return yellow; }, get lapPlan(){ return lapPlan; }, get meSeats(){ return meSeats; }, get walk(){ return LIVE?LIVE.walk:null; }, get ct(){ return LIVE?LIVE.ct:-1; },   /* (the calm cameraman, r3d-calm.js: the model's clock and walker, to see the next passes coming) */ rivalry:(a,b)=>rvOf&&rvOf[a<b?a+"|"+b:b+"|"+a]||0,
    get rev(){ return revOn; }, get W(){ return W; }, get H(){ return H; }, get safe(){ return safeGet(); },
    /* read-only views for the cameras' own needs: the per-rider state (lean, pitch, stance), the riders' and the particles' meshes (the replay
       draws copies of them from recorded frames), the flag, a finished race, a TV screen */
    get st(){ return RST; }, get R(){ return R; }, get FX(){ return FX; }, get flag(){ return flag; }, get finished(){ return finished; }, get tv(){ return tv(); },
    get replayOK(){ return QUAL.options(LO).replay!==false; },   /* the full replay ring is about 30 MB: not on the FIRE TV tier (r3d-quality.js, flag replay): the cams' LITE ring there (brief 72) */
    get props(){ return world&&world.props||null; },   /* brief 93: the blocks beside the track (r3d-props.js): hit(x, z, vx, vz, mass, radius), near(x, z, r, out) for whoever makes something slide or tumble */
    emit:(k,i)=>shown(k,i)};   /* brief 72: the cams tell the page a replay starts / ends (hooks.shown "replay" {s, kind, by, place, sector, ...} / "replayEnd"): the badge, the LIVE ribbon, the announcers */
  const CAMS=createCams(VIEW);
  /* the camera presets for the remote / phone button (game.js calls these; nothing here changes the race): V.camModes() -> [{id, name}], V.camMode(id?) -> the mode (sets it when given),
     V.camNext() -> the next mode, V.camReplay() -> true when a replay started (a slow-motion replay of the last few seconds, drawn from recorded frames: render time only), V.camState() -> {mode, shot, replay, replays, rec, recMB} (the HUD shows a REPLAY badge while replay is true) */
  /* the announcers' hook (booth.js onStory -> the page -> here): what the line being spoken is about {kind, riders|seats, at, until}; the director shows it (r3d-cams.js focus). Never throws. */
  V.focus=function(st){ try{ return CAMS.focus(st); }catch(e){ return false; } };
  V.tearLog=function(){ return CAMS.tearLog(); }; V.tearInfo=function(){ return CAMS.tearInfo(); }; V.tearNow=function(){ return CAMS.tearNow?CAMS.tearNow():null; }; V.tearGo=function(i){ return CAMS.tearGo(i); };   /* (E5: the tear-offs in the picture, for the tests and the shows) */
  V.camLog=function(){ return CAMS.dirLog.slice(); }; V.camLogClear=function(){ CAMS.clearLog(); }; V.camStory=function(){ return CAMS.story(); };
  V.storyReady=function(id){ return CAMS.storyReady(id); }; V.voiceStart=function(id){ CAMS.voiceStart(id); }; V.crashOn=function(){ const s=CAMS.shot; return !!(s&&(s.type==="crash"||s.why==="crash"||s.why==="yellow")); }; V.shotAge=function(){ const s=CAMS.shot; return s?s.t:99; }; V.replaying=function(){ return CAMS.replaying(); }; V.canSeat=function(seat){ return CAMS.canSeat(seat); }; V.see=function(seat,hide){ return CAMS.see(seat,hide); }; V.seeAll=function(hide){ const o=[]; CAMS.seeAll(o,hide); return o.map((v,i)=>[rs[i].seat,v]); };   /* E1 (v131): who is in the live picture (the tests; the announcers ask the same: r3d-cams.js seeIdx) */
  V.camModes=function(){ return CAMS.modes(); }; V.camMode=function(m){ return CAMS.mode(m); }; V.camNext=function(){ return CAMS.nextMode(); }; V.camReplay=function(){ return CAMS.replayNow(); }; V.camState=function(){ return CAMS.state(); };
  /* brief 72 (instant replays): V.replaySet("off" | "some" | "often") -> the setting, V.replayGate(fn) (the page: false while an input is asked or a sheet covers the race),
     V.replayStop() (skip: any control), V.replayLog() (the tests), V.replayInfo() */
  V.replaySet=function(s){ return CAMS.replaySet(s); }; V.replayGate=function(fn){ CAMS.replayGate(fn); }; V.replayStop=function(){ if(!CAMS.replaying()) return false; CAMS.replayCancel("skip",true); return true; };
  V.replayLog=function(){ return CAMS.replayLog(); }; V.replayInfo=function(){ return CAMS.replayInfo(); }; V.camHeld=function(){ return CAMS.held(); };
  // [/hook:cams]
  // [hook:flight]
  /* brief 118: V.flight({done(why)}) -> {ms, kind: "camp" | "over", site, still} at the gate of a real outdoor place (null: no flight here), V.flightStop(why) ends it at once (the gate's own picture), V.flying() -> where it is */
  const FLY=createFlight({view:VIEW,target:()=>CAMS.target,riders:()=>R,motion:motion});
  V.flight=function(p){ if(V.lost||drawHold||!C||!R) return null; let r=null; try{ r=FLY.start(p||{}); }catch(e){ try{ console.warn("mxwar: the flight",e); }catch(x){} FLY.stop("error"); r=null; } if(r) renderOnce(); return r; };
  V.flightStop=function(why){ if(!FLY.stop(why||"skip")) return false; renderOnce(); return true; }; V.flying=()=>FLY.state(); V.flightPath=()=>FLY.path();
  // [/hook:flight]
  // [hook:finish]
  /* number 12 (the finish line: the fire, the crowd up, the winner's trick, the action shot): r3d-finish.js, loaded by itself while the first race is prepared; without it a race ends as it always did.
     V.finish() -> where the show is (the tests). VIEW.show: the cameras know that it has the picture (a close finish's replay waits for it); VIEW.finale: that it is going to take it (the director leaves the line of the last lap to it). */
  let fgT0=-1, fgDone=false, fgA=0;   /* (fgA: the fight's own clock after the flag: the race clock stops at the flag) */
  const fgGy=(x,z)=>{ const ex=world&&world.props&&world.props.ground&&world.props.ground.exact; if(ex){ const r=ex(x,z); if(r&&r.y===r.y&&r.y>-1e8) return r.y; } const y=CAMS.dirtTop(x,z); return y>-1e8?y:(world&&world.ctx&&world.ctx.hf?world.ctx.hf(x,z):0); }, FGT=createBrawl({gy:fgGy,dirt:(x,z)=>CAMS.dirtTop(x,z)}), FGP=createBrawlLook(THREE_NS,{gy:fgGy}); scene.add(FGP.mesh); VIEW.fight=FGT; const fgJ0=new Float64Array(56), fgJ1=new Float64Array(56);
  /* number 11: the two riders i and j get off their bikes and have it out (the view only: nothing of the race is read or changed). gate = where the security comes from */
  let fgLive=0; const fgSay=v=>{ try{ if(hooks.fight&&v&&v.names) hooks.fight(v.names[0]+" and "+v.names[1]+" are being pulled apart."); }catch(e){} };   /* (the one plain line: the log of the solo page, the phones of the Party) */
  /* number 11: two men who went down together for good (the race's record names them, fights.js) get up and have it out on the infield once both have been down a while; the same record keeps their getting up an easy one (nobody hurt) */
  function fgInfield(dt,racing){ if(HOMES||fgDone||FGT.on||finished||!LIVE||!racing||dt<=0) return; fgLive-=dt; if(fgLive>0) return; fgLive=0.5; let v=null;
    try{ const S0=lastRace&&lastRace.season?lastRace.season():null, Fm=MX.Fights; v=Fm&&S0&&Fm.on(S0)?Fm.view(S0,LIVE.G):null; }catch(e){ v=null; }
    if(!v||v.at!=="infield"){ if(fgI.size) fgI.clear(); return; } fgI.add(v.a); fgI.add(v.b);
    const ia=rs.findIndex(r=>r.seat===(v.start===v.a?v.a:v.b)), ib=rs.findIndex(r=>r.seat===(v.start===v.a?v.b:v.a)), ca=rs[ia]&&rs[ia].crash, cb=rs[ib]&&rs[ib].crash; if(!ca||!cb||T-ca.T<5||T-cb.T<5) return;
    let h=0; for(let k=0;k<v.key.length;k++) h=(h*31+v.key.charCodeAt(k))>>>0; if(V.fightNow(ia,ib,{place:"infield",seed:(h%1000)/1000})){ fgDone=true; fgSay(v); } else if(T-ca.T>60) fgDone=true; }
  const fgSpot={x:0,z:0}, fgI=new Set(), fgOk=(px,pz)=>{ const F=C&&C.layout&&C.layout.floor; if(F&&C.kind!=="outdoor"&&(px<F[0]+2.5||px>F[1]-2.5||pz<F[2]+2.5||pz>F[3]-2.5)) return false; if(FGT.spotOk&&!FGT.spotOk(px,pz,F,C.kind)) return false; if(world&&world.props&&world.props.near&&world.props.near(px,pz,2.8,nearO)>0) return false; if(world&&world.crew&&world.crew.people.some(p=>Math.hypot(p.x0-px,p.z0-pz)<3)) return false; return true; };
  /* number 11: the two riders a and b (indexes; a starts it) get off their bikes and have it out (the view only: nothing of the race is read or changed). o.place "exit" (after the flag: where they roll home), "infield" (right after a fall of both: they get up, walk to a place off every lane), "pits" (standing about, bikes on their stands; o.at = {x, z} where, else beside the way out); o.gate = where the security comes from */
  function fgGo(a,b,o){ o=o||{}; const ra=rs[a], rb=rs[b], place=o.place==="infield"||o.place==="pits"?o.place:"exit"; if(!ra||!rb||!ra.pos||!rb.pos&&!o.at) return false; const bk=[],J0=[]; for(const i of [a,b]){ for(let k=0;k<16;k++) pbM[k]=R.lb[i*16+k]; bk.push({x:pbM[12],z:pbM[14],h:Math.atan2(pbM[2],pbM[0]),v:(rs[i].v||0)}); const J=new Float64Array(56); J0.push(place!=="pits"&&R.shown[i]&&jointsOf(R.bones,i*NB*12,pbM,fgJ0)?toWorld(fgJ0,pbM,J):null); }
    const ex=VIEW.exit&&VIEW.exit.place, g=o.gate||(ex&&ex.gate?{x:ex.gate.x,z:ex.gate.z}:null); let rest=null;
    { const gr=place!=="pits"||!o.at?world&&world.props&&world.props.ground&&world.props.ground.exact:null; if(place==="exit"){ if(!gr) return false; const cx=(bk[0].x+bk[1].x)/2, cz=(bk[0].z+bk[1].z)/2; rest=findSpot(gr,cx,cz,fgOk,fgSpot,22); if(!rest) return false; rest={x:rest.x,z:rest.z}; } }   /* (after the flag too: beside the way home, never on it: the others still ride past) */
    if(place!=="exit"){ const gr=world&&world.props&&world.props.ground&&world.props.ground.exact; if(!gr) return false; const cx=o.at?o.at.x:(bk[0].x+bk[1].x)/2, cz=o.at?o.at.z:(bk[0].z+bk[1].z)/2, pg=place==="pits"&&!o.at&&g; rest=findSpot(gr,pg?g.x:cx,pg?g.z:cz,fgOk,fgSpot,place==="infield"?28:52);   /* (an infield fight is a walk of at most 16 m from where they got up: else there is none) */ if(!rest) return false; rest={x:rest.x,z:rest.z}; if(place==="pits"&&o.at){ bk[0].x=bk[1].x=o.at.x; bk[0].z=bk[1].z=o.at.z; } }
    FGT.begin({a:a,b:b,st:o.st||0,bikes:bk,J0:J0,gate:g,place:place,rest:rest,seed:o.seed==null?0.37:o.seed,course:o.course,rollEnd:place==="pits"?1.30:0}); ra.fx=true; rb.fx=true; V.fightFx(1); fgEvK=""; fgEv("start"); return true; }
  /* the lead: the crash replay after the flag first, whole; only then the fight (one called for while a replay runs or is still due waits for it: fgArm; once it is free the men are taken where they are, or, gone home already, beside the way out) */
  let fgArm=null; const fgWait=()=>CAMS.replaying()||!!(CAMS.replayDue&&CAMS.replayDue());
  V.fightNow=function(a,b,o){ o=o||{}; if(finished&&!o.now&&!FGT.on&&fgWait()){ if(!rs[a]||!rs[b]) return false; fgArm={a:a,b:b,o:o,w:0}; return true; } return fgGo(a,b,o); };
  function fgArmStep(dt){ if(!fgArm||FGT.on) return; fgArm.w+=Math.max(0,dt); if((fgWait()||VIEW.show&&fgArm.w<16)&&fgArm.w<45) return; const A=fgArm; fgArm=null; if(!fgGo(A.a,A.b,A.o)&&A.o.place!=="pits") fgGo(A.a,A.b,Object.assign({},A.o,{place:"pits"})); }
  /* the page waits for the fight before its ruling and its show (the solo page, the Party TV): a fight on, one waiting for the replay, or one the race's record still holds */
  V.fightBusy=function(){ if(FGT.on||fgArm) return true; if(!finished||fgDone||HOMES||!running||V.lost||!EXIT||!EXIT.on||!LIVE) return false; try{ const S0=lastRace&&lastRace.season?lastRace.season():null, Fm=MX.Fights, v=Fm&&S0&&Fm.on(S0)?Fm.view(S0,LIVE.G,false):null; return !!v&&v.at!=="infield"; }catch(e){ return false; } };
  /* the booth's fight lines at the fight's own moments (hooks.fightEv: the solo page and the Party TV pass them to the announcers: start, swing, security, apart, after) */
  function fgMiles(){ const P=FGT.plan(), t=FGT.T; if(!P) return; if(fgEvK.indexOf("swing")<0) for(const b of P.blows) if(b.land>0&&b.t+0.25<=t){ fgEv("swing"); break; } if(P.sec.length&&t>=P.sec[0].t-2.2) fgEv("security"); if(t>=P.tSep+0.3) fgEv("apart"); if(t>=P.tWalk+0.5) fgEv("after"); if(t>=P.tWalk+3.5) fgEv("eric"); }
  let fgEvK=""; function fgEv(ev){ if(fgEvK.indexOf(ev)>=0) return; fgEvK+=ev+","; try{ const S=FGT.scene, ra=S&&rs[S.a], rb=S&&rs[S.b]; if(hooks.fightEv&&ra&&rb) hooks.fightEv(ev,ra.seat,rb.seat); }catch(e){} }
  /* N4: a test call for the lead: V.fightDemo({a, b, course 0..5 (both, pulled, swing, clinch, takedown, short), seed 0..1, place "pits" | "infield" | "exit"}) starts a fight at once between two riders (default the first two) */
  V.fightDemo=function(o){ o=o||{}; return V.fightNow(o.a!=null?o.a:0,o.b!=null?o.b:1,{place:o.place||"pits",seed:o.seed==null?0.37:o.seed,course:o.course,at:o.at,gate:o.gate}); };
  /* N4: the men who fight have no running clock (fightclock.js: FIGHT in every timing); the two seats go to the page (and, when a phone draws, to the TV as one number in the engine state) */
  function fgClock(onNow){ const FC=MX.FightClock; let a=-1, b2=-1; if(onNow&&FGT.scene){ const ra=rs[FGT.scene.a], rb=rs[FGT.scene.b]; a=ra?ra.seat:-1; b2=rb?rb.seat:-1; } try{ if(FC) FC.set(a>=0||b2>=0?[a,b2]:null); }catch(e){} ENG.fight=FC?FC.code():0; }
  /* the crowd and the noise of a fight (r3d-crowd.js: the people nearest get up; mxsound.js: the bed of the crowd stays up and swells) */
  V.fightFx=function(on){ fgClock(on&&FGT.on); const m=on&&FGT.mid(), cf=world&&world.ctx&&world.ctx.fight; if(cf){ cf.on=!!m; if(m){ cf.x=m.x; cf.z=m.z; } } try{ if(MX.Engine&&MX.Engine.fight) MX.Engine.fight(on&&FGT.on?Math.min(1,0.5+0.1*FGT.T):0); }catch(e){} };
  VIEW.wake=on=>{ if(R&&R.grp) R.grp.visible=!on; if(on){ const was=running&&rollT<0; V.show(true); return !was; } if(finished&&running) V.show(false); return false; };   /* (the round's podium, r3d-podium.js: the picture runs while it stands, the race's riders are gone from the track (they stand on the stage), and it rests again after, unless a new race has begun) */
  let FIN=null; Object.defineProperty(VIEW,"show",{get:()=>!!(FIN&&FIN.on||DIR&&DIR.on||SHOW&&SHOW.on),enumerable:true}); Object.defineProperty(VIEW,"finale",{get:()=>!!(FIN&&FIN.takes()),enumerable:true}); Object.defineProperty(VIEW,"flagger",{get:()=>flagger,enumerable:true}); V.finish=()=>FIN?FIN.info():null;
  import("./r3d-finish.js").then(m=>{ FIN=m.createFinish({view:VIEW,cams:CAMS,scene:scene,tm:()=>LIVE&&LIVE.G.tm||null,walk:()=>LIVE?LIVE.walk:null,tau:pr=>tauPr(pr),key:()=>raceKey(),rc:()=>LIVE&&LIVE.G||null,race:()=>lastRace,season:()=>lastRace&&lastRace.season?lastRace.season():null,motion:motion,onShot:n=>{ if(hooks.finShot) setTimeout(()=>{ try{ hooks.finShot(n); }catch(e){} },0); }}); if(C&&R) FIN.reset(); },()=>{});
  let DIR=null; Object.defineProperty(VIEW,"dir",{get:()=>DIR,enumerable:true}); V.dirInfo=()=>DIR?{on:DIR.on,log:DIR.log(),cuts:DIR.cuts(),home:DIR.arrivals()}:null; import("./r3d-director.js").then(m=>{ DIR=m.createDirector({view:VIEW,cams:CAMS,tm:()=>LIVE&&LIVE.G.tm||null,season:()=>lastRace&&lastRace.season?lastRace.season():null}); },()=>{});   /* number 38: the TV director */
  // [/hook:finish]
  // [hook:clip]
  /* number 14 (the post-race show): V.clip(spec) plays any piece of the race AGAIN from the model's own clock and a new camera (r3d-show.js); V.clipStop() ends it at once; V.seen() what the live picture showed (who was in the frame, 10 times a second);
     V.clipInfo() where it is. While it runs the view's clock is the clip's (the game's own clock is still asked every frame and goes on as it did), nothing is told to the announcers or the replay ring, and when it ends every rider is placed where the game's clock has him. */
  let SHOW=null; Object.defineProperty(VIEW,"clip",{get:()=>!!(SHOW&&SHOW.on),enumerable:true});
  import("./r3d-show.js").then(m=>{ SHOW=m.createShow({view:VIEW,cams:CAMS,tm:()=>LIVE&&LIVE.G.tm||null,tm0:()=>{ const G=liveG(); return G&&G.tm||null; },cast:G=>castOf(G),seek:(on,G,sp)=>clipSeek(on,G,sp),fits:G=>clipFits(G),start:(sp,ms)=>startSoon(sp,ms),motion:motion,now:()=>now(),fin:()=>FIN,where:(seat,ct,G)=>{ if(!LIVE||!C) return null; try{ const pr=(G?walkOf(G):(clipSv?clipSv.live:LIVE).walk).at(seat,ct); if(pr==null||!isFinite(pr)) return null; return {D:MX.Course.dOfT(C,tauPr(pr,G||liveG())),pr:pr}; }catch(e){ return null; } }}); },()=>{});
  V.clip=function(spec){ if(!SHOW||V.lost||!C||!R||!LIVE||V.disposed) return Promise.resolve(false); try{ castSay(spec); return SHOW.clip(spec||{}); }catch(e){ try{ console.warn("mxwar: the clip",e); }catch(x){} return Promise.resolve(false); } };
  /* number 14 (the pre-race show's pictures, r3d-preshow.js): V.pre(spec) -> promise, V.preStop(), V.preInfo(); and V.photo() a still of the picture for the look back */
  let PRES=null; import("./r3d-preshow.js").then(m=>{ PRES=m.createPreshow({view:VIEW,cams:CAMS,motion:motion,now:()=>now()}); },()=>{});
  V.pre=function(spec){ if(!PRES||V.lost||!C||!R||V.disposed) return Promise.resolve(false); try{ return PRES.pre(spec||{}); }catch(e){ try{ console.warn("mxwar: the pre show",e); }catch(x){} return Promise.resolve(false); } };
  V.preStop=function(){ return PRES?PRES.stop("stop"):false; }; V.preInfo=()=>PRES?PRES.info():null; V.preDbg=()=>PRES&&PRES.dbg?PRES.dbg():null;
  const PH={want:null,cv:null,busy:false};
  V.photo=function(opt){ opt=opt||{}; if(V.lost||!C||PH.busy||PH.want) return Promise.resolve(null); return new Promise(res=>{ PH.want={res:res,w:clamp(+opt.w||640,160,1280),h:clamp(+opt.h||360,90,720),q:clamp(+opt.q||0.62,0.3,0.9)}; setTimeout(()=>{ if(PH.want&&PH.want.res===res){ PH.want=null; res(null); } },1500); }); };
  function photoTake(){ const w=PH.want; PH.want=null; if(!w) return; try{ const cv=PH.cv||(PH.cv=document.createElement("canvas")), src=renderer.domElement, sa=src.width/src.height, da=w.w/w.h; let sx=0,sy=0,sw=src.width,sh=src.height; if(sa>da){ sw=src.height*da; sx=(src.width-sw)/2; } else { sh=src.width/da; sy=(src.height-sh)/2; } const kk=Math.min(1,sw/w.w); cv.width=Math.max(16,Math.round(w.w*kk)); cv.height=Math.max(9,Math.round(w.h*kk)); const g=cv.getContext("2d"); g.drawImage(src,sx,sy,sw,sh,0,0,cv.width,cv.height);   /* (never larger than the picture drawn: a still is as sharp as the screen, never a blown-up small one) */ PH.busy=true;
      cv.toBlob(b=>{ if(!b){ PH.busy=false; w.res(null); return; } const fr=new FileReader(); fr.onload=()=>{ PH.busy=false; w.res(String(fr.result)); }; fr.onerror=()=>{ PH.busy=false; w.res(null); }; fr.readAsDataURL(b); },"image/jpeg",w.q); }catch(e){ PH.busy=false; w.res(null); } }
  V.clipStop=function(){ return SHOW?SHOW.stop("stop"):false; }; V.clipPrep=function(sp){ try{ castSay(sp); const ok=SHOW?SHOW.prep(sp||{}):false; if(ok&&sp&&sp.G) castSoon(sp.G); return ok; }catch(e){ return false; } }; V.clipKey=function(sp){ try{ return SHOW?SHOW.key(sp):""; }catch(e){ return ""; } }; V.clipTake=function(sp){ if(!SHOW||V.lost||!C||!R||!LIVE||V.disposed) return Promise.resolve(false); try{ castSay(sp); return SHOW.take(sp||{}); }catch(e){ return Promise.resolve(false); } }; V.clipCan=function(G,cast){ try{ if(cast) castSay({G:G,cast:cast}); return !!(SHOW&&clipFits(G)); }catch(e){ return false; } }; V.castInfo=()=>({ms:castMs,made:castN,on:!!HOMES,spare:!!CAST,n:N}); V.clipReady=function(sp){ try{ return SHOW?SHOW.ready(sp||{}):true; }catch(e){ return true; } };   /* (the next clip's lens is searched while another plays) */ V.clipInfo=()=>SHOW?SHOW.info():null; V.seen=()=>SHOW?SHOW.seen:null; V.clipLog=c=>SHOW&&SHOW.log?SHOW.log(c):[]; V.clipPlan=sp=>{ try{ return SHOW&&SHOW.plan?SHOW.plan(sp||{}):null; }catch(e){ return null; } }; V.preLog=c=>PRES&&PRES.log?PRES.log(c):[];   /* (E2: what the shows' cameras showed, for a test; a plan made without playing it) */
  // [/hook:clip]
  // [hook:exit]
  /* number 13 (after the race the riders ride home and leave the track): r3d-exit.js, loaded by itself; without it they roll on as they always did. VIEW.exit = {place, on, st(i): 0 racing, 1 rolling home on the track, 2 on the way out, 3 gone; u(i): seconds since
     his flag; m(i): metres on the way out; next(): who is at the gate next, -1 nobody} for the cameras and the marshal. V.exit() -> where everybody is (the tests). r.ex on a rider = the same st: his place and speed come from there, not from the race's clock */
  let EXIT=null, rollT=-1; const EX0={place:null,on:false,st:()=>0,u:()=>0,m:()=>0,next:()=>-1}; Object.defineProperty(VIEW,"exit",{get:()=>EXIT?EXIT.api:EX0,enumerable:true}); V.exit=()=>EXIT?EXIT.info():null;
  import("./r3d-exit.js").then(m=>{ EXIT=m.createExit({view:VIEW,fin:()=>FIN,tm:()=>LIVE&&LIVE.G.tm||null,key:()=>raceKey(),motion:motion}); if(C&&R) EXIT.reset(); },()=>{});
  // [/hook:exit]

  /* ---------------- the per-rider state the modules read every frame (CONTRACT.md "Per-rider state"): one object per rider, refilled in
     rider() / crashPose(); read-only for everyone but the zones marked [hook:...] below ---------------- */
  let RST=[], LU=null, PUFFK=0.55; const RG_K=[1,2,40,41,42,43];   /* number 10: rough.js gesture 0..5 -> r3d-rider-pose.js gesture(): arm up (a wave), the fist shaken, a tap on the helmet, the head shaken, a point, the middle finger */
  function newState(k,r0){ return {i:k,seat:r0.s,me:!!r0.me,red:!!r0.red,visible:true,
    x:0,y:0,z:0,th:0,yaw:0,pitch:0,lean:0, v:0,acc:0,throttle:0,slip:0,roost:0, lat:0,s:0,D:0,onStart:true,k:0,tag:"",sand:0,gate:false,
    air:false,landed:false,impact:0,hAir:0,gF:0,gR:0,tF:0,tR:0,gy:0, compF:0,compR:0,spinF:0,spinR:0, stand:0,dab:0,crouch:0, rev:0, gl:0, whoop:0, mud:0, crash:null,body:null,limbs:null}; }
  function openLane(ia,ib,cur,blk){ let best=cur, bs=-1e9; for(let x=ia;x<=ib+1e-6;x+=0.15){ let dm=1e9; for(let q=0;q<blk.length;q++){ const d=Math.abs(x-blk[q][2]); if(d<dm) dm=d; } const sc=Math.min(dm,2.2)-0.1*Math.abs(x-cur); if(sc>bs){ bs=sc; best=x; } } return best; }
  /* a fallen rider's state: the bike where it lies (bx, by, bz, heading bth), the rider's hip where he is (hx, hy, hz) */
  function crashState(i,c,t,bx,by,bz,bth,hx,hy,hz,L,q){
    const st=RST[i]; st.visible=true; st.x=bx; st.y=by; st.z=bz; st.th=bth; st.yaw=-bth; st.pitch=0; st.lean=0; st.v=0; st.acc=0; st.throttle=0; st.slip=0; st.roost=0;
    st.air=false; st.landed=false; st.impact=0; st.gate=false; st.hAir=0; st.whoop=0; st.gy=by; st.crash={kind:c.kind,ck:c.ck||null,t:t,hx:hx,hy:hy,hz:hz,kick:L&&L.kick||null,kn:q&&q.kn||0,kbl:q&&q.kbl||0,ks:q&&q.ks||0}; { const e=BM.elements, k=st.crash; k.fx=e[0]; k.fz=e[2]; k.ux=e[4]; k.uz=e[6]; }   /* (brief 93: which way the bike lies, along it and up it, for the blocks beside the track: r3d-props.js) */
    if(st.fallC!==c){ st.fallC=c; st.mud=Math.max(Math.min(1,(st.mud||0)+0.35),0.6); }   /* (number 30k: every fall puts him and his bike in the dirt: at least 0.6 of the mud scale, and he keeps it) */
    if(!st.fallen){ st.fallen=true; st.lens=Math.min(1,(st.lens||0)+0.5); if(R&&R.lens) R.lens[i]=st.lens; }   /* (brief 82: a fall puts half a lens of dirt on his goggles, once) */
    st.toOK=false; st.toHold=false;
  }

  /* ---------------- the round -> the course and the world (built once per layout) ---------------- */
  /* number 20: the memory of the ruts is part of what a world is made of (the TV tier's mesh carries it); o.ruts "off" builds the old fixed ruts */
  const rutKey=o=>{ const w=!(o&&o.ruts==="off"); setRutsWanted(w); return "|ru"+(w?1:0); };
  /* the picked layout, in the size of its time (r3d-olddays.js; a copy: the layouts file caches what it picks); keep = look at the era only (the next race's key), do not set it */
  function pickOf(o,keep){ const pk=MX.Layouts.pick(o.series,o.year,o.round,o.cal||{},null,o.rl); if(!keep) setEra(o.year); const L=startRoad(oldLayout(pk.layout,o.year)); return L===pk.layout?pk:Object.assign({},pk,{layout:L}); }
  const eraKey=o=>OLD.era(o.year).old?"|e"+(o.year|0):"";
  function setEra(y){ const E=OLD.era(y); OLD.set(y); BIKE.TRAVEL=E.old?E.travel:0.30; BIKE.SAG=E.old?E.sag:0.10; if(E.twin){ BIKE.SHOCK_TOP.set(-0.52,0.93,0); BIKE.SHOCK_BOT.set(-0.80,0.47,0); BIKE.SHOCK_STROKE=0.08; } else { BIKE.SHOCK_TOP.set(-0.25,0.84,0); BIKE.SHOCK_BOT.set(-0.20,0.352,0); BIKE.SHOCK_STROKE=0.11; } shockPlace(y,BIKE); }
  const rowOf=(r,k)=>({s:r.s!=null?r.s:k,color:r.color,accent:r.accent,num:r.num,name:r.name,dev:r.dev||null,red:!!r.red,me:!!r.me});
  function mkRigs(){ return list.map((r,k)=>({k:k,seat:r.s,g:0,tg:null,boot:null,lat:gridLat(k),latT:gridLat(k),bias:(((k*7919)%11)/10-0.5)*0.7,D:-gridBack(k),Dp:-gridBack(k),s:0,onStart:true,v:0,vp:0,
      F:{y:0,v:0},Rr:{y:0,v:0},stand:0,lean:0,dab:0,spinF:0,spinR:0,gone:false,crash:null,crashPlan:null,air:false,init:false,lapN:1,
      Dl:-gridBack(k),P:-gridBack(k),sb:0,sbv:0,vl:0,al:0,alF:0,psi:0,psiHold:0,sd:{},jF:null,jR:null,jDone:null,czone:0,rem:false})); }
  V.setRace=function(o){
    castStop("race"); FLY.stop("race"); QUAL.payOwed();   /* (a step down that waited for this race: its world is built for the lower tier) */
    try{ if(INTV&&INTV.on) V.interviewStop(); }catch(e){}   /* (a new race ends the last one's interview: one the pre-race show began, then the race was simulated, still stood on its stage with a man of the old field: the new race's first frame threw and the 3D view was given up) */
    // [hook:perf]
    lastRace=o; fgT0=-1; fgDone=false; fgA=0; fgArm=null; FGT.reset(); FGP.reset(null); fgClock(false); rs.forEach(r=>{ r.fx=false; }); raceGen++; warmPending=true; drawHold=holdWanted(); warmHold=null;
    const lo=motion()!=="full"; if(lo!==LO){ LO=lo; worldKey=""; LOOK.setShadows(QUAL.shadowsWanted(LO)); if(typeof driveLook==="function") driveLook(); }   /* Reduce effects changed: the next race is built simpler (or richer), the shadows follow */
    // [/hook:perf]
    const pick=pickOf(o);   /* (o.rl: a race with real lap times rides the course that needs them, layouts.js; pickOf: the old seasons' own track and bike, r3d-olddays.js) */
    // [hook:perf]
    const key=pick.layout.id+"|"+(pick.look.around)+(pick.look.vk||"")+moodKey(pick.look)+"|"+(LO?"lo":"hi")+"|"+QUAL.buildKey(LO)+rutKey(o)+eraKey(o);   /* what makes a world new: the layout, its look, Reduce effects, the round's lap time, the quality tier's build flags */
    // [/hook:perf]
    if(key!==worldKey){
      letGo();   /* (the old riders, particles and gate are let go before the new world is built) */
      if(world){ disposeTree(world.root); scene.remove(world.root); }
      C=courseOf(pick.layout,o.lapT); look=pick.look; worldKey=key;
      /* the round's real average lap (the timing research), when it differs: the speeds tuned to it, within believable bounds */
      if(o.lapT>0&&Math.abs(C.Tlap/o.lapT-1)>0.04){ const want=clamp(o.lapT,C.Tlap*FIT_LO,C.Tlap*FIT_HI); C=courseOf(Object.assign({},pick.layout,{vavg:C.L/want}),o.lapT); }
      // [hook:perf]
      crispBegin(QUAL.options(LO),renderer); world=buildWorld(C,look,QUAL.options(LO)); scene.add(world.root); builtTier=QUAL.buildKey(LO); QUAL.fitTextures(world.root);   /* the quality options (r3d-quality.js); canvas textures over the tier's size are shrunk */
      // [/hook:perf]
      // [hook:cams]
      CAMS.buildGrid();   /* the grid of the dirt's heights: no camera ever sits inside a jump */
      // [/hook:cams]
      LOOK.apply(C,look,world,{lo:LO,tv:tv(),deferEnv:drawHold});   /* the venue's lights, exposure, sun disc, fog, environment map and the look's quality tier (r3d-look.js); deferEnv: the stadium's environment capture waits for the warm (the warm hold) */
      // [hook:stadium]
      const flo=!!QUAL.options(LO).lo;   /* the simple world (FIRE TV, Reduce effects): coarser flagger figures */
      flagger=flaggerBuild(flagT("white"),{lo:flo}); flagger.grp.position.copy(world.fin.flagAt).add(v3.set(0,-0.02,0)); flagger.grp.rotation.y=-world.fin.th+(world.fin.side>0?PI:0); world.root.add(flagger.grp);
      marshal=flaggerBuild(flagT("yellow"),{marshal:true,lo:flo}); marshal.grp.visible=false; world.root.add(marshal.grp);
      // [/hook:stadium]
    } else if(o.lapT>0&&C&&Math.abs(C.Tlap/o.lapT-1)>0.04){
      /* both classes of a day ride ONE world (no lap time in its key): the same layout with the speeds tuned to this class's lap, the world and its picture stay */
      let C3=courseOf(pick.layout,o.lapT); if(Math.abs(C3.Tlap/o.lapT-1)>0.04){ const want=clamp(o.lapT,C3.Tlap*FIT_LO,C3.Tlap*FIT_HI); C3=courseOf(Object.assign({},pick.layout,{vavg:C3.L/want}),o.lapT); } C=C3;
    }
    MX.Course.road(C,slOn());   /* (the same race built anew, e.g. for another picture quality; a new race: setModel, right after this) */
    V.layout=pick; V.courseInfo={id:C.id,L:+C.L.toFixed(1),Tlap:+C.Tlap.toFixed(1),D1:+C.D1.toFixed(1),T1:+C.T1.toFixed(1),kind:C.kind,shared:pick.shared,name:pick.layout.name};
    if(R){ disposeTree(R.grp); scene.remove(R.grp); }
    // [hook:fx]
    if(FX){ if(FX.dispose) FX.dispose(); disposeTree(FX.group); scene.remove(FX.group); }
    // [/hook:fx]
    list=o.riders.map(rowOf);
    HOME.set(look,list);   /* (number 29: a rider at home) */
    N=list.length; meSeats=list.filter(r=>r.me).map(r=>r.s); redSeat=(list.find(r=>r.red)||{s:-1}).s;
    bikeEngines(o); R=createRiders(list,Object.assign({year:o.year,ser:o.series},QUAL.options(LO))); scene.add(R.grp); LOOK.upgrade(R.grp); LOOK.receive(R.grp);   /* physically based stand-ins for Phong parts; the body parts receive the key's shadow (r3d-look.js) */
    // [hook:fx]
    FX=createFx(Object.assign({C:C,look:look,cam:cam},QUAL.options(LO))); scene.add(FX.group);   /* the roost and dust particles: a new system for every race (r3d-fx.js) */
    // [/hook:fx]
    if(world.props){ world.props.reset(); world.props.onHit=FX.knock||null; } if(world.crew) world.crew.reset(); if(world.ctx&&world.ctx.room) world.ctx.room.clear();   /* brief 93: a new race: every block back in its row; a knock throws up dirt (r3d-fx.js) */
    if(gate){ world.root.remove(gate.grp); disposeTree(gate.grp); }
    gate=gateBuild(C,look,N,o.year); world.root.add(gate.grp); try{ const sm=world.dirt&&world.dirt.startMat; if(sm&&sm.userData.gate) sm.userData.gate(C,N,o.year,gate); }catch(e){} PUFFK=o.year>0&&o.year<2003?1.0:0.55;
    // [hook:motion]
    gridBuild();   /* the start grid: fixed slots in staggered rows inside the start's width (gridLat / gridBack) */
    rs=mkRigs();
    // [/hook:motion]
    RST=list.map((r0,k)=>newState(k,r0)); LU=createLineup(N); LU.reset(o.key||C&&C.name||"",o.year,(gate&&gate.gw||0)/2+2.5);
    lenLaps=o.len||30; lapNo=1; T=0; holdInfo=null; flag=null; yellow=null; lapPlan=null; finished=false; show=null; lappedK=[]; shownHs=false; FALLS=[];
    // [hook:dirt]
    if(world.dirt&&world.dirt.setNight) world.dirt.setNight(nightOf(o));   /* the night's wear: this race's place in the round's program (r3d-track.js nightFrame) */
    // [/hook:dirt]
    // [hook:cams]
    CAMS.reset(); if(FIN) FIN.reset(); if(EXIT) EXIT.reset(); rollT=-1;
    // [/hook:cams]
    // [hook:stadium]
    if(world.ctx.screen) world.ctx.screen(0,lenLaps,null);
    // [/hook:stadium]
    gate.set(0); gate.drop=0; gate.dropT=-1; V.setFlag(null); marshal.grp.visible=false;
    mode="gate"; revOn=false; CAMS.setShot({type:"gate",subj:-1,pri:0,min:1e9,max:1e9});   /* (brief 91: a race left in the middle of its revs does not leave them on for the next gate) */
    V.resize(); renderOnce();
    // [hook:perf]
    if(drawHold){ const g=raceGen; setTimeout(()=>{ if(drawHold&&!warmHold&&g===raceGen) releaseHold(); },0); }   /* (nobody called V.warm() in the same task: draw as before) */
    // [/hook:perf]
    return V.courseInfo;
  };
  // [hook:dirt]
  /* THE NIGHT'S WEAR (2026-10-19, the CEO: "the ruts get deeper as the night goes on. So for the heat races ... the track should be perfect, but the ruts get deeper and deeper as the
     night goes on, just like actual motocross physics"): the dirt wears race by race through the round's program and lap by lap inside a race (r3d-track.js nightFrame). The game
     passes V.setRace({..., night: {k, lens}}): k = this race's index in the round's program (0 = the first heat), lens = every race's laps in the program's order (G.round.races[i].len;
     G.rkey picks k); or {base, total} in laps. Without it the race is taken as the night's last (a Main after as many laps of racing as it has itself). The same numbers on every
     screen (Party Mode too): the dirt is a function of the round, the race and the leader's laps. V.setNight(night) sets it for the race on show (a test, a restored race);
     V.night() -> {base, total, len, p, m, wN} (p = the night's progress, m = the ruts' depth: 1 = milestone 2's). */
  function nightOf(o){ const len=Math.max(1,(o&&o.len)||lenLaps||1), n=o&&o.night;
    if(n&&Array.isArray(n.lens)&&n.lens.length){ const L2=n.lens.map(x=>Math.max(0,+x||0)), k=clamp(Math.round(+n.k||0),0,L2.length-1), base=L2.slice(0,k).reduce((a,b)=>a+b,0), total=L2.reduce((a,b)=>a+b,0);
      return {base:base,total:Math.max(total,base+(L2[k]||len)),len:L2[k]||len}; }
    if(n&&+n.total>0) return {base:Math.max(0,+n.base||0),total:+n.total,len:Math.max(1,+n.len||len)};
    return {base:len,total:2*len,len:len}; }
  V.setNight=function(n){ if(!world||!world.dirt||!world.dirt.setNight) return null; world.dirt.setNight(nightOf({night:n,len:lenLaps})); renderOnce(); return V.night(); };
  V.night=function(){ const N=world&&world.dirt&&world.dirt.night; return N?{base:N.base,total:N.total,len:N.len,p:+(N.p||0).toFixed(4),m:+(N.m||0).toFixed(4),wN:+(N.wN||0).toFixed(4)}:null; };
  // [/hook:dirt]
  // [hook:motion]
  /* THE START GRID (the motion specialist, milestone 2). The old grid put 22 riders in ONE row of 0.9 m slots on a gate wider than the start
     (19.8 m on a 17 m start): the outer slots were clamped onto each other (riders 17, 19, 21 stood in one spot) and slotOf() sent rider 21 to
     rider 19's slot. Now: fixed slots in staggered rows (one row up to 11 riders; 22 = two rows of 11), the slots spread evenly inside the start's
     usable width (half width - 0.55 m), the second row 2.3 m behind the first and offset half a pitch (it launches through the gaps), the middle
     slots first (k = 0 in the middle, then alternating outward). gridLat(k) = the slot's lateral offset (+ right), gridBack(k) = metres behind
     the front row. */
  let GRID=null;
  function gridBuild(){
    let hwG=8; try{ hwG=(C.S&&C.S.n?MX.Course.startFrame(C,C.gateAt||2,{}):MX.Course.frame(C,C.join+(C.gateAt||0),{})).hw; }catch(e){}
    /* brief 91 (the CEO: "all riders lined up equally on the gate"): ONE row, the same distance back, the same heading, every front wheel on the gate line, the same pitch between neighbours (about 1 m; the
       start is widened in layouts.js / course.js oneRow to hold the whole field: 22 in a stadium, 40 outdoors) */
    const Gr=MX.Course.gateRows(N,hwG), use=Gr.use, rows=Gr.rows, per=Gr.per, P=Gr.P, lat=[], back=[];   /* (two rows: only the 40 riders of a Triple Crown night's qualifying race; the first gate picks in front, the others right behind them) */
    for(let r=0;r<rows;r++){ const c=r<rows-1?per:N-per*(rows-1), sl=[]; for(let j=0;j<c;j++) sl.push((j-(c-1)/2)*P); sl.sort((a,b)=>(Math.abs(a)-Math.abs(b))||(b-a));   /* the middle slots first, then alternating outward (an even field has no slot in the exact middle) */
      for(let j=0;j<c;j++){ lat.push(sl[j]); back.push(r*Gr.back); } }
    GRID={lat:lat,back:back,hwG:hwG,use:use,rows:rows,P:P,rank:[]}; gridRank(); lgBuild();
  }
  /* brief 91 (the CEO, 2026-12-20: "the riders are riding through the dirt"): THE DIRT OF THE START ROAD. Where the start runs over a lane of the lap one sees the LAP's dirt (the start's own strip lies 14 cm under it there,
     r3d-track.js startMesh), but the wheels stood on the strip's flat height: where a real lap is banked (Hangtown, Southwick, Unadilla: up to 1.3 m across the lane) or has a jump beside the road, the riders were in the dirt up to
     the chest, in the gaps above it. LG = the lap's dirt round the start road, a grid of LGC m made once per course: y = the height of the row of the lap nearest to the point (the higher one where two lanes cross), w = how much it counts
     (1 on a lane, falling off beside it as the drawn dirt does). lgAt = the height one sees; more than 2.2 m up is the deck of a bridge: he rides under it. lo / hi (stadiums) = how far out a rider's line may go at every metre, clear of a jump's side
     that reaches into the road (over 0.35 m high): the lanes close in 5 m before it for every metre of it */
  let LG=null; const LGC=0.5;
  function lgBuild(){ if(LG&&LG.C===C) return; LG=null; const S=C&&C.S, Co=MX.Course; if(!S||!S.n) return;
    let x0=1e9, x1=-1e9, z0=1e9, z1=-1e9; for(let i=0;i<S.n;i++){ const h=S.hw[i]+2; if(S.x[i]-h<x0) x0=S.x[i]-h; if(S.x[i]+h>x1) x1=S.x[i]+h; if(S.z[i]-h<z0) z0=S.z[i]-h; if(S.z[i]+h>z1) z1=S.z[i]+h; }
    const nx=Math.ceil((x1-x0)/LGC)+2, nz=Math.ceil((z1-z0)/LGC)+2, st=Math.max(1,Math.round(2/S.ds)), y=new Float32Array(nx*nz).fill(-1e6), q=new Float32Array(nx*nz).fill(9), w=new Float32Array(nx*nz), sh=C.kind==="outdoor"?2.5:1;   /* (sh: a banked lane outdoors falls off over 2.5 m beside it: a wheel climbs it, it never steps up) */
    for(let i=0;i<C.N;i++){ const cx=C.x[i], cz=C.z[i], hw=C.hw[i]; if(cx+hw<x0||cx-hw>x1||cz+hw<z0||cz-hw>z1) continue;
      let bj=-1, bd=0; for(let j=0;j<S.n;j+=st){ const dx=cx-S.x[j], dz=cz-S.z[j], d=Math.sqrt(dx*dx+dz*dz)-S.hw[j]-hw-sh-0.5; if(d<bd){ bd=d; bj=j; } } if(bj<0) continue;
      const th=C.th[i], sn=Math.sin(th), cs=Math.cos(th), s=i*C.ds, ys=S.y[bj]||0;
      for(let la=-hw-sh;la<=hw+sh+0.001;la+=0.25){ const o=Math.abs(la)-hw; let g=Co.ground(C,s,o>0?hw*Math.sign(la):la); const wt=o>0?1-sstep(0,sh,o):1; if(o>0&&g>ys+2.2) continue;
        const fx=(cx-sn*la-x0)/LGC, fz=(cz+cs*la-z0)/LGC, ix=Math.floor(fx), iz=Math.floor(fz); if(ix<0||iz<0||ix>=nx||iz>=nz) continue; const k=iz*nx+ix, d2=(fx-ix-0.5)*(fx-ix-0.5)+(fz-iz-0.5)*(fz-iz-0.5);
        if(wt>w[k]+0.02||(wt>w[k]-0.02&&(g>y[k]+0.4||(g>y[k]-0.4&&d2<q[k])))){ y[k]=g; w[k]=wt; q[k]=d2; } } }
    /* (on the outside of a tight turn the rows of the lap stand further apart than the cells: the holes take the mean of the cells round them) */
    for(let p=0;p<2;p++){ q.set(y); for(let iz=1;iz<nz-1;iz++) for(let ix=1;ix<nx-1;ix++){ const k=iz*nx+ix; if(q[k]>-1e5) continue; let n=0, m=0, u=0; for(let a=-1;a<=1;a++) for(let b=-1;b<=1;b++){ const h=q[k+a*nx+b]; if(h>-1e5){ n++; m+=h; u+=w[k+a*nx+b]; } } if(n>=4){ y[k]=m/n; w[k]=u/n; } } }
    LG={C:C,x0:x0,z0:z0,nx:nx,nz:nz,y:y,w:w,lo:null,hi:null};
    if(C.kind==="outdoor") return;
    const n=Math.ceil(C.Ls)+1, lo=new Float32Array(n), hi=new Float32Array(n), o={}, E=[lo,hi], W=new Float32Array(n);
    for(let d=0;d<n;d++){ const f=Co.startFrame(C,Math.min(d,C.Ls-0.3),o), hw=Math.max(1,f.hw-0.55), y0=(f.y||0)+0.02; W[d]=hw;
      for(let e=0;e<2;e++){ const sg=e?1:-1; let lim=99, last=hw; for(let w=hw;w>=0.8&&last-w<1.3;w-=0.25){ if(lgAt(f.x-Math.sin(f.th)*w*sg,f.z+Math.cos(f.th)*w*sg,y0)-y0>0.35){ lim=w-0.45; last=w; } } E[e][d]=lim; } }
    for(let d=0;d<n;d++) if(lo[d]<0.8&&hi[d]<0.8) W[d]=-W[d]; for(let d=0;d<n;d++) if(W[d]<0){ W[d]=-W[d]; for(let k=Math.max(0,d-8);k<=Math.min(n-1,d+8);k++) lo[k]=hi[k]=99; }   /* (N1: a jump of the lap that lies right across the start road, Daytona, Salt Lake City: there is no way round it, everybody rides over it. All 22 were squeezed into the 3 m in its middle, 25 m from the gate) */
    for(let e=0;e<2;e++){ const a=E[e]; for(let d=n-2;d>=0;d--) a[d]=Math.min(a[d],a[d+1]+0.2); for(let d=1;d<n;d++) a[d]=Math.min(a[d],a[d-1]+0.35); }
    for(let d=0;d<n;d++){ let a=Math.min(W[d],lo[d]), b=Math.min(W[d],hi[d]); const need=Math.min(3.2,2*W[d]); if(a+b<need){ const k=(need-a-b)/2; a+=k; b+=k; } lo[d]=-Math.min(W[d],a); hi[d]=Math.min(W[d],b); }
    LG.lo=lo; LG.hi=hi; }
  function lgAt(px,pz,y0){ const L=LG, fx=(px-L.x0)/LGC-0.5, fz=(pz-L.z0)/LGC-0.5, ix=Math.floor(fx), iz=Math.floor(fz); if(ix<0||iz<0||ix>=L.nx-1||iz>=L.nz-1) return y0;
    const u=fx-ix, v=fz-iz, k=iz*L.nx+ix; let w=0, g=0, m=0; for(let q=0;q<4;q++){ const j=k+(q&1)+(q>1?L.nx:0), h=L.y[j]; if(h<-1e5||h>y0+2.2) continue; const c=(q&1?u:1-u)*(q>1?v:1-v); w+=c; g+=c*h; m+=c*L.w[j]; }
    if(w<0.02) return y0; g/=w; if(g<y0-0.16) g=y0-0.16; return y0+(g-y0)*m; }
  function gridRank(){ GRID.lat.map((l,k)=>[l,k]).sort((x,y)=>(x[0]-y[0])||(x[1]-y[1])).forEach((v,j)=>{ GRID.rank[v[1]]=j; }); }   /* each slot's place across the track, left to right */
  /* two rows on the gate (gateRows): the front row are the riders who get away first, in the race's own start order (a race not yet dropped: looked up once on a copy of it, a few ms; the race itself is not touched), so nobody in the
     second row has to come through the first and the picture and the timing table agree from the drop. Inside the front row they stand by their gate picks (as in every other race: the start order across it is a mixed one); behind each
     of them stands somebody who gets away at least a dozen places after him, so the second row never closes up on the first */
  function rowsByStart(G0,on){ if(!GRID||GRID.rows<2||!(on||slOn())) return; let o=null;   /* (on: G0 has the gate start, when it is not the race on the track yet) */
    try{ let g=G0; if(!(g.tm.start&&g.tm.start.ord)){ g=JSON.parse(JSON.stringify(G0)); MX.Race.apply(g,{t:"drop"}); let n=0; while(!(g.tm.start&&g.tm.start.ord)&&n++<40) MX.Race.step(g); } o=g.tm.start&&g.tm.start.ord; }catch(e){ o=null; }
    if(!o||o.length!==N) return; const lat=GRID.lat.slice(), back=GRID.back.slice().sort((a,b)=>a-b), per=GRID.back.filter(b=>!b).length;
    if(per<1) return; const sl=lat.filter((l,k)=>!GRID.back[k]).sort((a,b)=>(Math.abs(a)-Math.abs(b))||(b-a)), at=[]; o.slice(0,per).sort((a,b)=>a-b).forEach((st,q)=>{ at[o.indexOf(st)]=sl[q]; });
    o.forEach((st,j)=>{ const r=rs.find(x=>x.seat===st); if(!r) return; GRID.lat[r.k]=at[(j%per+7*Math.floor(j/per))%per]; GRID.back[r.k]=back[j]; r.lat=r.latT=GRID.lat[r.k]; r.D=r.Dp=r.Dl=r.P=-GRID.back[r.k]; });
    gridRank(); }
  function gridLat(k){ return GRID&&GRID.lat[k]!=null?GRID.lat[k]:0; }
  /* level riders: the one ahead in the cards' order of this lap (V.lap) goes first; before any cards, the logical distance, then the grid */
  function rightOf(o,r){ const a=o.cr!=null?o.cr:1e3, b=r.cr!=null?r.cr:1e3; if(a!==b) return a<b; return o.Dl>r.Dl||(o.Dl===r.Dl&&o.k<r.k); }
  function gridBack(k){ return GRID&&GRID.back[k]!=null?GRID.back[k]:0; }
  /* which side of rider o rider r keeps (+1 = his right): the side he is on (natural hysteresis); right behind him, the side he chose for this
     pass while it lasts (1.6 s memory), else toward his own line, else toward the room */
  function sideOf(r,o,target,ia,ib){
    const dl=r.lat-o.lat, m=r.sd||(r.sd={}), rec=m[o.k];
    if(Math.abs(dl)>0.3){ const s=dl>0?1:-1; m[o.k]={s:s,T:T}; return s; }
    if(rec&&T-rec.T<1.6){ rec.T=T; return rec.s; }
    const s=Math.abs(target-o.lat)>0.25?(target>o.lat?1:-1):((ib-o.lat)>=(o.lat-ia)?1:-1);
    m[o.k]={s:s,T:T}; return s;
  }
  /* [start-lanes] */
  /* brief 91: THE LANES OF THE START (a race with the gate start, tm.lc). Everybody leaves the gate at the same moment, so the whole field is side by side for the first seconds while the start narrows from the gate's
     width to the track's. Every rider keeps his own lane, squeezed evenly with the road (it was clamped at the edges: half the field aimed at the same metre and braked for each other at up to 2 g on the open straight);
     two riders who will be level when they get there (SLT s ahead) ease apart to SLW m, both of them (the better placed one less: SLP of the way), long before they meet; nobody crosses a rider he is level with.
     e = the metres from the gate where the brakes for turn 1 begin; l = where the start has narrowed to its last width (10 to 45 m further on a real start road): the lanes go on to l, then the racing line takes over
     within SLO m. (They ended at e: on the piece between, the road went on closing in on riders who had no lane any more: the ones squeezed out dropped back 2 to 3 m, four or five places off the timing table.)
     Arrays made once per course, nothing per frame */
  let SLN=null; const SLT=0.9, SLH=0.5, SLW=0.98, SLP=0.35, SLO=40, slF={};
  function slOn(){ return !!(LIVE&&LIVE.G&&LIVE.G.tm&&LIVE.G.tm.lc); }
  function slInit(){ const th=clamp(MX.Course.tOfD(C,C.hsD),0.05*C.T1,0.6*C.T1); let e=0; try{ const L=MX.Course.launch(C,1,th); e=L?L.e:0; }catch(x){}
    if(e>C.hsD-12&&C.kind==="outdoor"){ const v0=MX.Course.vOfD(C,C.hsD); while(e<C.hsD+90&&MX.Course.vOfD(C,e+1)>=0.985*v0) e+=1; }   /* (a start that runs flat out into the lap, Glen Helen: on to the first brakes there. Not in a stadium: the lap's lane is 7 m wide, the pack sorts itself out in it as everywhere on the lap) */
    const e0=e>0?e:Math.max(10,C.hsD-30); let l=e0; if(C.S&&C.S.n){ const hE=MX.Course.startFrame(C,C.Ls-0.5,slF).hw; l=C.Ls; while(l>e0&&MX.Course.startFrame(C,l-1,slF).hw<=hE*1.03) l-=1; if(l<e0) l=e0; }
    const m=N*(N-1)/2; SLN={n:N,C:C,e:e0,l:l,y:new Float64Array(N),d:new Float64Array(N),v:new Float64Array(N),h:new Float64Array(N),g:new Float64Array(N),q:new Float64Array(N),on:new Uint8Array(N),pa:new Uint8Array(m),pb:new Uint8Array(m),pw:new Float64Array(m)}; }
  let RW=null;
  function slHw(D,e){ if(C.S&&C.S.n>1&&D<C.Ls){ const u=GRID?GRID.use:8; if(!RW||RW.C!==C||RW.use!==u) RW=closing(C,u); const W=e==null?RW.w:e?RW.r:RW.l, q=clamp(D/C.S.ds,0,C.S.n-1.001), i=q|0; return W[i]+(W[i+1]-W[i])*(q-i); }   /* (N1: the room the lanes have: it closes in evenly from the gate on and evenly between two places of the road; it came in by steps of up to 31 cm and shoved whoever rode at the edge) */
    MX.Course.frame(C,MX.Course.wrap(C,C.join+D-(C.S&&C.S.n?C.Ls:0)),slF); if(e!=null&&D<C.jEnd) joinOn(C,D,slF); return e==null?slF.hw:inner(slF.hw,e?slF.k:-slF.k); }
  function slLim(D,e){ const h=slHw(D,e)-0.55; if(LG&&LG.C===C&&LG.hi&&D<C.Ls){ const a=e?LG.hi:LG.lo, q=clamp(D,0,a.length-1.001), i=q|0, v=a[i]+(a[i+1]-a[i])*(q-i); return e?Math.min(v,h):Math.max(v,-h); } return e?h:-h; }   /* how far out his line may go at D (e: 1 = to the right) */
  function startLanes(){
    if(!SLN||SLN.n!==N||SLN.C!==C) slInit(); const S=SLN, use=GRID?GRID.use:8; let any=0, np=0;
    for(let i=0;i<N;i++){ const r=rs[i], on=!r.gone&&!r.crash&&r.fr&&r.lapN<=1&&r.D<S.l+20; S.on[i]=on?1:0; if(!on) continue; any=1; const v=Math.max(0,r.v||0);
      S.v[i]=v; S.d[i]=r.D+v*SLT; const Dl=Math.min(r.D+v*SLH,S.l+20), gl=gridLat(i); S.h[i]=Math.max(0.5,slLim(Dl,1)-0.05); S.g[i]=Math.min(-0.5,slLim(Dl,0)+0.05); { const a=Math.max(-use,S.g[i]), b=Math.min(use,S.h[i]); S.q[i]=a+(gl+use)/(2*use)*(b-a); }   /* (N1: his place in the row, laid evenly over the room there is: the whole field moves out for the turn's inside) */ if(r.ly==null) r.ly=r.lat; S.y[i]=r.ly+(S.q[i]-r.ly)*0.05; }
    if(!any) return;
    /* who is, or will be, beside whom: pw = the room between them, + = i to the right of j */
    for(let i=0;i<N;i++){ if(!S.on[i]) continue; const r=rs[i];
      for(let j=i+1;j<N;j++){ if(!S.on[j]) continue; const o=rs[j], dn=Math.abs(r.D-o.D), da=Math.abs(S.d[i]-S.d[j]), dd=dn<da?dn:da, Lr=2.7+0.05*(S.v[i]+S.v[j])*0.5; if(dd>Lr+1.6) continue; if(dn>2.2&&da>dn-0.2&&gridBack(i)!==gridBack(j)) continue;   /* (the second row, right behind the first and not closing in: nobody has to make room) */
        const dl=r.lat-o.lat, dy=S.y[i]-S.y[j]; let sg=dn<Lr&&dl!==0?(dl>0?1:-1):dy>0.05?1:dy<-0.05?-1:0; if(!sg) sg=gridLat(i)>gridLat(j)?1:-1;
        S.pa[np]=i; S.pb[np]=j; S.pw[np]=sg*SLW*(1-sstep(Lr,Lr+1.6,dd)); np++; } }
    for(let it=0;it<14;it++){
      for(let q0=0;q0<np;q0++){ const q=it&1?np-1-q0:q0, i=S.pa[q], j=S.pb[q], w=S.pw[q], sg=w<0?-1:1, gap=(S.y[i]-S.y[j])*sg, aw=w*sg; if(gap>=aw) continue; const p=(aw-gap)*sg, ci=rs[i].cr!=null?rs[i].cr:i, cj=rs[j].cr!=null?rs[j].cr:j, wi=ci<cj?SLP:1-SLP; S.y[i]+=p*wi; S.y[j]-=p*(1-wi); }
      for(let i=0;i<N;i++) if(S.on[i]){ if(S.y[i]>S.h[i]) S.y[i]=S.h[i]; else if(S.y[i]<S.g[i]) S.y[i]=S.g[i]; } }
    for(let i=0;i<N;i++) if(S.on[i]) rs[i].ly=S.y[i];
  }
  /* where a MEASURED start road runs into the lap the two meet at an angle (up to 39 degrees) and the last metres have a kink: the direction the riders' places and bikes are laid out by turns evenly over about 20 m there
     instead of in one step (out at 4 m that was a jump of 1 to 3 m, or a flick sideways). The road they ride, the metres and the times are the same */
  function joinTh(D,th){ const wr=u=>{ while(u>PI) u-=2*PI; while(u<-PI) u+=2*PI; return u; }, x=(D-C.Ls)/12.5, P=x<=-1?0:x<0?0.5*(1+x)*(1+x):x<1?1-0.5*(1-x)*(1-x):1, J=wr(MX.Course.frame(C,MX.Course.wrap(C,C.join),slF).th-MX.Course.startFrame(C,Math.max(0,C.Ls-0.01),slF).th); let s=0, w=0;
    for(let q=-4;q<=4;q++){ const d=D+q*2.5, on=d<C.Ls, u=wr((on?MX.Course.startFrame(C,Math.max(0,d),slF):MX.Course.frame(C,MX.Course.wrap(C,C.join+d-C.Ls),slF)).th-(on?0:J)-th), g=1-Math.abs(q)/5; s+=g*u; w+=g; }   /* (N1: the angle between the two, J, is turned in one even sweep (P: 0 .. 1 over 25 m); it used to come in nine stairs, one as each of the nine places crossed the join: the whole pack twitched 3 degrees and 15 cm sideways or ahead, six times a second) */
    return th+wr(s/w+J*P)*(1-sstep(14,24,Math.abs(D-C.Ls))); }
  /* [/start-lanes] */
  function slotOf(k){ const n=gate.slots, mid=Math.floor(n/2); return clamp(mid+(k%2?1:-1)*Math.ceil(k/2),0,n-1); }   /* (kept for reference; the grid above replaces it) */
  /* brief 110: the field strings out as a real one does, so the leaders come up on riders they lap: two riders a lap (or more) apart meet on the track like any two others. The distance between two riders is
     taken round the loop (before, a lapped rider and a fallen one of another lap were air: they were ridden straight through) */
  /* THE LINE IS THE TRUTH (2026-12-26): a rider is drawn up to 6 m behind his place on the race clock (traffic) or 2 m ahead of it (jumps), so two men 0.002 s apart were drawn the wrong way round at the flag.
     Over the last 3.2 s of his race a rider with another one within 0.45 s of him comes back to his real place (who still has a man in front of him in his own lane stays behind him, if that man really finishes first) */
  function lineW(r){ const tm=LIVE&&LIVE.G.tm, R=tm&&tm.r[r.seat]; if(!R||!R.fin||R.dnf||r.crash||r.ex) return 0; const left=(R.fin.t-LIVE.ct)/1000; if(!(left<3.2&&left>-0.3)) return 0;   /* (N1: 3.2 s, it was 1.9: six metres made up in 1.9 s are 5 m/s more than the others and a pull of 1 g on top of the bike's own) */
    if(r.lwT!==R.fin.t){ let n=false; for(let i=0;i<rs.length&&!n;i++){ const o=rs[i], Q=o!==r&&tm.r[o.seat]; if(!Q||Q.dnf||o.gone||o.crash) continue; n=Q.fin?Q.fin.laps===R.fin.laps&&Math.abs(Q.fin.t-R.fin.t)<450:o.Dl!=null&&Math.abs(apart(o.Dl-r.Dl))<0.45*Math.max(8,r.v||0); } if(!n) return 0; r.lwT=R.fin.t; }
    return 1-sstep(0.05,3.2,left); }
  function apart(d){ const L=C&&C.L>0?C.L:0; return L&&(d>L*0.5||d<-L*0.5)?d-L*Math.round(d/L):d; }
  const SEP=1.2;
  const LN=createLines({Co:MX.Course,walk:(s,t)=>LIVE?LIVE.walk.at(s,t):null,ct:()=>LIVE?LIVE.ct:0,key:()=>raceKey(),name:k=>list[k]?list[k].name:"",len:()=>lenLaps,apart:d=>apart(d),tm:()=>LIVE&&LIVE.G&&LIVE.G.tm||null,G:()=>LIVE?LIVE.G:null,craft:()=>MX.Craft||null,dOf:pr=>MX.Course.dOfT(C,tauPr(pr)),room:(c,r,s,l)=>LA.land(c,r,s,l),rutAt:(s,lat)=>{ const w=world&&world.dirt&&world.dirt.ruts; return w?w.ruts.depthAt(s,lat):0; }});   /* (number 20: rutAt = the depth of the dirt he reads) */   /* (the lines through the turns: r3d-lines.js; number 16: the model's own tries, tm.rc.v===2) */
  const LA=createLanes({apart:d=>apart(d),ct:()=>LIVE?LIVE.ct:0,walk:(s,t)=>LIVE?LIVE.walk.at(s,t):null,dOf:pr=>MX.Course.dOfT(C,tauPr(pr)),limit:()=>LIVE&&LIVE.G?MX.Time.clockLimit(LIVE.G):0,line:(r,s)=>LN.at(C,r,s),race:()=>LIVE&&LIVE.G?LIVE.G.tm:null,riders:()=>rs});   /* (N1: who rides beside whom, r3d-lanes.js; passLine below: round the men who lie on the track) */
  const SOL=createSolid({apart:d=>apart(d),line:r=>lineW(r)});   /* (N1: the bikes are solid, r3d-solid.js) */
  const LAY=createLay({plan:()=>ZP.plan(),ride:()=>ZP.now(),T:()=>T,rs:()=>rs,mate:r=>{ let m=bunchNear(r); if(m<0) m=mateNear(r); return m; },VMAX:CR.V_MAX,frame:(D,o)=>{ if(MX.Course.atD(C,D,tmpO).onStart) return MX.Course.startFrame(C,D,o); MX.Course.frame(C,tmpO.s,o); return D<C.jEnd?joinOn(C,D,o):o; }});   /* (N2: where a pile-up of the start comes to rest, before its first man goes down: r3d-pilelay.js) */
  const ZP=createStart({lay:LAY,MX:()=>MX,on:()=>slOn(),G:()=>LIVE&&LIVE.G||null,C:()=>C,rs:()=>rs,n:()=>N,lat:k=>gridLat(k),back:k=>gridBack(k),use:()=>GRID?GRID.use:8,grid:()=>GRID,lim:(D,e)=>slLim(D,e),last:()=>{ if(!SLN||SLN.n!==N||SLN.C!==C) slInit(); return SLN.l+(C.kind==="outdoor"?45:0); },dOf:(pr,G)=>MX.Course.dOfT(C,Math.max(0,tauPr(pr,G))),walk:()=>LIVE?LIVE.walk:null,walker:G=>L1.wrap(MX.Time.walker(G),G),limit:G=>MX.Time.clockLimit(G)/1000,win:(G,k)=>MX.Beat.winAt(G.tm,(G.tm.k0|0)+2+k)/1000});   /* (N1: from the gate to behind the bend where the start has its last width the whole field rides one plan: r3d-zip.js) */
  const pilO={}, turnOf=r=>{ const R=LIVE&&LIVE.G.tm&&LIVE.G.tm.r[r.seat], p=R&&R.ps; if(p) for(let i=p.length-1;i>=0;i--) if(T<p[i][1]/1000+12&&T>p[i][0]/1000-6) return p[i][1]/1000; return 0; },   /* (whose turn is when at a place with a fall: the model's queue, pileup.js) */
    BMP=createBump({n:()=>rs.length,dirt:(c,x,z)=>dirtAt(c,x,z),ride:(j,o,i,dt)=>{ const q=rs[j], b=R&&R.lb, k=j*16; if(!b||q.crash||q.gone||q.ex||q.fx||!q.init||!RST[j].visible||RST[j].hAir>0.5) return false; const l=Math.hypot(b[k],b[k+2]); if(!(l>0.2)) return false; o.c=b[k]/l; o.s=b[k+2]/l; o.v=Math.max(0,q.vw!=null?q.vw:q.v||0); const e=j>i?o.v*dt:0; o.x=b[k+12]+o.c*e; o.z=b[k+14]+o.s*e; return true; }}),   /* (what lies there gives way to a wheel that comes against it: r3d-pilebump.js; the bikes of the race as they were drawn last, r3d-riders.js R.lb: R.pb holds a replay's bikes while one is on the screen) */
    FAT=createFates({lay:LAY,bump:BMP,CR:CR,aft:()=>AFT,C:()=>C,T:()=>T,st:k=>RST[k],at:(s,ms)=>LIVE?LIVE.walk.at(s,ms):null,dOf:pr=>MX.Course.dOfT(C,tauPr(pr))}),   /* (where the fallen will be: r3d-pilefate.js) */
    PIL=createPile({keeps:k=>LAY.keeps(k,T),soon:r=>{ const p=LAY.of(r.k); return p&&!r.crash&&r.zp&&p.T>T?p:null; },fate:FAT.fate,falls:FAT.falls,place:FAT.place,turn:turnOf,C:()=>C,rs:()=>rs,T:()=>T,st:i=>RST[i],marshal:()=>marshal&&marshal.grp.visible&&marshal.at||null,dirt:(D,lat)=>trackXZ(D,lat,pilO).py,folk:(x,z,q)=>{ const W=world&&world.crew&&world.crew.people; if(W) for(let i=0;i<W.length;i++){ const p=W[i]; let a=p.x-x, b=p.z-z; if(a*a+b*b<q*q) return true; a=p.tx-x; b=p.tz-z; if(a*a+b*b<q*q) return true; } return false; }});   /* (past a fall: r3d-pile.js) */
  function passLine(r,a,ord,target,ia,ib,blk){
    let lo=ia, hi=ib; const bad=[], mem=r.sd||(r.sd={});
    for(let b=0;b<ord.length;b++){ const o=ord[b]; if(o===r||o.crash) continue;
      const dD=apart(o.D-r.D); if(dD<-1.6||dD>10) continue;
      if(dD<2.2){ /* level: never crossed */
        let sd=r.lat-o.lat; if(Math.abs(sd)<0.02){ const m=mem[o.k]; sd=m&&T-m.T<1.6?m.s:(r.k<o.k?-1:1); }
        if(sd>0) lo=Math.max(lo,o.lat+SEP); else hi=Math.min(hi,o.lat-SEP);
        mem[o.k]={s:sd>0?1:-1,T:T}; continue; }
      const cl=Math.max(0,(r.v||0)-(o.v||0)), m=mem[o.k], want=r.sb>0.05||apart(o.D-r.Dl)<3.2;
      if((want&&dD<5+cl*1.4)||(m&&T-m.T<1.6&&dD<6)) bad.push(o); }
    if(lo>hi) return (lo+hi)/2;   /* squeezed between two level riders: the middle (the setback sorts out the rest) */
    /* the free gaps between the riders to pass, inside [lo, hi] */
    const iv=bad.map(o=>[o.lat-SEP,o.lat+SEP]).concat(blk?blk.map(v=>[v[0],v[1]]):[]).sort((x,y)=>x[0]-y[0]), gaps=[]; let c0=lo;   /* (a fallen rider or bike: an interval too) */
    for(const v of iv){ if(v[0]>c0) gaps.push([c0,Math.min(v[0],hi)]); c0=Math.max(c0,v[1]); if(c0>=hi) break; }
    if(c0<hi) gaps.push([c0,hi]);
    if(!gaps.length) return clamp(target,lo,hi);
    let best=null, bc=1e9;
    for(const g of gaps){ if(g[1]<g[0]) continue; const p=clamp(target,g[0],g[1]);
      let cost=Math.abs(p-target)+0.8*Math.abs(p-r.lat);
      for(const o of bad){ const m=mem[o.k]; if(m&&T-m.T<1.6&&(p>o.lat?1:-1)!==m.s) cost+=2.5; }   /* a pass keeps its side */
      if(cost<bc){ bc=cost; best=p; } }
    if(best==null) return clamp(target,lo,hi);
    for(const o of bad) mem[o.k]={s:best>o.lat?1:-1,T:T};
    return best;
  }
  // [/hook:motion]
  function flagT(k){ return texFlags[k]||(texFlags[k]=flagTex(k)); }
  /* free a world or a rider set: geometries, materials and every texture they hold (normal and glow maps, shader uniforms too: a new
     layout each round must not leave the old one's textures on the GPU) */
  function disposeTree(o,keepImg){ MEM.disposeTree(o,keepImg||MEM.views()>1); }
  function letGo(){ try{ if(CAMS.recFree) CAMS.recFree(); if(R) disposeTree(R.grp); if(FX) disposeTree(FX.group); if(gate) disposeTree(gate.grp); if(world) disposeTree(world.root); }catch(e){} }   /* (the old race's GPU and instance buffers, at once; the CPU side goes with commit() or setRace) */   /* (r3d-mem.js: geometries, materials, EVERY texture slot, the instance buffers, skeletons; the decoded picture files go with the last view) */

  /* ---------------- the clock, the laps, the gaps ---------------- */
  function lapStartT(n){ return MX.Course.tOfD(C,MX.Course.lapStartD(C,n)); }
  function tauOf(i){ const r=rs[i]; if(r.crash) return r.crash.tau; return LIVE?liveTau(r):T-r.g; }   /* (LIVE: the time model's clock places him: [hook:live] below) */
  function inYellow(r){ if(!yellow||yellow.lap!==lapNo||r.onStart) return false; return MX.Course.wrap(C,r.s-yellow.s0)<yellow.len; }
  function updateGaps(dt){
    for(let i=0;i<N;i++){ const r=rs[i]; if(r.gone||r.crash) continue;
      if(r.boot){ /* restarting after a remount: from a stop up to speed over 2.2 s (the rider's clock runs slow, the gap grows) */
        r.boot.t+=dt; const slow=Math.max(0,1-r.boot.t/2.2); r.g+=slow*dt; if(r.boot.t>=2.2){ r.boot=null; const g1=r.tg?r.tg.g1:r.g; r.tg={g0:r.g,g1:g1,p:0,rate:1/Math.max(10,lapStartT(lapNo+1)-T)}; } continue; }
      const tg=r.tg; if(!tg) continue;
      if(inYellow(r)) continue;   /* the yellow section: nobody gains or loses a place there */
      tg.p=Math.min(1,tg.p+dt*tg.rate);
      const e=tg.p*tg.p*(3-2*tg.p), want=tg.g0+(tg.g1-tg.g0)*e;
      r.g+=clamp(want-r.g,-GRATE*dt,GRATE*dt);
    }
  }
  // [hook:live]
  /* THE LIVE SEAM (the game's integration, mxlive 2026-10-18; not part of the view's development branch: BG_audit/sprint/mxlive/sync-view.sh carries every
     [hook:live] zone over a re-sync). A race of the TIME MODEL (mxwar/time.js, MXWar.Time; TIME-MODEL.md section 8, the view contract) is placed by ITS race
     clock instead of this view's own lap clock and the cards' gaps: V.setModel(G, {clock}) with G = the race (G.tm) and clock() = the race clock in ms (the
     game's own: track.js model mode, which fires the game's events too; the Party host's the same). Every frame every rider is where MXWar.Time says he is at
     that clock (walker.at: laps + phase, a crash hold, the yellow section), put on the track through this course's own speed profile (equal phase = the same
     point for everybody: lap 1's phase is the share of the standing-start lap's time C.T1, every other lap's the share of C.Tlap). So the order on the track IS
     the timing tower's; a rider crosses the line when the model says; goes down where and when it says (the crash is planned as soon as the lap's knots are
     known: the bike goes down a slide's length before the model's crash point and comes to rest ON it; a lost double war: down for the model's hold, the crash
     script slowed to fill it, back on the bike and away with a soft start centred on the model's restart, never more than A_RAMP / 4 of course time from it);
     stays down (a lost triple war); pulls off out of cards; and the yellow flag flies over the section for the model's window. The motion layer still spaces the pack (setbacks, lateral lines), so a drawn swap can lag the tower by a bike length. The laps,
     the flags and the finish follow the clock, hooks.onLap is not called (the game's clock turns the cards); hooks.shown reports the holeshot, the crashes,
     the passes into the top 10 (the tower's order), the lapped riders and the checkered flag as the picture shows them. V.setModel(null): the view's own lap
     clock again (V.lap). */
  let LIVE=null;
  const A_RAMP=1.2, SBMAX=6, SBX=1.2;   /* (SBX, brief 74: the setback's give past SBMAX while he is inside the bike ahead) */
  let B76ALL=false; const b76on=()=>B76ALL||!!(C&&C.kind==="outdoor");   /* (brief 76: the knot smoothing, the braking budget and the soft cap are on for the outdoor courses; V._dbg.b76all(1): every course, for the lab) */
  const gasC=r=>Math.max(3,9-Math.max(0,r.aSc||0));   /* (N1: the gas a man has left beside what his schedule already asks (m/s2), when he is further behind it than he may be: 9 in all, as in the plan of the start) */
  const BRK_TOT=10.5, CAP_A=6;   /* (brief 76: the most a rider is drawn braking, his schedule's and the yield's together (about 1.07 g; dirt 0.8-1.0 g; the yield's own emergency terms come on top); the setback eases into its cap at CAP_A m/s^2) */
  /* the course time of a progress (laps + phase): the model's phase on this course's speed profile. Lap 1 in two parts, so the model's funnel into turn 1 (its phase t1) is
     THIS course's turn 1 (the end of the start, C.hsD): the gate -> turn 1 and turn 1 -> the line each the share of their own course time */
  function tauPr(pr,G0){
    if(pr<=0) return 0; if(pr>=1) return C.T1+(pr-1)*C.Tlap;
    const L0=G0||LIVE&&LIVE.G, t1=L0&&L0.tm&&L0.tm.t1>0&&L0.tm.t1<1?L0.tm.t1:0.12, th=clamp(MX.Course.tOfD(C,C.hsD),0.05*C.T1,0.6*C.T1);   /* (number 5: the model's own share, whatever beat.js accepted; a second, lower limit here (0.5) drew the start of a race with 0.52 as if it were 0.12) */
    /* (brief 74, the turn-1 lurch) the two rates meet in a smooth bend, not a corner: within h of t1 (about 0.4 s of the race either side) the slope eases from the funnel's to the
       lap's (a quadratic: same value and slope at both ends, monotone), so a slow starter no longer jumps +25..+47 m/s^2 (or -60) in one frame at turn 1. The model's numbers, the
       line (pr = 1) and every progress outside the bend are untouched: only the drawn place inside those 0.8 s */
    const s1=th/t1, s2=(C.T1-th)/(1-t1), h=Math.min(0.4/Math.max(10,C.T1),0.4*t1,0.4*(1-t1));
    if(pr>t1-h&&pr<t1+h){ const x=pr-(t1-h); return (t1-h)*s1+s1*x+(s2-s1)*x*x/(4*h); }
    return pr<=t1?pr*s1:th+(pr-t1)*s2;
  }
  /* the remount's soft start: on the bike where it lies (course time tb) until tR - a, then from rest up to the model's pace (rho: course s per race s) by tR + a, where
     he is exactly where the model has him; tR = the model's restart, later by the time the model needs to reach the bike when it slid past his crash point */
  function liveTau(r){
    const m=r.rmt;
    if(m){ const x=T-m.tR; if(x>=m.a) r.rmt=null; else return m.tb+m.rho*(x<=-m.a?0:(x+m.a)*(x+m.a)/(4*m.a)); }
    return tauPr(r.mprS!=null?r.mprS:(r.mpr||0));
  }
  /* brief 76 (fix25, the CEO 2026-12-23: "the riders physics needs to be better"): THE PACE STEPS AT THE MODEL'S KNOTS. The model's progress is a straight line between its knots
     (every hand, every 300 ms in the funnel), so a rider's drawn speed STEPPED at every knot (a few % of his pace in one frame: 65 of the 222 corner jolts over 15 m/s^2 on Southwick,
     and most of the straight ones). The view draws the progress averaged over KS ms either side (a box filter of the same straight lines: equal away from a knot, a bend of KS*2 across
     one; at most a few cm from the model's place, the order and the line times untouched). Only while he rides (no hold, no finish, no fall inside the window: at the window's
     edge the two agree, so switching it on or off never moves him). Draw only; the model, saves and results are untouched */
  const KS=200, L1=createLineOne({beat:()=>MX.Beat,tau:pr=>tauPr(pr),course:()=>C});   /* (L1: the hand that holds the line at the end of lap 1, r3d-lineone.js) */
  function boxPr(Rm,tm,ct){
    const K=MX.Beat.knotsOf(Rm,tm), kt=K.t, kx=K.x, m=kt.length, ks=tm.lc?Math.min(KS,ct-kt[0]):KS, a=ct-ks, b=ct+ks;   /* (brief 91: in the first 0.2 s from the gate as far each way as there is: smooth from the first frame) */
    if(m<2||ks<=0||a<kt[0]||b>kt[m-1]) return null;
    if(Rm.fin&&Rm.fin.t<b||Rm.dnf&&Rm.dnf.t<b) return null;
    const H=Rm.hold||[]; for(let q=H.length-1;q>=0;q--){ const h=H[q]; if(h[0]<b&&h[1]>a) return null; if(h[1]<a-60000) break; }
    let lo=0, hi=m-1; while(hi-lo>1){ const md=(lo+hi)>>1; if(kt[md]<=a) lo=md; else hi=md; }
    const U=MX.Beat.U, q=kx[lo]<2*U?L1.seg(Rm,tm):null, on=q&&q.a<b&&q.b>a?q:null, sc=on&&q.t>a&&q.t<b?q.rho:1;   /* (N1: across the line of lap 1 the pieces of both laps are averaged in one unit, the later laps' own) */
    const xAt=(j,t)=>{ const d=kt[j+1]-kt[j], x=on&&kt[j]===on.a?U*L1.inside(on,t):d>0?kx[j]+(kx[j+1]-kx[j])*(t-kt[j])/d:kx[j+1]; return sc!==1&&x<U?U-(U-x)*sc:x; };
    let s=0, t0=a;
    for(let j=lo;t0<b&&j<m-1;j++){ const t1=Math.min(b,kt[j+1]); if(t1>t0){ if(on&&kt[j]===on.a&&on.t>t0&&on.t<t1) s+=(xAt(j,t0)+U)*0.5*(on.t-t0)+(U+xAt(j,t1))*0.5*(t1-on.t); else s+=(xAt(j,t0)+xAt(j,t1))*0.5*(t1-t0); } t0=t1; }
    s=s/(b-a)/U; return sc!==1&&s<1?1-(1-s)/sc:s;
  }
  /* brief 91: a stadium race with the gate start: the same smoothing for the launch, until 2 s after his turn 1, then it fades out over a second (the rest of the race there is drawn as it was) */
  function startPr(Rm,tm,pr,ct){ const w=1-sstep(2000,3000,ct-(Rm.t10||0)); if(w<=0) return null; const q=boxPr(Rm,tm,ct); return q==null?null:pr+(q-pr)*w; }
  function liveAt(pr){ return MX.Course.atD(C,MX.Course.dOfT(C,tauPr(pr)),{}); }   /* where a progress is: {lap, s (loop position), onStart} */
  /* a crash the model has (a hold = a lost double war, a crash-out = a lost triple war). PLANNED (livePlanOf: the usual case, the lap's knots are known well before
     he gets there): the motion zone starts it a slide's length before the model's crash point and liveStep then sets the slide so the bike stops ON that point.
     UNPLANNED (liveCrash: a race picked up again in a hold, a crash on the start path, a rider held back past his planned spot): it starts at the model's moment
     (t0, ms) at the model's place and the bike slides on a little. A remount is down until t1. A crash picked up long after it happened has no burst of dirt
     and no camera cut. */
  /* ---------------- fix46d: THE CRASH KINDS. Chosen by CONTEXT (where he goes down, how fast, how hard the lost war: the card gap read back from the hold, who is round him),
     with a stable hash of the race, the seat and the lap as the tie-break (never Math.random: a second TV and a replay draw the same fall); r3d-crash.js has the rest. */
  let FORCE_CK=null;   /* (tests: V._dbg.forceCk) */
  const tmpTr={};
  function cornerSide(s){ try{ const t=CR.terrain(MX.Course,C,s,tmpTr); return t.corner?(t.kc>0?-1:1):0; }catch(e){ return 0; } }   /* a corner: the bike slides to its outside */
  /* the view's own course: its ramps shaped for the flights at the speed this race is drawn at (p = the race's lap time), then the straights (r3d-jumps.js) */
  function courseOf(Lo,p){ const c=shapeOf(Lo,p), L2=clearGate(Lo,c); return L2?shapeOf(L2,p):c; }   /* (N1: a gate that stands in a mound of the lap: once more with the gate further on) */
  function shapeOf(Lo,p){ const c=MX.Course.build(Lo); c.e4=1;   /* (E4: the leader's clock as a cubic between the nodes, on the view's course only: course.js tAt) */ if(Lo.era) c.cap=OLD.era(Lo.era).flight; try{ rideable(c,p); berms(c); evenLanes(c); straighten(c); gradual(c); evenStep(c); shapeCourse(c,p); ridden(c,p); hollows(c,p); straights(c); lapOne(c); evenOne(c,c.rate||1); soften(c); overLap(c); askOf(c); catchAll(c); }catch(e){ if(typeof console!=="undefined") console.warn("mxwar: the jumps",e); } return c; }
  function raceKey(){ const G0=LIVE&&LIVE.G; return String((G0&&(G0.rkey!=null?G0.rkey:G0.sid))||"")+"|"+(C&&C.name||"")+"|"+(lastRace&&(lastRace.key||lastRace.label||lastRace.name)||""); }
  function packAround(r){ let n=0, nb=0, bd=1e9;
    for(let q=0;q<rs.length;q++){ const o=rs[q]; if(o===r||o.gone||o.crash||!o.fr||o.onStart&&!r.onStart) continue;
      const da=apart(o.D-r.D), dl=o.lat-r.lat; if(da<-10||da>6||Math.abs(dl)>3.6) continue; n++; const sc=Math.abs(dl)+0.15*Math.abs(da); if(sc<bd){ bd=sc; nb=dl>=0?1:-1; } }
    return {n:n,nb:nb}; }
  function pickKind(r,c,plan){
    const out=c.kind==="out", key=raceKey(), seat=r.seat, lap=c.lap||lapNo; let terr; try{ terr=CR.terrain(MX.Course,C,c.s,tmpTr); }catch(e){ terr={}; }
    let hms=plan&&plan.hms!=null?plan.hms:(r.livePlan&&r.livePlan.hms!=null?r.livePlan.hms:null), sev=plan&&plan.sev!=null?plan.sev:null;
    if(sev==null){ if(out) sev=0.8+0.2*CR.hash01(key,seat,lap,"sev"); else { if(hms!=null&&LIVE&&LIVE.G&&LIVE.G.tm) sev=CR.sevFromHold(hms,LIVE.G.tm); if(sev==null) sev=0.15+0.7*CR.hash01(key,seat,lap,"sev"); } }
    const pk=packAround(r), first=lapNo<=1&&r.D<(C.hsD||0)+90, cz=plan&&plan.cz||c.cz||null, want=(plan&&plan.ck)||FORCE_CK||(cz?CR.kindOf(plan&&plan.hit>=0&&cz.o===plan.hit?"pile":cz.k,sev,Math.max(c.vr||c.v0||0,6),plan&&plan.fit!=null?plan.fit:CR.hash01(key,seat,lap,"fit")):null);   /* (brief 98: the fall that fits the reason) */
    c.cz=cz; if(cz&&cz.k==="contact"&&cz.o>=0&&rs[cz.o]){ pk.nb=rs[cz.o].lat>=r.lat?1:-1; pk.n=Math.max(1,pk.n); } if(cz&&plan&&plan.sd&&(cz.k==="crook"||cz.k==="swap")) c.side=plan.sd;
    const ck=want&&CR.KINDS.indexOf(want)>=0?want:CR.choose({out:out,sev:sev,v:Math.max(c.vr||c.v0||0,6),terr:terr,pack:pk.n,first:first,h:CR.hash01(key,seat,lap,"kind")});
    c.ck=ck; if(ck==="tip"&&(c.vr||c.v0||0)>10.5&&!want) c.ck=terr.corner?"lowside":"bars";   /* (fix12: a tip-over is a slow drop; at speed it is a slide) */
    c.sev=sev; c.kc=terr.kc||0; c.nb=pk.nb; c.pack=pk.n;
    if(ck==="tangle"&&pk.nb&&!(plan&&plan.la)) c.side=pk.nb;   /* clipped from his nb side: the bike goes that way, the rider the other */
    c.bk=(!out&&sev<0.45&&terr.corner&&Math.abs((c.lat||0)+c.side*1.6)>((r.fr&&r.fr.hw)||4)-1.7&&CR.hash01(key,seat,lap,"up")<0.5)?0.3:1;   /* (brief 98: a bike that ends nearly upright leans on the berm beside it; in the open it lies on its side) */
    return ck; }
  const slideOf=(v,a)=>CR.slideInfo(v,a).end;   /* the crash script's bike slide for its speed v0 and braking a (r3d-crash.js slideInfo: v0^2 / (2 a); a = 7.5 is the old script, v0^2 / 15) */
  /* fix12 (brief 54): WHERE THE FALL STARTS. The bike must stop ON the model's crash point Dc (the tower's place, the hold and the restart stay the engine's), but how far before it
     it goes down is the view's: a slide of the rider's own speed, v^2 / (2 a) with a = 3.2..8.5 m/s^2, so 10-40 m for a rider at 11-17 m/s. The start is the best hazard inside that
     window (a jump's landing, the whoops, a corner, the braking zone before one), else a plain spot; both picked by a stable hash of the race, the seat and the lap (never
     Math.random: a second screen draws the same fall). Planned as soon as the engine knows the crash (the hold is in the race LOCK_MS before the window: tried every few frames,
     not once per lap), on lap 1 and the start path too (a distance trigger: crashPlan.D). Nothing the engine decides moves. */
  const hzS={};
  function hazardScore(s){ let t; try{ t=CR.terrain(MX.Course,C,s,hzS); }catch(e){ return 0; }
    let sc=0; if(t.whoops) sc=Math.max(sc,3); if(t.jump&&t.jumpPast<14) sc=Math.max(sc,3+(t.big?0.4:0)); if(t.corner) sc=Math.max(sc,t.tight?2.7:2.2); if(t.brake) sc=Math.max(sc,1.6); if(t.sand) sc=Math.max(sc,1); return sc; }
  function livePlanOf(r,Rm,k){
    const h=MX.Time.holdOf?MX.Time.holdOf(LIVE.G,r.seat,k):Rm.hold[k], d=Rm.dnf&&Rm.dnf.why==="crash"&&Rm.dnf.lap===k?Rm.dnf:null; let AR=null;
    if(!h&&!d){ AR=LIVE.G.tm.pf&&MX.Beat&&MX.Beat.armed?MX.Beat.armed(LIVE.G,r.seat):null; if(!AR||Math.floor(AR.xs/1e5)+1!==k) return false; }   /* (brief 98: a fall that is armed, two hands before the model writes it: the take-off and the flight are still to come) */   /* (mxbeat: holdOf reads a beat race's holds too: [phase, ms]) */
    const ph=AR?AR.xs/1e5-(k-1):d?d.at:h[0], pStar=k-1+ph; if(r.mpr!=null&&r.mpr>=pStar-0.0004) return false;   /* he is at or past the model's point: nothing to plan */
    let w=null; if(!AR) try{ w=MX.Time.holdWindow(LIVE.G,r.seat,k); }catch(e){ w=null; }
    const W=AR||whyLive(r.seat,k); if(w&&LIVE.ct<w[0]-(W?6700:4200)) return false;   /* (what a live race knows: the hands turn LOCK_MS (4 s) and a hand before their window, the crash 0.25 s or more after it start; a race made whole in advance, as the lab does, waits for the same moment) */
    const Dc=MX.Course.dOfT(C,tauPr(pStar)), rate=LIVE.rate||1, vP=MX.Course.vOfD(C,Dc)*rate, vc=clamp((r.v||0)>3?0.5*(vP+Math.max(6,r.v)):vP,6,CR.V_MAX), key=raceKey(), seat=r.seat;   /* (his speed: half the course's profile at the point, half what he rides now: a queue in the funnel is slower than the profile) */
    const room=Dc-(r.D||0)-5;   /* the road left to the model's point, less a margin: the fall starts ahead of him */
    let lo=Math.max(3,vc*vc/17), hi=Math.min(vc*vc/6.4,42); if(hi>room) hi=room; if(lo>hi){ if(room<3) return false; lo=hi; }   /* (little road left: it starts at once and brakes as hard as it can; none: it starts at the model's moment, unplanned) */
    let best=-1, pick=[], sPick=0;
    for(let S=lo;S<=hi+0.01;S+=1.5){ const Dq=Dc-S, atq=MX.Course.atD(C,Math.max(0,Dq),{}), sc=atq.onStart?0:hazardScore(atq.s); if(sc>best+0.01){ best=sc; pick=[S]; } else if(sc>best-0.01) pick.push(S); }
    sPick=pick.length?pick[Math.min(pick.length-1,Math.floor(CR.hash01(key,seat,k,"spot")*pick.length))]:(lo+hi)/2;
    if(best<=0) sPick=lo+(hi-lo)*(0.2+0.6*CR.hash01(key,seat,k,"slide"));
    /* brief 98: THE FALL STARTS WHERE THE REASON IS (the model's own place for it: beat.js whyOf), never on a plain spot */
    let Ds=Dc-sPick, cz=null, A=null, bd=null, hit=-1;
    if(W){ cz={k:W.why,o:W.o>=0?rs.findIndex(x=>x.seat===W.o):-1}; if(W.why==="pile"){ cz.k="contact"; hit=cz.o; }   /* (he does not get it stopped and runs into the bike of a man who lies there: pileup.js, r3d-pile.js) */
      if(W.xf>=0){ let Dx=MX.Course.dOfT(C,tauPr(W.xf/MX.Causes.U)); const jm=JCZ[W.why]; if(jm!=null){ const ax=MX.Course.atD(C,Math.max(0,Dx),{}); if(!ax.onStart) for(let q=0;q<C.arcs.length;q++){ const A1=C.arcs[q], x=MX.Course.wrap(C,ax.s-A1.a); if(x>3&&x<Math.max(A1.b,A1.b0||0)-A1.a+16&&(!A||x<MX.Course.wrap(C,ax.s-A.a))) A=A1; }
          /* (17b: the view flies its lanes its own way: the place of the reason goes to where that flight shows it: too much gas = past the foot of the landing, short = on its edge, nose first or crooked = on the slope; the bike still comes to rest at the model's point) */
          if(A&&(A.lane||A.b0)){ const L=landOf(A), x=MX.Course.wrap(C,ax.s-A.a), xw=W.why==="over"?L.foot+Math.min(1.4,Math.max(0.4,L.room-L.foot)):W.why==="short"?L.edge-0.4:A.b-A.a, S0=Dc-Dx-jm, sh=clamp(xw-x,S0-38,Math.max(S0-38,S0-6)); if(isFinite(sh)&&S0-sh<=room+2) Dx+=sh; } }
        const S=Dc-Dx-(jm||0); if(S<=room+2&&S>=2.5){ Ds=Dc-(jm!=null?S:clamp(S,Math.max(3,vc*vc/18.5),Math.max(4,Math.min(vc*vc/5.4,44)))); if(jm!=null&&!A) cz.late=1; } else cz.late=1; } else { Ds=Dc-Math.min(hit>=0?clamp(vc*vc/17,3,11):clamp(vc*vc/11,9,26),Math.max(3,room)); if(W.why==="contact"&&w){ const m=bunchMate(r,w[0],Dc); if(m){ cz.o=m[0]; bd=m[1]; } } } }   /* (the bunch of the first turn: no place of its own, a slide long enough for a rider the queue holds up) */   /* (late: he is past the place already, or it is not on this course: the fall is drawn, its reason is not, and nobody names one) */
    const at=MX.Course.atD(C,Math.max(0,Ds),{}), h2=CR.hash01(key,seat,k,"side")<0.5?-1:1, cs=cornerSide(at.onStart?0:at.s);
    r.crashPlan={kind:AR?(AR.out?"out":"remount"):d?"out":"remount",s:at.onStart?0:at.s,lap:at.lap,D:Ds,Dc:Dc,side:cs||(((r.seat*31+k-1)%2)?1:-1),cz:cz,A:A,sd:h2,fit:CR.hash01(key,seat,k,"fit"),pile:!!(W&&W.xf<0),bd:bd,hit:hit,lead:A?clamp((A.b-A.a)/Math.max(5,A.vx)+0.9,1.8,3.0):2.0};
    if(cz&&cz.o>=0&&hit<0&&!LAY.of(r.k)) touchPlan(r,cz.o,r.crashPlan);
    r.livePlan={armed:!!AR,k:k,ph:ph,Dc:Dc,kind:r.crashPlan.kind,h0:w?w[0]:null,h1:w&&isFinite(w[1])?w[1]:null,hms:h&&isFinite(h[1])?h[1]:null};
    return true;
  }
  /* brief 98: where the bike's middle is, against the place itself, when the fall of a jump begins (m): over: both wheels slam down; short: the rear wheel on the edge; nose: the front wheel on the slope */
  const JCZ={over:0.1,short:0.45,nose:-0.62,crook:-0.05};
  /* an armed fall: the model has written it now (its hold, its exact place), or it has let it go */
  function fillPlan(r,Rm){
    const LP=r.livePlan, P=r.crashPlan; if(!LP||!LP.armed||!P||r.crash) return;
    for(let k=LP.k;k<=LP.k+1;k++){ const h=MX.Time.holdOf(LIVE.G,r.seat,k), d=Rm.dnf&&Rm.dnf.why==="crash"&&Rm.dnf.lap===k?Rm.dnf:null; if(!h&&!d) continue; if(d&&(r.mpr||0)>k-1+d.at+0.001||h&&(r.mpr||0)>k-1+h[0]+0.001) continue;
      const ph=d?d.at:h[0]; let w=null; try{ w=MX.Time.holdWindow(LIVE.G,r.seat,k); }catch(e){} const W=whyLive(r.seat,k), Dc=MX.Course.dOfT(C,tauPr(k-1+ph));
      LP.armed=false; LP.k=k; LP.ph=ph; LP.kind=P.kind=d?"out":"remount"; LP.h0=w?w[0]:null; LP.h1=w&&isFinite(w[1])?w[1]:null; LP.hms=h&&isFinite(h[1])?h[1]:null; LP.Dc=Dc; if(Dc-P.D>2.5) P.Dc=Dc; if(W&&P.cz&&W.why!==P.cz.k){ P.cz.k=W.why; P.cz.o=-1; r.ct=null; } return; }
    if(!MX.Beat.armed(LIVE.G,r.seat)){ const o=r.ct&&rs[r.ct.o]; if(o&&o.ct&&o.ct.o===r.k) o.ct=null; r.crashPlan=null; r.livePlan=null; r.ct=null; } }
  function whyLive(seat,k){ try{ return MX.Causes&&MX.Beat&&MX.Beat.whyOf&&LIVE&&LIVE.G.tm.v===4?MX.Beat.whyOf(LIVE.G,seat,k):null; }catch(e){ return null; } }
  /* brief 98: TWO RIDERS REALLY TOUCH. r goes down over o. From about two seconds before it the two are brought together inside what a rider can do: the one ahead checks up (a setback, 3 m/s slower at most), r moves over beside him:
     level, bar to bar ("side"), or r's front wheel to o's back wheel ("clip": he runs into the back of him). Nothing the model decides moves: both are drawn behind their own schedule for a moment, as in any traffic. */
  function touchPlan(r,oi,P){
    const o=rs[oi]; if(!o||o===r||o.gone||o.crash){ return; } if(r.ct&&r.ct.o===oi&&T<r.ct.end) return;   /* (the two are in it together already: they both go down) */
    const dl=apart((r.Dl||0)-(o.Dl||0)), side=dl>-1.3, sd=Math.abs(r.lat-o.lat)>0.25?(r.lat>o.lat?1:-1):(o.lat>0?-1:1), ct={f:r.k,g:oi,P:P,want:side?0.12:-2.06,side:side,sd:sd,end:T+14}; if(P.bd!=null){ ct.side=Math.abs(P.bd)<1.1; ct.want=ct.side?0.12:P.bd>0?2.0:-2.0; }   /* (the bunch: level with him, or nose to tail, whichever they are already) */
    r.ct={o:oi,c:ct,end:ct.end}; if(!(o.ct&&T<o.ct.end&&!rs[o.ct.o].crash)) o.ct={o:r.k,c:ct,end:ct.end}; }
  /* the rider whose bike really is against his now (the along and across distances of a touch), or -1 */
  function mateNear(r){ let b=-1, bd=1e9; for(let q=0;q<rs.length;q++){ const o=rs[q]; if(o===r||o.gone||o.crash||o.onStart!==r.onStart) continue; const dD=Math.abs(apart(r.D-o.D)), dL=Math.abs(r.lat-o.lat); if(dD<2.1&&dL<(dD>1.7?0.75:1.06)&&dD+dL<bd){ bd=dD+dL; b=q; } } return b; }
  /* the bunch: whose bike he will go down against: the one who is nearest to him when it happens (the model knows where everybody is then), those who go down too first; [who, how far ahead of him (m)] */
  function bunchMate(r,tH,Dc){ let b=null, bc=1e9; const pile=LIVE.G.pile||[]; try{ for(let q=0;q<rs.length;q++){ const o=rs[q]; if(o===r||o.gone) continue; const d=apart(Dc-MX.Course.dOfT(C,tauPr(MX.Beat.progressAt(LIVE.G,o.seat,tH)))), dD=Math.abs(d); if(dD>7) continue; const c=dD*0.5+Math.abs(o.lat-r.lat)*0.6-(pile.indexOf(o.seat)>=0?3:0); if(c<bc){ bc=c; b=[q,d]; } } }catch(e){} return b; }
  /* the bunch of the first turn: the one of them whose bike he is against, or who lies right in front of him (6 m: he cannot stop), or -1 */
  function bunchNear(r){ let b=-1, bd=1e9; for(let q=0;q<rs.length;q++){ const o=rs[q], c=o.crash; if(o===r||o.gone&&!c||!(c?c.pile:o.crashPlan&&o.crashPlan.pile)) continue; const dD=apart(r.D-(c?(c.bD!=null?c.bD:c.D):o.D)), dL=Math.abs(r.lat-(c?(c.bL!=null?c.bL:c.lat):o.lat));
      if(c?dD>1.6||dD<-6||dL>1.4:Math.abs(dD)>2.3||dL>(Math.abs(dD)>1.7?0.75:1.06)) continue; if(Math.abs(dD)+dL<bd){ bd=Math.abs(dD)+dL; b=q; } } return b; }
  function bothDown(k,o){ if(!o) return false; if(o.crash) return true; const P=o.crashPlan; return !!(P&&P.cz&&P.cz.k==="contact"&&P.cz.o===k&&P.D-o.D<14); }
  function touchLeft(ct){ const f=rs[ct.f]; return (ct.P.D-f.D)/Math.max(5,f.v||0); }   /* (s to the touch) */
  function liveCrash(i,kind,t0,t1){
    const r=rs[i], ct=LIVE.ct; r.lastH0=t0; r.rmt=null; r.livePlan=null;
    if(!r.crash){
      r.crashPlan={kind:kind,s:r.s,lap:r.lapN,side:cornerSide(r.s)||(((r.seat*31+Math.floor(r.mpr||0))%2)?1:-1),hms:kind==="remount"&&isFinite(t1)&&t1<1e11?t1-t0:null};
      { const W=whyLive(r.seat,Math.floor(r.mpr||0)+1); if(W) r.crashPlan.cz={k:W.why,o:W.o>=0?rs.findIndex(x=>x.seat===W.o):-1,late:1}; }   /* (brief 98: a race opened in the middle of a fall: the model's reason still picks the kind of fall; it was not drawn, so the booth names none) */
      if(ct-t0<2500){ beginCrash(i); if(r.crash) r.crash.here=r.init&&r.D>0; }
      else { const c=r.crashPlan; r.crashPlan=null; r.tg=null; r.crash={T:T,lap:lapNo,kind:kind,s:c.s,cz:c.cz||null,hms:c.hms,tau:0,D:0,side:c.side,v0:Math.max(6,r.v||MX.Course.vOfD(C,Math.max(0,r.D))),lat:r.lat,down:1e9,th:r.fr?r.fr.th:0,fx:0}; }
    }
    const c=r.crash; if(!c) return;
    c.T=t0/1000; c.tau=tauPr(r.mpr||0); c.D=Math.max(0,MX.Course.dOfT(C,c.tau)); c.lap=Math.floor(r.mpr||0)+1;
    { const Dm=c.D; if(c.here&&Math.abs(r.D-Dm)<45){ c.D=Math.max(0,r.D); c.v0=clamp(c.vr||c.v0,VR0(r),CR.V_MAX); c.a=clamp(c.v0*c.v0/(2*Math.max(3,Dm-c.D)),2.6,9.5); } else { c.v0=Math.min(c.v0,10); c.a=null; } }   /* (N2: drawn behind the model's place, he goes down where he is, never in a jump to it: his bike slides there if it can) */ /* an unplanned fall (it starts at the model's moment): the bike slides at most about 6.7 m, so the remount (from where it lies) stays within a few tenths of the model's restart */
    LAY.lie(r,c,t0/1000);   /* (N2: the race is opened in the middle of a pile-up of the start: the same one) */
    if(kind==="remount"){ c.h1=t1/1000; c.down=Math.max(1.5,c.h1-A_RAMP-c.T); c.ex=Math.max(0,c.down-4.6); } else { c.down=1e9; c.ex=0; }   /* on the bike again A_RAMP before the model's restart (he lies longer to fill the hold) */
  }
  /* the crash script's clock: a long hold stretches the half second he lies face down (1.4..1.9 s of the script); the rest runs as written */
  function crashT(c){ let t=T-c.T; const ex=c.ex||0; if(ex>0&&t>1.4) t=t<1.9+ex?1.4+(t-1.4)*0.5/(0.5+ex):t-ex; return t; }
  function liveYellow(ct){
    const tm=LIVE.G.tm;
    if(LIVE.yk!==tm.k){ LIVE.yk=tm.k; try{ LIVE.yw=MX.Time.yellowWindows(LIVE.G); }catch(e){ LIVE.yw=[]; } }
    let on=null; for(const y of LIVE.yw){ if(y.from!=null&&ct>=y.from&&(y.to==null||ct<y.to)){ on=y; break; } }
    if(on){ if(!yellow||yellow.lap!==on.lap||yellow.c!==on.c){ const s=liveAt(on.lap-1+on.c).s, s0=liveAt(on.lap-1+on.c-on.z).s, s1=liveAt(on.lap-1+on.c+on.z).s;
        yellow={lap:on.lap,s:s,s0:s0,len:Math.max(4,MX.Course.wrap(C,s1-s0)),c:on.c}; marshalAt(s); } }
    else if(yellow){ yellow=null; if(marshal&&!rs.some(r=>r.crash)) marshal.grp.visible=false; }
  }
  /* one frame on the model's clock: T, every rider's progress and state, the crashes ahead (the director's "crash about to happen"), the crashes, the remounts,
     the pits, the laps, the yellow flag, the finish, the passes */
  function liveGo(r){ const LP=r.livePlan, c=r.crash; c.live=true; c.v0=clamp(c.vr||c.v0,VR0(r),CR.V_MAX); c.a=clamp(c.v0*c.v0/(2*Math.max(3,LP.Dc-c.D)),2.6,9.5); if(c.la) LAY.begun(r,c); c.lap=LP.k; c.tau=tauPr(LP.k-1+LP.ph);   /* (fix12: the rider's own speed; the braking that puts the bike ON the model's point) */
    if(LP.kind==="remount"&&LP.h1!=null){ c.h1=LP.h1/1000; c.down=Math.max(1.5,c.h1-A_RAMP-c.T); c.ex=Math.max(0,c.down-4.6); r.lastH0=LP.h0; } else { c.down=1e9; c.ex=0; r.outSeen=true; }
    r.livePlan=null; }
  function liveStep(dt){
    const tm=LIVE.G.tm, W=LIVE.walk; if(!tm||!W) return;
    const gct=+LIVE.clock()||0, clipOn=!!(SHOW&&SHOW.on); let ct=Math.max(0,clipOn?SHOW.ct:gct); const jump=!!LIVE.force||LIVE.ct>=0&&Math.abs(ct-LIVE.ct)>1500; LIVE.force=false;
    if(FC.on&&!clipOn&&!jump&&dt>0&&LIVE.ct>=0&&LIVE.fc!=null) ct=Math.max(0,ctFilter(LIVE,gct,dt)); else LIVE.raw=gct; LIVE.fc=ct;   /* (E4: the clock the riders are placed on is the game's, filtered on the even frame step) */   /* (number 14: in a clip the clip's clock; the game's own is asked all the same) */   /* a jump of the clock (a race picked up again, reduced motion, a long pause): placed at once */
    if(dt>0&&LIVE.ct>=0&&!jump) LIVE.rate+=(clamp((ct-LIVE.ct)/(dt*1000),0,12)-LIVE.rate)*Math.min(1,dt/0.4);   /* the clock's rate (race s per wall s, smoothed): 1 in the game, 0 while it waits */
    LIVE.ct=ct; T=ct/1000; const cl=!!(SHOW&&SHOW.on); if(!cl||SHOW.fin){ if(FIN&&FIN.joy&&(tm.flag==null||ct<tm.flag)) FIN.joy.watch(tm,ct); if(FIN) FIN.clock(ct); }   /* (the finish show: it knows the winner and his time about 4 s ahead) */
    let lp=-1;
    for(let i=0;i<N;i++){
      const r=rs[i], Rm=tm.r[r.seat]; if(!Rm) continue; r.fT=Rm.fin?Rm.fin.t:1e15;
      let pr=W.at(r.seat,ct); const st=W.state;
      if(st==="fin"&&Rm.fin) pr+=(ct-Rm.fin.t)/(tm.p*1000/0.55);   /* past his flag he rolls on, cooling down (as the 2D track does) */
      r.mpr=pr; r.mst=st; r.mprS=st==="run"&&tm.v===4&&MX.Beat&&MX.Beat.knotsOf?(b76on()||FC.on?boxPr(Rm,tm,ct):tm.lc?startPr(Rm,tm,pr,ct):null):null;   /* (E4: the knots' staircase is smoothed on every course, not only outdoors: the pace was stepping at every knot of the model, 20 spikes of acceleration a second) */
      if(st==="fin"&&Rm.fin&&EXIT&&EXIT.take(i,r,Rm,ct,jump)); else if(EXIT&&st!=="fin"&&r.ex) EXIT.drop(i,r); else   /* (number 13: from his flag on he rides home, the winner when his trick is over: r3d-exit.js) */
      if(FIN&&st==="fin"&&Rm.fin) r.mprS=FIN.after(i,r,Rm,ct,tm,Rm.fin.laps);   /* (number 12: where he is DRAWN past his flag: no more 45 % of his speed gone in one frame at the line, the winner on to his trick; r.mpr, the order and everything that reads it stay the model's) */
      if(jump){ r.init=false; if(r.prl) r.roll=false; PIL.clean(r); }   /* (N2: his plan at a pile-up ends with it: its last place drew him back to where he had waited, 200 m behind) */
      if(r.gone) continue;
      const LP=r.livePlan;
      if(LP&&r.crash&&!r.crash.live) liveGo(r);   /* a planned crash the motion zone has just started: the bike stops ON the model's crash point, down until its restart */
      if(st==="down"&&W.h0!==r.lastH0&&!(r.crash&&r.crash.kind==="out")) liveCrash(i,"remount",W.h0,W.h1);
      else if(st==="out"&&!r.outSeen){ r.outSeen=true; liveCrash(i,"out",Rm.dnf&&Rm.dnf.t!=null?Rm.dnf.t:ct,1e12); }
      else if(st==="pits"&&!r.crash){ r.gone=true; continue; }   /* out of cards: he pulls off at the line */
      else if(st==="run"&&!r.crash&&!r.crashPlan&&!r.livePlan&&((r.pt=(r.pt|0)+1)%4===0||r.pt<3)){ const k0=Math.floor(pr)+1; if(!livePlanOf(r,Rm,k0)) livePlanOf(r,Rm,k0+1); }   /* a crash ahead on this lap or just over the line: planned (the director looks ahead with it) as soon as the engine has it (fix12: tried every few frames) */
      else if(r.livePlan&&r.livePlan.armed&&(r.pt=(r.pt|0)+1)%3===0) fillPlan(r,Rm);
      const c=r.crash;
      if(c&&c.kind==="remount"&&T-c.T>=c.down&&!r.rmt&&!(tm.P&&tm.P.sm===1&&tm.P.RPT>0)){   /* (the motion zone puts him back on the bike this frame, where it lies): the soft start, timed on the model's restart (v36: not when the model itself rides him away from the stop over RPT ms, tm.P.RPT: he follows its progress from the restart, no second ramp and no catching up) */
        const tb=MX.Course.tOfD(C,c.D+slideOf(c.v0,c.a)), h1=c.h1!=null?c.h1:T+A_RAMP; let rho=C.Tlap/Math.max(1,tm.p);
        try{ const q0=W.at(r.seat,h1*1000+500), q1=W.at(r.seat,h1*1000+1500); if(q1>q0) rho=clamp(tauPr(q1)-tauPr(q0),0.2,4); }catch(e){}
        r.rmt={tb:tb,a:A_RAMP,rho:rho,tR:h1+Math.max(0,tb-(c.tau||tb))/rho}; }
      if(!r.crash&&(st==="run"||st==="fin")&&pr>lp) lp=pr;
    }
    /* the cards' order for level riders (the motion zone's rightOf) = the model's order now */
    const ord=rs.filter(r=>!r.gone&&!r.crash&&r.mpr!=null).sort((a,b)=>(b.mpr-a.mpr)||(a.k-b.k));
    rs.forEach(r=>{ r.cr=1e3; }); ord.forEach((r,j)=>{ r.cr=j; });
    /* the passes the tower shows (a rider moves up into the top 10 past a rider who is riding): the announcers' calls land with them */
    if(!jump&&!cl&&LIVE.ord&&dt>0){ const was=LIVE.ord; for(let j=0;j<Math.min(10,ord.length);j++){ const a=ord[j], ja=was.indexOf(a.seat), d=ord[j+1]; if(ja>j&&d&&was.indexOf(d.seat)>=0&&was.indexOf(d.seat)<ja){ shown("pass",{s:a.seat});
        if(j===0) CAMS.rpEvent("lead",a.k,{by:d.seat,place:1,lap:lapNo}); else if(j<=2&&lenLaps>1&&lapNo>=Math.ceil(lenLaps*0.6)) CAMS.rpEvent("podium",a.k,{by:d.seat,place:j+1,lap:lapNo}); } } }   /* brief 72: a pass for the lead, or for the podium late on: a replay of it */
    if(DIR&&!jump&&!cl&&LIVE.ord&&dt>0) DIR.order(LIVE.ord,ord,lapNo,lenLaps);   /* number 38: the other passes that mean something */
    LIVE.ord=ord.map(r=>r.seat);
    realLaps();
    if(lp>=0){ const nl=clamp(Math.floor(lp)+1,1,lenLaps); if(nl>lapNo||jump){ lapNo=nl; if(world.ctx.screen) world.ctx.screen(lapNo,lenLaps,null); } }   /* the leader's lap (the big screen) */
    liveYellow(ct);
    if(!cl&&!finished&&(tm.done||tm.v===4)&&tm.flag!=null&&ct>=tm.flag){ finished=true;   /* (mxbeat: a beat race knows its flag at the winner's line, long before the last rider is in) */ if(show) show.fire("done"); if(hooks.onFinish) setTimeout(()=>hooks.onFinish(),0); if(tm.win>=0){ shown("checkered",{s:tm.win}); CAMS.rpFinish(rs.findIndex(r=>r.seat===tm.win),{s:tm.win}); } }
  }
  // [/hook:live]
  /* number 14: put every rider where the clock now is, as a race picked up again is (setModel's own reset, without touching the race's flags): on = a clip begins (saves the clock's rate and the holeshot flag), off = it has ended */
  let clipSv=null; const WK=typeof WeakMap!=="undefined"?new WeakMap():null;
  /* a race that is not the live one (the pre-race show's look back at the race before, Show.keep): its walker, made once; clipFits(G): can the view's riders show it (the same seats, the same track) */
  function walkOf(G){ let w=WK&&WK.get(G); if(!w){ w=L1.wrap(MX.Time.walker(G),G); if(WK) WK.set(G,w); } return w; }
  const liveG=()=>{ const L=clipSv?clipSv.live:LIVE; return L?L.G:null; };   /* (the race the page is really in, also while a clip shows another one) */
  function clipFits(G){ if(!G||!G.tm||!G.tm.r||!MX.Time||!MX.Time.walker||!rs.length) return false; if(G===liveG()) return true; const n=G.tm.r.length, cl=castOf(G), R0=HOMES?HOMES.rs:rs; if(cl) return cl.length===n; if(n!==R0.length) return false; for(let i=0;i<R0.length;i++) if(!(R0[i].seat>=0&&R0[i].seat<n&&G.tm.r[R0[i].seat])) return false; return true; }
  /* THE CAST (the CEO, 2026-12-27: "It should have a memory of all the biggest plays ... of that particular race, like whether it's Heat 1 or Heat 2, and that the announcer should be talking about it, and you should be watching at the same time ... right now it's just still
     shots of a bike"). A race is shown again with THE MEN WHO RODE IT: before Heat 2 the picture has Heat 2's riders at the gate, so Heat 1 could not be played at all (its riders, names and bikes were gone) and the show had only standing pictures.
     castSay({G, cast: [the riders of that race, as V.setRace takes them]}): the page says who rode it; castMake: a second set of riders beside the race's own one (hidden; at most ONE spare set, the older one goes); castIn: the sets change places and the view is
     "in the race" (its own set, clock, flags and lap are put away); castBack: everything as it was, at the gate or in the race. Nothing of the race itself, its clock or a save is touched. The course and the world are the same (a race of the same day). */
  const CASTL=typeof WeakMap!=="undefined"?new WeakMap():new Map(); let CAST=null, HOMES=null, castMs=0, castN=0, castT=0;
  const castOf=G=>G&&G!==liveG()?CASTL.get(G)||null:null;
  function castSay(sp){ if(sp&&sp.G&&sp.cast&&sp.cast.length) CASTL.set(sp.G,sp.cast); }
  function castSoon(G){ if(!castOf(G)||HOMES||CAST&&CAST.G===G||castT) return; castT=setTimeout(()=>{ castT=0; try{ if(!HOMES&&running) castMake(G); }catch(e){} },140); }   /* (made while a card is on the screen: a few tenths of a second in one piece) */
  const setNow=()=>({R:R,rs:rs,RST:RST,N:N,list:list,meSeats:meSeats,redSeat:redSeat,LU:LU,GRID:GRID});
  function setPut(s){ R=s.R; rs=s.rs; RST=s.RST; N=s.N; list=s.list; meSeats=s.meSeats; redSeat=s.redSeat; LU=s.LU; GRID=s.GRID; }
  function castMake(G){ const cl=castOf(G); if(!cl||!C||!world||!R||!gate||!lastRace||V.lost||V.disposed||HOMES) return false; if(CAST&&CAST.G===G) return true; castDrop();
    const home=setNow(), keep=ridersKeep(), t0=now(); let ok=false;
    try{ list=cl.map(rowOf); N=list.length; meSeats=list.filter(r=>r.me).map(r=>r.s); redSeat=(list.find(r=>r.red)||{s:-1}).s;
      bikeEngines(lastRace); R=createRiders(list,Object.assign({year:lastRace.year,ser:lastRace.series},QUAL.options(LO))); R.grp.visible=false; scene.add(R.grp); LOOK.upgrade(R.grp); LOOK.receive(R.grp);
      gridBuild(); rs=mkRigs(); RST=list.map((r0,k)=>newState(k,r0)); LU=createLineup(N); LU.reset(lastRace.key||C&&C.name||"",lastRace.year,(gate&&gate.gw||0)/2+2.5);
      CAST=Object.assign(setNow(),{G:G,rows:false}); ok=true; }
    catch(e){ try{ console.warn("mxwar: the riders of the race before",e); }catch(x){} if(R&&R!==home.R) try{ scene.remove(R.grp); disposeTree(R.grp,true); }catch(x){} }
    setPut(home); ridersBack(keep); LOOK.upgrade(home.R.grp); castMs=Math.round(now()-t0); castN++; return ok; }
  function castClear(){ if(EXIT) EXIT.reset(); PIL.reset(); if(world&&world.props) world.props.reset(); if(world&&world.crew) world.crew.reset(); }
  /* own: another record of the men who stand at the gate now (their qualifying ride): the same set rides, only the view's state is put away */
  function castIn(G,own){ if(HOMES||!own&&(!CAST||CAST.G!==G)) return false; castClear();
    HOMES=Object.assign(setNow(),{mode:mode,T:T,lapNo:lapNo,lenLaps:lenLaps,finished:finished,flag:flag,yellow:yellow,holdInfo:holdInfo,lapPlan:lapPlan,lappedK:lappedK,shownHs:shownHs,FALLS:FALLS,G:G,own:!!own});
    if(!own){ R.grp.visible=false; setPut(CAST); R.grp.visible=true; LOOK.upgrade(R.grp); } R.shown.fill(0); if(R.dmg){ R.dmg.fill(0); R.looseF.fill(0); } if(HOME&&HOME.mesh) HOME.mesh.visible=false;
    mode="race"; finished=false; revOn=false; FALLS=[]; gate.set(1); gate.drop=1; gate.dropT=1; return true; }
  function castBack(){ const H=HOMES; if(!H) return false; castClear(); HOMES=null; if(H.own){ rs=mkRigs(); RST=list.map((r0,k)=>newState(k,r0)); LU.reset(lastRace.key||C&&C.name||"",lastRace.year,(gate&&gate.gw||0)/2+2.5); } else { R.grp.visible=false; if(CAST) CAST.GRID=GRID; setPut(H); R.grp.visible=true; LOOK.upgrade(R.grp); } R.shown.fill(0);
    mode=H.mode; T=H.T; lapNo=H.lapNo; lenLaps=H.lenLaps; finished=H.finished; yellow=H.yellow; holdInfo=H.holdInfo; lapPlan=H.lapPlan; lappedK=H.lappedK; shownHs=H.shownHs; FALLS=H.FALLS;
    if(mode==="gate"){ gate.set(0); gate.drop=0; gate.dropT=-1; if(gate.steel) gate.steel.position.y=0; T=0; lapNo=1; rs.forEach(r=>{ r.init=false; }); if(FIN) FIN.reset(); V.setFlag(H.flag); if(marshal) marshal.grp.visible=false;
      if(world.ctx&&world.ctx.screen) world.ctx.screen(0,lenLaps,null); CAMS.reset(); CAMS.setShot({type:"gate",subj:-1,pri:0,min:1e9,max:1e9}); }
    return true; }
  function castDrop(){ const c=CAST; if(!c||HOMES) return; CAST=null; try{ scene.remove(c.R.grp); disposeTree(c.R.grp,true); if(c.R.print&&c.R.print.tex) c.R.print.tex.dispose(); if(c.R.fine&&c.R.fine.tex) c.R.fine.tex.dispose(); }catch(e){} }
  /* a new race, the drop, another world: the show is over, the race's own riders are back and the spare set goes */
  function castStop(why){ if(castT){ clearTimeout(castT); castT=0; } if(!HOMES&&!CAST) return; try{ if(HOMES&&SHOW) SHOW.stop(why||"race"); }catch(e){} if(HOMES){ try{ clipSeek(false); }catch(e){} castBack(); } castDrop(); }
  /* N1: a replay that begins in the first seconds after the gate, before the picture cuts to it: the plan the field rode those seconds by (r3d-zip.js ahead), thought out in small bites by the men of that race; true: it is there, or there is nothing to do */
  function startSoon(sp,ms){ try{ const G=sp.G||liveG(); if(!C||!G||sp.only&&sp.only.length) return true; const live=G===liveG(); let its=!!CAST&&CAST.G===G;
      if(!live&&!its&&!HOMES&&castOf(G)&&castMake(G)) its=!!CAST&&CAST.G===G;   /* (2026-12-28, the owner: a replay of a start keeps the distances the race had: another race's riders are made now, as the cut would make them, and the plan their start was ridden by is thought out before the clip runs) */
      if(!live&&its&&!HOMES&&CAST.GRID&&CAST.GRID.rows>=2&&!CAST.rows){ const was=setNow(); setPut(CAST); try{ CAST.rows=true; rowsByStart(G,!!(G.tm&&G.tm.lc)); } finally{ setPut(was); } }   /* (two rows: placed by the start order now, as the cut would, so the plan is made for the rows they will stand in) */
      if(!live&&(!its||CAST.GRID&&CAST.GRID.rows>=2&&!CAST.rows)) return true; const go=()=>ZP.ahead(G,ms/1000,3)&&LAY.soon(ZP.soon());
      const s=live?HOMES:HOMES&&HOMES.G===G?null:CAST; if(!s) return go(); const was=setNow(); setPut(s); try{ return go(); } finally{ setPut(was); } }catch(e){ return true; } }
  V.showOver=function(){ try{ castStop("show"); }catch(e){} };   /* (show-ui.js: a show has ended) */
  function liveOn(G){ LIVE={G:G,walk:walkOf(G),clock:()=>0,ct:-1,rate:1,yk:-1,yw:[],ord:null}; const L=G.tm&&G.tm.rv; rvOf=null; if(L&&L.length){ rvOf={}; L.forEach(x=>{ rvOf[x[0]+"|"+x[1]]=x[2]; }); } }
  function clipSeek(on,G,sp){ if(!LIVE||!C||!R) return; const only=on&&sp&&sp.only&&sp.only.length?sp.only:null;   /* (only: the seats that are on the track in this clip, a man's own qualifying ride) */ if(on&&!clipSv) clipSv={rate:LIVE.rate,hs:shownHs,live:LIVE,rv:rvOf,flag:flag};
    if(on){ const lv=clipSv.live.G, want=G&&G!==lv?G:lv; if(HOMES&&HOMES.G!==want) castBack(); if(want!==lv&&!HOMES){ if(castOf(want)){ if(castMake(want)) castIn(want); } else if(mode==="gate") castIn(want,true); }
      if(LIVE.G!==want){ if(want===lv){ LIVE=clipSv.live; rvOf=clipSv.rv; } else liveOn(want); try{ MX.Course.road(C,slOn()); realLaps(); }catch(e){} }
      if(HOMES&&!HOMES.own&&!CAST.rows){ CAST.rows=true; if(GRID&&GRID.rows>=2) rowsByStart(want); } LIVE.rate=1; }
    else if(clipSv){ if(LIVE!==clipSv.live){ LIVE=clipSv.live; rvOf=clipSv.rv; try{ MX.Course.road(C,slOn()); realLaps(); }catch(e){} } LIVE.rate=clipSv.rate; shownHs=clipSv.hs; clipSv=null; castBack(); }
    holdInfo=null; lapPlan=null; lappedK=[]; yellow=null; if(marshal) marshal.grp.visible=false; rs.forEach(r=>{ r.mpr=null; r.mst=null; r.lastH0=null; r.lastK=null; r.outSeen=false; r.rmt=null; r.init=false; r.tg=null; r.boot=null; r.crashPlan=null; r.livePlan=null; r.crash=null; r.gone=!!(only&&only.indexOf(r.seat)<0); r.pt=0; if(r.prl) r.roll=false; PIL.clean(r); }); PIL.reset();
    if(EXIT) EXIT.reset(); LIVE.ord=null; LIVE.force=mode==="race"; }
  /* a lap's result: every rider rides from where they are to the new standings over the rest of the lap */
  V.lap=function(req){
    const S=makeShow();
    if(!C||!R){ S.fire("done"); return S; }
    if(show&&!show.ended) endShow();
    show=S; holdInfo=null; mode="race";
    const n=req.lap||lapNo;
    const alive=req.order1.filter(s=>!(req.dnf&&req.dnf.indexOf(s)>=0)&&rs[s]&&!rs[s].gone);
    const gg=MX.Course.gaps(alive,req.cnt1,C.Tlap,{base:0.5,extra:1.4});
    // [hook:motion]
    rs.forEach(r=>{ r.cr=1e3; }); alive.forEach((s,j)=>{ if(rs[s]) rs[s].cr=j; });   /* the cards' order this lap: who has the right of way when two riders are level */
    // [/hook:motion]
    const Tend=Math.max(T+8,lapStartT(n+1)-1.5), rate=1/Math.max(5,Tend-T);
    rs.forEach((r,i)=>{ const g1=gg[i]!=null?gg[i]:r.g+2.5; if(r.boot&&r.tg){ r.tg.g1=g1; return; } r.tg={g0:r.g,g1:g1,p:0,rate:rate}; });
    const scr=crashSpot(MX.Course.wrap(C,(req.sector!=null?req.sector:0.5)*C.L));
    (req.crashes||[]).forEach(c=>{ const r=rs[c.s]; if(!r||r.gone) return; r.crashPlan={kind:c.kind,s:scr,lap:n,side:cornerSide(scr)||(((c.s*31+n)%2)?1:-1),ck:c.ck||null,sev:c.sev!=null?c.sev:null,down:c.down||null}; });   /* (ck / sev / down: a test rigs the kind, the card gap and the hold; a game race never sends them) */
    /* out of cards (not a crash): rides this lap out, then leaves the track */
    (req.dnf||[]).forEach(s2=>{ const r=rs[s2]; if(r&&!r.crashPlan&&!r.crash&&!r.gone) r.leave=n; });
    if(req.yellow&&req.yellow.sector!=null){ const sy=crashSpot(MX.Course.wrap(C,req.yellow.sector*C.L)); yellow={s0:MX.Course.wrap(C,sy-16),len:46,lap:n,s:sy}; marshalAt(sy); }
    else if(yellow&&yellow.lap<n){ yellow=null; if(!rs.some(r=>r.crash)) marshal.grp.visible=false; }
    lapPlan={n:n,win:req.win,over:!!req.over,last:!!req.last,rank0:trackRank(req.win)};
    S.n=n; S.Tend=lapStartT(n+1); S.over=!!req.over;
    // [hook:stadium]
    if(n>=2&&world.ctx.screen) world.ctx.screen(n,lenLaps,null);   /* the big screen: the lap */
    // [/hook:stadium]
    if(finished){ const S2=S; setTimeout(()=>{ ["holeshot","pass","crash","yellow","line"].forEach(k=>S2.fire(k)); S2.fire("done"); },0); }   /* the leader already finished: nothing left to wait for */
    if(motion()==="off"){ rs.forEach(r=>{ if(r.tg){ r.g=r.tg.g1; r.tg.p=1; } r.init=false; }); renderOnce(); }
    return S;
  };
  /* where a crash can happen on the ground: a sector that falls on a jump (its face, the air, the landing) or a rhythm lane moves to just
     past it (the whoops are a fine place to go down) */
  function crashSpot(s){
    for(let k=0;k<C.feats.length;k++){ const f=C.feats[k]; if(f.k!=="jump"&&f.k!=="rhythm"&&f.k!=="step") continue; if(MX.Course.wrap(C,s-f.from+2)<(f.to-f.from)+6) return MX.Course.wrap(C,f.to+5); }
    if(MX.Course.airAt(C,s)) return MX.Course.wrap(C,s+25);
    return s;
  }
  /* THE ANNOUNCERS' SEAM (milestone 2 merge): hooks.shown(kind, info) is called when the picture shows a moment the commentators call (the booth's booth.shown: the game
     wires it to annShown): "holeshot" {s} (the leader into turn 1 on lap 1), "pass" {s} (the lap winner's first pass), "crash" {s, kind} (the bike goes down), "lapped" {s, by}
     (the leader rides past a rider a lap down), "checkered" {s} (the winner takes the flag). s / by = the game's seats. Called after the frame (a timeout), never inside it. */
  function shown(kind,info){ if(SHOW&&SHOW.on) return; if(hooks.shown) setTimeout(()=>{ try{ hooks.shown(kind,info); }catch(e){} },0); }
  function makeShow(){ const S={fired:{},waits:{},ended:false}; S.at=n=>S.fired[n]?Promise.resolve():new Promise(r=>(S.waits[n]=S.waits[n]||[]).push(r)); S.fire=n=>{ if(S.fired[n]) return; S.fired[n]=true; (S.waits[n]||[]).splice(0).forEach(f=>{ try{ f(); }catch(e){} }); }; S.done=S.at("done"); return S; }
  function endShow(){ if(!show) return; show.ended=true; ["holeshot","pass","crash","yellow","line"].forEach(k=>show.fire(k)); show.fire("done"); }
  function leaderIdx(){ let b=-1, bd=-1e9; const home=finished&&LIVE&&EXIT&&EXIT.on; rs.forEach((r,i)=>{ if(r.gone||r.crash) return; const d=home&&r.mpr!=null?r.mpr*C.L:r.D; if(d>bd){ bd=d; b=i; } }); return b; }   /* (number 13: the winner stays the first man though others roll past him on the way out) */
  function trackRank(seat){ if(seat==null||seat<0||!rs[seat]) return -1; const D=rs[seat].D; let k=0; rs.forEach(r=>{ if(!r.gone&&r.D>D) k++; }); return k; }
  /* waiting on the cards (a person's flip, a war): the riders ride on; the director looks at the war's riders */
  V.hold=function(o){ holdInfo=o||null; };
  /* the standings without a result (a race restored mid-way): gaps set at once, the clock at the start of that lap */
  V.standings=function(order,cnt,n){
    if(!C) return;
    const alive=order.filter(s=>rs[s]&&!rs[s].gone), gg=MX.Course.gaps(alive,cnt,C.Tlap,{base:0.5,extra:1.4});
    rs.forEach((r,i)=>{ r.g=gg[i]!=null?gg[i]:r.g+3; r.tg=null; r.init=false; });
    lapNo=Math.max(1,n||1); T=lapStartT(lapNo)+0.05; mode="race"; finished=false; gate.set(1); gate.drop=1; gate.dropT=1; lappedK=[]; shownHs=lapNo>1;
    CAMS.pickShot(true); renderOnce();
  };
  V.markOut=function(seat){ const r=rs[seat]; if(r) r.gone=true; };
  // [hook:motion]
  V.gateBoard=function(n){ if(gate&&gate.board) gate.board(n); if(LU) LU.stage(n); };   /* the starter's 30-second board (r3d-gatesteel.js): "board" up, "side" edge-on, anything else down */
  V.gate=function(){ castStop("gate"); FLY.stop("gate"); if(gate&&gate.board) gate.board(""); if(LU) LU.reset(raceKey(),null,(gate&&gate.gw||0)/2+2.5); mode="gate"; revOn=false; if(EXIT) EXIT.reset(); if(gate.steel) gate.steel.position.y=0; gate.set(0); gate.drop=0; gate.dropT=-1; T=0; lapNo=1; rs.forEach((r,k)=>{ r.lat=gridLat(k); r.latT=r.lat; r.vl=0; r.vlD=0; r.seam=null; r.vlS=null; r.al=0; r.alF=r.alV=0; r.ln=null; r.psi=0; r.sb=0; r.sbv=0; r.sd={}; r.jF=null; r.jR=null; r.jDone=null; r.jDz=null; r.jH=null; r.jN=null; r.jT=null; r.jG=false; r.jb=null; r.jy=0; r.rem=false; r.init=false; r.crash=null; r.crashPlan=null; r.livePlan=null; r.g=0; r.tg=null; r.smk=null; }); if(R&&R.dmg){ R.dmg.fill(0); R.looseF.fill(0); }   /* (number 8: every bike is whole at the gate) */ rs.forEach(r=>{ r.ly=null; PIL.clean(r); }); PIL.reset(); if(world&&world.dirt&&world.dirt.restart) world.dirt.restart();   /* (number 20: the night's memory as this race found it) */ CAMS.setShot({type:"gate",subj:-1,pri:0,min:1e9,max:1e9}); renderOnce(); };
  // [/hook:motion]
  /* brief 91: THE REV: every engine goes up to the limiter over the last ms of the wait (the sound: mxsound.js reads ENG.rev; the riders crouch and bounce, a puff of exhaust at every silencer). The game / the booth call it ms before the drop; V.revState() -> {on, t, len} (seconds). Nothing in the race changes */
  V.revUp=function(ms){ if(!C||mode!=="gate"||drawHold) return false; if(revOn) return true; revLen=clamp(+ms||2200,800,4000); revT0=now(); revOn=true; return true; };
  function revK(k,tw){ if(!revOn) return 0; const L=revLen/1000, tt=(now()-revT0)/1000-((k*0.6180339+0.37)%1)*0.3; return tt<=0?0:sstep(0,1,tt/(0.62*L)); }   /* the rider's rev: up over the first 62% of the window (his start up to 0.3 s after the others'), held on the limiter to the drop (mxsound.js uses the same shape) */
  V.setSafeFn=function(f){ safeFn=typeof f==="function"?f:null; safeV=null; safeT=-1e9; };
  V.revState=function(){ return {on:revOn&&mode==="gate",t:revOn?Math.max(0,(now()-revT0)/1000):0,len:revLen/1000}; };
  /* the gate drops: the pads fall, the clock starts (resolves once the riders are away) */
  V.drop=function(){
    // [hook:perf]
    if(drawHold&&warmHold){ const p=warmHold; return p.then(()=>V.drop(),()=>V.drop()); }   /* the warm hold: the gate drops once the race's shaders are ready */
    // [/hook:perf]
    return new Promise(res=>{
      if(!C){ res(); return; }
      castStop("drop"); FLY.stop("drop"); if(gate&&gate.board) gate.board(""); mode="race"; lapNo=1; T=0; finished=false; gate.dropT=now(); dropWall=gate.dropT; revOn=false; lappedK=[]; shownHs=false;
      if(MX.Engine&&MX.Engine.boom) try{ MX.Engine.boom(); }catch(e){}   /* brief 91: the BOOM: the steel gate slams down on the frame its pads start to fall (mxsound.js) */
      { const shot=CAMS.shot; if(shot&&shot.type==="gate"){ shot.why="start"; shot.min=5.5; shot.max=40; shot.pri=9.3; shot.t=0; shot.reason="the drop"; } }   /* (the start's wide shot goes on through the launch: the whole field, then the holeshot shot: r3d-cams.js rigStart) */
      if(motion()==="off"){ gate.set(1); renderOnce(); res(); return; }
      setTimeout(res,650);
    });
  };
  /* a timed race (20 minutes + 1 lap) knows its number of laps only when its clock has run out (beat.js tm.Lf): lenLaps, the estimate the race began with, was 1 to 3 laps short in most of them: the flagger waved the white and the
     chequered flag that much too early, the big screen's lap stood still, no replay came any more. Until it is known there are always two more laps to go; then it is the race's own number */
  function realLaps(){ const tm=LIVE&&LIVE.G&&LIVE.G.tm; if(!tm||tm.v!==4) return; const n=tm.fmt&&tm.Lf==null?Math.max(lenLaps,lapNo+2):tm.L; if(n>0) lenLaps=n; }
  V.setFlag=function(k){ const end=k==="checkered"&&flag!=="checkered"&&T>6; flag=k||null; if((k==="white"||end)&&MX&&MX.InterviewUI&&MX.InterviewUI.on&&MX.InterviewUI.on()) setTimeout(()=>{ if(V.disposed) return; if(LADY.early&&!ladyP&&ladyVoice()) ladyMake(true).then(()=>mateMake(true)); else mateMake(true); },1500); if(flagger){ flagger.grp.visible=true; flagger.setTex(flagT(flag||"green")); } };
  V.setRed=function(seat){ if(seat===redSeat) return; redSeat=seat; list.forEach(r=>r.red=r.s===seat); if(R) atlasRed(R,list); };
  V.setSpeed=function(){ /* real time only (the CEO, 21:10): Game speed never changes the race */ };
  V.lapDone=function(){};
  V.skip=function(){ endShow(); rs.forEach(r=>{ r.crashPlan=null; }); finished=true; };
  // [hook:live]
  /* V.setModel(G, {clock}) -> true when the race has a time model: the view rides its clock from now on (see the live seam above); a race under way (picked up
     again, a new screen) is placed at once, the gate down. V.setModel(null): the view's own clock. V.model() -> on. V.liveState(): the tests' look at it. */
  V.setModel=function(G0,o){
    castStop("model");
    LIVE=G0&&G0.tm&&MX.Time&&MX.Time.walker?{G:G0,walk:L1.wrap(MX.Time.walker(G0),G0),clock:(o&&typeof o.clock==="function")?o.clock:()=>0,ct:-1,rate:1,yk:-1,yw:[],ord:null}:null;
    if(world&&world.ctx&&world.ctx.screenFmt) world.ctx.screenFmt(G0&&G0.tm);   /* (the big screen: a race on the clock shows its minutes, not a guessed number of laps) */
    { const L=G0&&G0.tm&&G0.tm.rv; rvOf=null; if(L&&L.length){ rvOf={}; L.forEach(x=>{ rvOf[x[0]+"|"+x[1]]=x[2]; }); } }   /* brief 95 B: the rivals on this gate, for the cameras (r3d-cams.js actScan) */
    if(C&&R&&LIVE) rowsByStart(G0);
    if(C) MX.Course.road(C,slOn());   /* (brief 91: a race with the gate start goes by the start road as it is ridden, every other one by the road as traced, as ever) */
    if(!C||!R) return !!LIVE;
    rs.forEach(r=>{ r.mpr=null; r.mst=null; r.lastH0=null; r.lastK=null; r.outSeen=false; r.rmt=null; if(r.prl) r.roll=false; PIL.clean(r); }); PIL.reset(); if(EXIT) EXIT.reset();
    if(LIVE&&G0.phase!=="gate"){
      mode="race"; finished=false; holdInfo=null; lapPlan=null; show=null; lappedK=[]; yellow=null; gate.set(1); gate.drop=1; gate.dropT=1;
      if(marshal) marshal.grp.visible=false;
      rs.forEach(r=>{ r.init=false; r.tg=null; r.boot=null; r.crashPlan=null; r.livePlan=null; r.crash=null; r.gone=false; });   /* (N2: the look ahead at a fall goes with its plan: left behind, it kept the fall from being planned again and he went down in one step to the model's place) */
      liveStep(0); shownHs=T>0; CAMS.pickShot(true); renderOnce();
    }
    return !!LIVE;
  };
  V.model=()=>!!LIVE;
  V.liveState=function(){
    if(!LIVE) return null;
    return {ct:LIVE.ct,lap:lapNo,len:lenLaps,mode:mode,finished:finished,yellow:yellow?{lap:yellow.lap,s:+yellow.s.toFixed(1),len:+yellow.len.toFixed(1)}:null,marshal:!!(marshal&&marshal.grp.visible),
      riders:rs.map(r=>({s:r.seat,pr:r.mpr!=null?+r.mpr.toFixed(4):null,st:r.mst,D:+r.D.toFixed(2),Dm:r.mpr!=null&&C?+MX.Course.dOfT(C,tauPr(r.mpr)).toFixed(2):null,sb:+(r.sb||0).toFixed(2),crash:r.crash?r.crash.kind:null,ct:r.crash?+(T-r.crash.T).toFixed(2):null,down:r.crash?+(+r.crash.down).toFixed(2):null,plan:r.crashPlan?r.crashPlan.kind:null,rmt:!!r.rmt,gone:!!r.gone})),
      order:rs.filter(r=>!r.gone&&!r.crash).sort((a,b)=>(b.D-a.D)||(a.k-b.k)).map(r=>r.seat)};
  };
  // [/hook:live]

  /* ---------------- the frame clock (E4, 2026-12-27: "I want to be mesmerized as they're riding") ----------------
     What the picture shows must move by an EVEN step per drawn frame. Two things made it uneven: (1) the time step of a frame was the raw gap between two callbacks, so one late callback was a long step
     followed by a short one (a lurch and a hold: at 30 fps a bike at 25 m/s jumps 0.25 m for every 10 ms of jitter); (2) the race clock the riders are placed on (the game's wall clock, read when the frame
     happens to run) jittered the same way. Now the step is the TYPICAL gap of the last frames (an average that ignores hitches), within 20% of it; what the real clock is ahead or behind is paid back a
     little at a time (never more than 20% of a step per frame), and only a long hitch (over a quarter of a second) is taken in one go. The race clock the view places the riders on is the game's own
     clock run through a filter on that even step (liveStep): never more than 80 ms behind the real one, never more than 40 ms ahead of it, and a clock that waits stops the picture at once. VIEW ONLY:
     the model, the times and the results never see it. V._dbg.fcOn(false) turns it off for tests. */
  const FC={on:true,n:0,e:0,debt:0,bad:0,dtR:0,rs:[0,0,0,0,0,0,0],ri:0};
  function frameDt(raw){
    if(!FC.on||!(raw>0)) return raw;
    if(raw>0.25){ FC.debt=0; FC.bad=0; return raw; }   /* a long hitch (or a tab that was hidden): taken as it is */
    if(!FC.e){ FC.e=raw; return raw; }
    if(raw>FC.e*0.55&&raw<FC.e*1.75){ FC.e+=(raw-FC.e)*Math.max(0.04,0.4/(++FC.n+1)); FC.bad=0; } else if(++FC.bad>=6){ FC.e=raw; FC.bad=0; FC.debt=0; return raw; }   /* (a new rhythm: the quality ladder moved from 30 to 60 fps or back) */
    const ee=FC.e; let use=clamp(ee+clamp(FC.debt*0.05,-0.2*ee,0.2*ee),ee*0.8,ee*1.2);
    /* a frame that really was late (a missed vsync): the screen showed the old picture for whole refresh periods, so the picture moves on by whole periods, not by the jittery callback gap (a 50 ms frame is 3 periods) */
    { const P=1/60, k=Math.round(ee/P); if(raw>ee*1.3&&k>=1&&Math.abs(ee-k*P)<0.12*k*P){ const n=Math.max(k+1,Math.round(raw/P)); use=n*P; } }
    { const a=FC.debt+raw; use=clamp(use,a-0.08,a+0.04); FC.debt=a-use; } return use;   /* (N1: never more than 80 ms behind the real time nor 40 ahead of it, like the race clock below. A picture of 100 ms and three of 30, over and over: the even step stayed at 100, everything in the picture was told two and a half times the time that went by, and every flight was laid for a bike at a third of its speed) */
  }
  /* the race clock the riders are placed on: the game's clock (g, ms) run through the even step */
  function ctFilter(q,g,dt){
    const dR=FC.dtR>0?FC.dtR:dt; let rate=1;
    if(q.raw!=null&&dR>0){ const x=clamp((g-q.raw)/(dR*1000),0,12); FC.rs[FC.ri=(FC.ri+1)%7]=x; const m=FC.rs.slice().sort((a,b)=>a-b)[3]; rate=m>0.8&&m<1.25?1:m; if(x<0.02) rate=0; }
    q.raw=g; let c=q.fc+dt*1000*rate; c+=(g-c)*Math.min(1,dt*1.0); if(c>g+40) c=g+40; if(c<g-80) c=g-80; if(c<q.fc) c=Math.min(q.fc,g+40); return c;
  }
  /* ---------------- the loop ---------------- */
  function tick(t){
    raf=0; if(!running) return;
    if(document.hidden){ running=false; return; }
    /* real time even on a slow device (frames up to half a second apart still move the race on by their real length; the physics
       sub-steps); timeScale: tests only (never in the game) */
    const dtRaw=lastT?Math.min(0.5,(t-lastT)/1000):1/60; lastT=t; FC.dtR=dtRaw;
    const dt=Math.min(1.0,frameDt(dtRaw)*(V.timeScale||1));   /* (E4: the frame clock: an even step per drawn frame, see FC) */
    if(drawHold){ FC.dtR=0; if(C&&R&&LIVE&&mode==="gate") try{ ZP.gate(0.25); }catch(e){} raf=requestAnimationFrame(tick); return; }   /* the warm hold (perf): nothing moves and nothing is drawn until the race's shaders are ready */
    GUARD.frame(dt);
    const c0=now(); ZP.took=0;
    const off=motion()==="off";
    step(dt);
    if(!off||(stillT+=dt)>=2){ stillT=0; render(); drawnN++; }
    const ms=now()-c0; stats.ms=stats.ms*0.95+ms*0.05; stats.msMax=Math.max(stats.msMax*0.995,ms); stats.frames++;
    stats.ft.push(dt*1000); if(stats.ft.length>120) stats.ft.shift();
    // [hook:perf]
    if(!off) QUAL.adapt(dt,Math.max(1,ms-ZP.took));   /* the adaptive ladder, the benchmark, the riders' level of detail (r3d-quality.js) */
    // [/hook:perf]
    if(rollT>=0&&(rollT+=dt)>0&&(rollT>rollMax+(FGT.on?40:0)||!EXIT||!(EXIT.left()||FGT.on))){ V.show(false); return; }   /* (number 13: everybody is out: the picture rests under the results) */
    raf=requestAnimationFrame(tick);
  }
  function start(){ if(running||V.lost||V.disposed) return; if(document.hidden) return; running=true; lastT=0; FC.e=0; FC.n=0; FC.debt=0; raf=requestAnimationFrame(tick); }
  V.stop=function(){ if(SHOW) SHOW.stop("stop"); if(PRES) PRES.stop("hidden"); FLY.stop("hidden"); running=false; if(raf){ cancelAnimationFrame(raf); raf=0; } if(MX.Engine) MX.Engine.stop(); CAMS.replayCancel("stop"); };   /* (brief 72: a replay ends with the view: the Menu, a hidden tab, the results, a lost context) */   /* (the engines fade and go: the Menu, the results, a hidden tab) */
  V.show=function(on){ want=!!on; rollT=-1; if(on) start(); else V.stop(); };
  /* number 13: THE RESULTS ARE UP, the picture behind them goes on until the last man has left the track (sec at most), without the engines; then it rests, as it always did at once. false: nobody is on his way home (or motion is off, or the view is not running): the caller rests it */
  V.rollOut=function(sec){ if(!running||V.lost||!C||!EXIT||motion()!=="full"||document.hidden||!EXIT.left()) return false; rollT=0; rollMax=sec>0?sec:25; if(MX.Engine) MX.Engine.stop(); CAMS.replayCancel("stop"); return true; }; let rollMax=25;
  V.rolling=()=>rollT>=0&&running;
  const onVis=()=>{ if(V.disposed) return; if(document.hidden) V.stop(); else if(want) start(); }; document.addEventListener("visibilitychange",onVis); BOOT.off=()=>document.removeEventListener("visibilitychange",onVis);   /* (kept so that V.dispose can take it off: it held the whole view alive for ever) */
  V.resize=function(){
    const w=Math.max(1,Math.round(host.clientWidth)), h=Math.max(1,Math.round(host.clientHeight));
    // [hook:perf]
    const pr=QUAL.resize(w,h,W,H,LO);   /* the pixel ratio: a cap per device (TV, phone, Reduce effects) */
    /* the capture page has no game.js to call V.warm() while the gate shows: there the new race is warmed here, at the end of setRace, at its real size (the race and its frames are unchanged) */
    if(warmPending&&GL.DEMO&&C&&R&&!V.lost&&!/[?&]warm=(async|off)/.test(GL.location.search)){ renderer.setPixelRatio(pr); renderer.setSize(w,h,false); V.warmSync(); }   /* (?warm=async: tools test the game's own V.warm()) */
    // [/hook:perf]
    W=w; H=h; renderer.setPixelRatio(pr); renderer.setSize(W,H,false); cv.style.width=W+"px"; cv.style.height=H+"px";
    LOOK.resize(W,H,pr);
    cam.aspect=W/H; cam.updateProjectionMatrix(); CAMS.snap(); renderOnce();
  };
  function renderOnce(){ if(!C||V.lost) return; step(0); if(drawHold) return; render(); }   /* (the warm hold: placed, not drawn) */
  /* the end of the warm hold: the stadium's environment is captured now (its programs are ready), then the first frame */
  let drawnN=0, relN=0, relT0=0; V.fresh=()=>!!(C&&running&&relT0&&drawnN-relN<3&&now()-relT0<8000);   /* (the pages keep the loading picture until the first pictures of this race have really been drawn: never a black screen) */
  function releaseHold(){ drawHold=false; warmHold=null; relN=drawnN; relT0=now(); if(V.lost||!C) return; try{ if(LOOK.envCapture) LOOK.envCapture(); }catch(e){} renderOnce(); }
  function render(){
    LOOK.render(scene,cam,now()/1000);   /* the frame (through the post-processing slot when one is set) */
    if(PH.want) photoTake();   /* number 14: a still of this very frame (the buffer is valid until the task ends) */
    const inf=renderer.info.render; stats.calls=inf.calls; stats.tris=inf.triangles;
    stats.fpsN++; const tn=now(); if(tn-stats.fpsT0>1000){ stats.fps=stats.fpsN*1000/(tn-stats.fpsT0); stats.fpsN=0; stats.fpsT0=tn; }
  }

  /* ---------------- one step of the world ---------------- */
  const BW=new THREE.Matrix4(), keepCam=new THREE.Vector3();
  // [hook:sound]
  /* what the engine sounds read (getters: no allocation per frame); clock = the race clock's own step this frame (0 while it waits) */
  const ENG={ clock:0, dt:0, cam:cam, get st(){ return RST; }, get n(){ return N; }, get mode(){ return mode; }, get finished(){ return finished; }, get home(){ return !!(EXIT&&EXIT.on); }, get rev(){ return revOn&&mode==="gate"?clamp((now()-revT0)/revLen,0,1):0; }, get revSec(){ return revOn&&mode==="gate"?(now()-revT0)/1000:0; }, get revLen(){ return revLen/1000; }, get dropAge(){ return dropWall>0?(now()-dropWall)/1000:99; }, get replay(){ return CAMS.replaying(); }, get subj(){ return CAMS.subject(); }, get tier(){ return QUAL.tierName; }, get lo(){ return LO; }, get year(){ return lastRace&&lastRace.year?lastRace.year|0:0; }, get eng(){ return engList(); }, get venue(){ return C&&C.kind==="outdoor"?"outdoor":"stadium"; }, get cls(){ try{ const S0=lastRace&&lastRace.season?lastRace.season():null; return S0&&S0.cls?S0.cls:""; }catch(e){ return ""; } } };   /* (brief 67: the season's year picks 4-stroke or 2-stroke engines, the venue the room: a stadium's slap and crowd or open-air wind) */
  // [/hook:sound]
  function step(dt){
    if(!C||!R) return;
    const tw=now()/1000; let racing=mode==="race";
    CAMS.preStep();   /* brief 72: the live riders' bone rows and drawn state a lite replay borrowed last frame are given back first */
    // [hook:live]
    let T0=T;   /* (the race clock before this frame: dtP below) */
    if(SHOW){ const h0=HOMES; SHOW.pre(dt); if(HOMES!==h0){ racing=mode==="race"; T0=1e12; } }   /* (the riders of another race have just come or gone, THE CAST: they are only placed in this frame) */   /* number 14: the clip's clock, or its camera search */
    if(LIVE&&racing) liveStep(dt);   /* a time-model race: the model's clock (the lap loop below is the view's own clock) */
    const dtM=LIVE&&racing?Math.max(0,T-T0):dt;   /* the motion zone's time step: the race clock's OWN step this frame, as the speed plan's below (N1: it was the picture's step times a smoothed rate: whenever a picture came early or late, and in the first half second of every slow motion, a man went along the road by one time and across it by another, and the solid bikes braked him by a third) */
    ENG.dt=dt;
    const dtP=LIVE&&racing?Math.max(0,T-T0):dt;   /* the speed plan's step (the milestone 2 motion hotfix, below): the race clock's OWN step this frame, exact (the schedule moved by exactly this much race time;
                                                      the smoothed rate in dtM lags a clock that stops or starts again): 0 while the clock waits (nobody moves, the plan waits), its whole step from the frame it runs again */
    // [/hook:live]
    if(racing&&dt>0&&!LIVE){
      T+=dt; updateGaps(dt);
      /* the leader starts a lap: the cards of that lap turn (the game); the end of the last lap is the checkered flag */
      while(!finished&&T>=lapStartT(lapNo+1)){
        if(show) show.fire("line");
        if(lapNo>=lenLaps||(lapPlan&&lapPlan.over&&lapPlan.n>=lapNo)){ finished=true; if(show) show.fire("done"); if(hooks.onFinish) setTimeout(()=>hooks.onFinish(),0); { const Lw=leaderIdx(); if(Lw>=0){ shown("checkered",{s:rs[Lw].seat}); CAMS.rpFinish(Lw,{s:rs[Lw].seat}); } } break; }
        if(show) show.fire("done");
        lapNo++;
        // [hook:stadium]
        if(world.ctx.screen) world.ctx.screen(lapNo,lenLaps,null);   /* the big screen: the lap */
        // [/hook:stadium]
        const n=lapNo; if(hooks.onLap) setTimeout(()=>hooks.onLap(n),0);
      }
    }
    if(gate&&gate.steel&&racing&&mode==="race"&&C.kind!=="outdoor"&&T>3.1&&gate.steel.position.y>-8.4) gate.steel.position.y=-8.5;   /* brief 91 round 1: the START tower's inner leg stands on a racing lane of a stadium (the start is 14 m from lane A): the steel is down for the rest of the race once the start shot has sunk it (r3d-cams.js towerStays) */
    if(gate&&racing){ if(gate.fall) gate.drop=gate.fall(T,rs,RST,gate); else { const a=gate.dropT>0?clamp((now()-gate.dropT)/340,0,1):1; if(a!==gate.drop){ gate.drop=a; gate.set(a); } } }   /* (the gate team: the frames fall back toward the riders on the race clock, r3d-gatesteel.js) */
    const atGate=mode==="gate"; if(atGate&&dt>0){ CR.warmUp(); ZP.gate(); } if(dt>0&&(atGate||T<11)) LAY.tick(); if(dt>0&&(atGate?!LAY.busy():racing&&LIVE)) PIL.warm();   /* (number 8: the falling body's code is ready before the first fall) */
    if(FX&&FX.early) FX.early(atGate||(mode==="race"&&T<3.2));   /* brief 91 round 2: the big dust pool of the Fire TV tier is for the revs and the first 3 s only */
    // [hook:motion]
    /* THE MOTION (the motion specialist, milestone 2): how the race MOVES. The engine and the cards decide each rider's race distance (his gap to
       the leader's schedule: r.Dl, the LOGICAL distance); the view only PLACES the riders round it, so the order at the line, the lap times and
       the standings are untouched:
       - PACK SPACING: a setback r.sb >= 0 holds a rider back from his logical distance while another rider is in his way (bikes never ride through
         each other: the one behind yields, the one in front never moves for him), then lets him catch up gently: r.D = r.Dl - r.sb is what is
         drawn. Once the riders are spread (every lap ends with the cards' gaps, 4 m and more apart) the setbacks are 0 and r.D = r.Dl.
       - THE LATERAL LINE is a critically damped follower (tau 0.35 s, at most 4 m/s^2 sideways, never faster sideways than about 0.42 x the
         speed: no sliding at walking pace) toward a line that keeps riders on their side of each other (hysteresis: you stay on the side you are
         on; a pass picks its side and keeps it), instead of the old bang-bang chase at a 2.4 m/s clamp (the crab-walk).
       - THE GRID: fixed slots in staggered rows (gridBuild), no passing pushes at the gate or on the start straight: the riders hold their lanes as
         the start narrows and queue into turn 1 through the setbacks (the funnel), the racing line takes over into turn 1.
       - A fallen rider and his bike are HARD obstacles (never inside 1.45 m of them while level with them) and the riders slow through the crash.
       - THE REMOUNT rides on from where the bike lies, from a stop (r.rem: no teleport, no snap to the racing line). */
    if(EXIT&&racing) EXIT.step(LIVE?dtP>0?dtP:rollT>=0?dt:0:dt);   /* (number 13: the men who are home; under the results the race's clock stands still, they roll on by the wall's) */
    fallBud=LO||QUAL.tierName==="firetv"?6:12; if(racing&&LIVE&&!PIL.no){ try{ PIL.step(dtP); }catch(e){ PIL.no=true; console.warn("pile-up:",e); } } else if(PIL.on) PIL.reset();   /* (who lies where: r3d-pile.js) */
    ZP.step(racing&&!atGate&&LIVE?T:-1,dt);   /* (N1: who is on the plan of the start) */
    const ordA=[];
    for(let i=0;i<N;i++){
      const r=rs[i]; if(r.gone&&!r.crash) continue;
      if(r.ex){ if(EXIT.api.st(i)===2) EXIT.put(i,r); else { r.Dlp=r.Dl; r.Dl=r.Db=r.exD; r.sb=0; r.sbv=0; ordA.push(r); } continue; }
      if(r.crash&&r.crash.kind==="remount"&&T-r.crash.T>=r.crash.down){ /* back on the bike where it lies: the logical distance becomes the bike's, he rides on from there from a stop */
        const c=r.crash, SI=CR.slideInfo(c.v0,c.a), hw0=(r.fr&&r.fr.hw)||4; r.g=T-MX.Course.tOfD(C,c.D+SI.end); r.lat=clamp(c.lat+c.side*Math.min(SI.lm,0.9*SI.ts),-hw0+0.6,hw0-0.6); r.upD=c.bD!=null?c.bD:null; if(c.bL!=null) r.lat=c.bL;
        r.crash=null; r.boot={t:0}; r.init=false; r.rem=true; r.sb=0; r.sbv=0; r.vlS=null; r.vl=0; r.al=0; r.alF=r.alV=0; r.ln=null; r.psi=-c.side*0.18; r.psiHold=0.8; r.pa=0; r.jF=null; r.jR=null; r.jDone=null; r.jDz=null; r.jH=null; r.jN=null; r.jT=null; r.jG=false; r.jb=null; r.jy=0; r.czone=0; PIL.clean(r); r.roll=false; }
      if(r.crash&&r.crash.kind==="out"&&(r.crash.St&&r.crash.St.done?(T-r.crash.T>r.crash.St.tGone||lapNo>r.crash.lap+1)&&(lapNo>r.crash.lap+3||!inPicture(r)):lapNo>r.crash.lap+1)){ r.crash=null; r.gone=true; hideRider(R,i); continue; }   /* cleared after the yellow lap */
      if(r.leave&&lapNo>r.leave&&!r.crash){ r.gone=true; r.leave=0; hideRider(R,i); continue; }
      const tau=atGate?0:tauOf(i), d0=MX.Course.dOfT(C,Math.max(0,tau));
      const Db=atGate?0:d0;   /* (brief 91, NO DELAY: the old D held the front row 0.95 m back for the clock's first 0.95 m (the rear wheel spinning, not drawn): the front row stood still for the first 0.2 to 1 s after the drop; now the first metre is drawn as it happens) */
      r.Dlp=r.Dl; r.Db=Db; r.Dl=Db-gridBack(r.k)*(1-sstep(0,60,Math.max(0,d0)));   /* the second row starts 2.3 m back; the offset fades over the first 60 m (r.Dlp: last frame's, for the logical speed) */
      if(LIVE&&racing){ if(r.crash||r.rem||r.boot) r.pk=1; else if(dtP>0){ const pw=r.tauP==null||r.ct||r.mst==="fin"||r.crashPlan&&r.crashPlan.D!=null&&r.crashPlan.D-Db<90?1:clamp((tau-r.tauP)/dtP/(C.rate||1),0.6,1.1); r.pk=(r.pk||1)+(pw-(r.pk||1))*Math.min(1,dtP/1.1); } r.tauP=tau; r.Dl+=ahead(C,Db,r.pk||1); }   /* (N1: nobody loses his time in the air: r3d-short.js) */
      if(r.upD!=null){ if(r.rem&&LIVE&&racing){ r.sb=r.Dl-r.upD; r.D=r.upD; } r.upD=null; }   /* (N2: he rides on from where his bike stands and makes up what he lost on the model's place, or waits for it: he used to be put on the model's place in one picture, up to 10 m further on in a pile-up) */
      if(r.sb==null) r.sb=0;
      ordA.push(r);
    }
    /* who yields to whom: a rider clearly AHEAD as drawn (more than 1 m) is never driven through; two riders LEVEL as drawn (within 1 m)
       merge in the cards' order (the one the cards put behind lets the other in: the funnel into turn 1 and every merge sort themselves by the
       race's real order, nobody is buried by a tie). Processed front to back as drawn last frame; a rider not yet placed this frame counts
       where he was drawn last frame. The distance is measured along the rider's own line (the inside of a hairpin is shorter). */
    for(let a=0;a<ordA.length;a++){ const r=ordA[a]; r.Dq=r.D; }
    const slY=racing&&!atGate&&slOn()&&SLN?SLN.e:-1;   /* (brief 91: up to here, the open straight of the start, a rider who gives way only stops gaining speed, he never brakes) */
    ordA.sort((a,b)=>(b.Dq-a.Dq)||(b.Dl-a.Dl)||(a.k-b.k));
    for(let a=0;a<ordA.length;a++){
      const r=ordA[a], live=racing&&dt>0&&(r.init||r.rem)&&!atGate, plan=live&&dtP>0;   /* (plan: the speed plan runs this frame; [hook:live] not while the race clock waits) */
      const still=!live&&!!LIVE&&racing&&(r.init||r.rem)&&!atGate;   /* ([hook:live] a frame of no time for a rider already drawn: renderOnce, as the game lays its page out after every batch of cards (V.resize at the same size):
                                                                          he stays where he is drawn and his plan with him; only a rider not yet drawn is placed (a new race, a race picked up again, a jump of the clock) */
      if(r.ex){ r.Dp=r.init?r.D:r.exD; r.D=r.P=r.exD; const lx=MX.Course.atD(C,Math.max(0,r.D),tmpO); r.onStart=lx.onStart; r.s=lx.onStart?0:lx.s; r.lapN=lx.lap; continue; }
      let sb=r.crash?r.sb:0; const zb=r.zp&&!r.crash?ZP.along(r,T,live?dtP:0):null;
      if(zb!=null){ sb=zb; r.nF=0; r.qV=null; r.jG=false; r.jT=null; r.vAir=null; r.sba=0; if(plan){ const vl=clamp((r.Dl-r.Dlp)/dtP,0,40), aR=r.vlS!=null?clamp((vl-r.vlS)/dtP,-40,40):0; r.aRw=aR; r.aSc=(r.aSc||0)+(aR-(r.aSc||0))*Math.min(1,dtP/0.12); r.vlS=vl; } }   /* (N1: his place in the field's own plan of the start, r3d-zip.js) */
      else if(!r.crash&&!atGate){
        let need=0, nF=0, vS=1e9, vB=1e9, inside=0, hb=0, tl=9; const ct=r.ct;   /* (hb, brief 98: the setback this rider needs for the touch) */
        if(ct){ const o2=rs[ct.o]; if(T>ct.end||r.crash||!o2||o2.gone||o2.crash||!ct.c.P||(!rs[ct.c.f].crashPlan&&!rs[ct.c.f].crash)) r.ct=null; else { tl=touchLeft(ct.c); const pl0=ct.c.P.pile; if(tl<(pl0?6.5:C.kind==="outdoor"?3.4:2.6)) hb=Math.min(pl0||C.kind==="outdoor"?SBMAX:4.8,(o2.sb||0)+(ct.c.f===r.k?1:-1)*(apart(rs[ct.c.f].Dl-rs[ct.c.g].Dl)-ct.c.want)); } }
        const Lf=2.15+0.05*Math.max(0,r.v||0), kr=(r.fr&&r.fr.k)||0, sb0=r.sb||0, vr=Math.max(0,r.vi!=null?r.vi:(r.v||0));   /* nose to tail: the footprint (2 m) and a gap that grows with the speed (0.9 m at 15 m/s); more round a tight turn (the bikes are turned against each other) */
        r.qV=null; let Tf=0, nA=null, nd=1e9; if(plan&&!r.air&&!r.onStart){ for(let q=0;q<C.arcs.length;q++){ const A=C.arcs[q], u=MX.Course.wrap(C,A.a-(r.s||0)); if(u<14) Tf=Math.max(Tf,(A.b-A.a)/Math.max(4,vr)); if(u<nd){ nd=u; nA=A; } } Tf=Math.max(Tf,hop(r,C,MX.Course,vr)); }   /* a take-off within 14 m: the flight's time (a flight keeps its speed, so the plan covers it before the lip) */
        const vlP=plan&&!r.rem&&r.Dlp!=null?clamp((r.Dl-r.Dlp)/dtP,0,40):0;
        for(let b=0;b<ordA.length;b++){ if(b===a||(!live&&b>a)) continue; const o=ordA[b]; if(o.crash) continue;   /* (a placement frame: only against the riders already placed) */
          if(r.ct&&r.ct.o===o.k&&tl<(r.ct.c.P&&r.ct.c.P.pile?3:1.9)) continue;   /* (brief 98: these two do not keep their distance) */
          const oD=b<a?o.D:o.Dq, lead=apart(oD-r.Dq);   /* (o.D: placed this frame; o.Dq: where he was drawn last frame) */
          if(!(lead>1.25||(lead>=-1.25&&rightOf(o,r)))) continue;   /* he has the right of way over r */
          const ah=apart(oD-r.Dl), dl=Math.abs(o.lat-r.lat), cq=(1+0.4*Math.abs(kr))/Math.max(0.45,1-kr*(o.lat+r.lat)*0.5), Lq=Lf*(1-sstep(0.70,0.752,dl))*cq;   /* (the footprint is 0.75 m wide; N1: in a turn the way on his own lane, no more: it used to keep up to 1.8 m more than wheel to wheel in a hairpin, one man after the other, and the tail of the pack came to a walk there) */
          const dlp=Math.min(dl,Math.abs(o.lat-r.lat+((o.vl||0)-(r.vl||0))*0.35),o.latT!=null&&r.latT!=null?Math.abs(o.latT-r.latT):9), Lp=Lf*(1-sstep(0.70,0.752,dlp))*cq; if(Lp<=0.001||ah>Lp+16) continue;   /* the plan: where the two lines will be in 0.35 s or are heading (a rider moving into his lane, two lines squeezed into one, is planned for before they meet), 16 m up his lane */
          if(Lq>0.001&&ah<=Lq){ const nd=Lq-ah; if(nd>need) need=nd; if(nd>nF&&(o.fT||1e15)<=(r.fT||1e15)) nF=nd; }
          if(plan){ const vo=b<a?Math.max(0,(o.D-o.Dp)/dtP):Math.max(0,o.vi!=null?o.vi:(o.v||0)), gap=ah-Lp+sb0, gp=gap-0.15-0.03*vr-Math.max(0,vr-vo)*Tf;   /* his speed as drawn; the free road to his tail as drawn; less a margin and what a flight ahead would close */
            let vs=gp>0?vo+Math.sqrt(8*gp):vo+gp/0.35, qv=vo, qg=gp;
            if(b<a&&o.qV!=null&&!o.ex){ const g2=gp+Math.max(0,o.qD-oD), v2=g2>0?o.qV+Math.sqrt(8*g2):o.qV+g2/0.35; if(v2<vs){ vs=v2; qv=o.qV; qg=g2; } }   /* (N1, step 6: HE LOOKS PAST THE MAN AHEAD: that one has to slow down for somebody himself (o.qV, o.qD: to what speed, where). Each braked only when the one before him already did, the fourth in the row at 2.5 g) */
            const bh=lead<-0.3; if(bh) vs=Math.max(vs,0.75*vlP);   /* (N1, step 14: NOBODY STANDS STILL FOR A MAN BEHIND HIM. The race had the one behind ahead already, so the one in front waited for him; he could not get by, there was a bike in his way: four men stood in Columbus' first hairpin for two seconds, two of them in each other. He eases off a little and rides on, the other finds his way beside him) */
            if(vs<vS){ vS=vs; vB=vo; r.qV=qv; r.qD=r.Dl-sb0+qg; } if(!bh&&Lq>0.001&&sb0<Lq-ah) inside=Math.max(inside,Lq-ah-sb0); } }   /* the fastest he can be and still slow (4 m/s^2) to his speed at his tail; closer, slower than him (the gap opens) */
        const vP=!plan||!LIVE||r.ct&&tl<4&&sb0<7?-1:PIL.speed(r,vlP,vr,sb0,vS,vB,inside,dtP,nA&&nd<4+1.2*vr&&!r.prl?1.04*nA.vx*(C.rate||1):0,Math.min(99,((r.fT||1e15)-LIVE.ct)/1000,r.livePlan&&r.livePlan.h0!=null?(r.livePlan.h0-LIVE.ct)/1000:99));   /* (past a fall he has a speed plan of his own, and no 6 m limit: r3d-pile.js) */
        if(vP>=0){ r.nF=nF; r.sbv=vlP-vP; sb=sb0+r.sbv*dtP; r.vlS=vlP; r.jG=false; r.jT=null; }
        else if(plan){
          r.nF=nF;
          /* (hotfix, QD milestone 2 defect 2: the yield was an invisible wall, 177 one-tick stops in 332 s, 13 of them in the air) SPEED PLANNING, like a rider: the setback's rate
             sbv (how much slower than his schedule he is drawn) changes at most 7 m/s^2 when he brakes (up to 20 for a moment once he is inside the bike ahead) and 5 m/s^2 when he lets
             go; he plans for the bike ahead in his lane (above: its speed, a small margin, a flight ahead, a rider moving into his lane), is never drawn slower than 40% of his own speed
             (a slower rider's in his way, never under 25%: never a stop), and in the air flies his arc at its own speed (no hang, no floating). The last resort is a little overlap for a
             moment, never a freeze.
             [hook:live] On the time model's clock the plan runs in race seconds (dtP: the clock's own step this frame; his schedule's speed, the braking and the setback all on it, so a
             race clock that eases into a wait slows the whole picture alike), and the setback never passes SBMAX (the tower's place: a rider who finds no room squeezes through). */
          const cz=r.czone||0, vl=r.rem||r.Dlp==null?0:clamp((r.Dl-r.Dlp)/dtP,0,40);   /* his schedule's speed this frame */
          let vt=vl, sbv=r.sbv||0;
          /* (brief 74, defect 3: THE TURN-1 LURCH) his schedule's speed can STEP: a slow starter's funnel line (gate -> turn 1, beat.js) meets the lap's pace at turn 1 at a
             different rate (+64% in one frame for the last row; -60 m/s^2 outdoors). A step beyond 20 m/s^2 is taken into the setback at once (up) or out of it (down, as far as
             it goes), and the plan below lets it go at its usual 5 m/s^2: the bike gathers speed over half a second instead of being kicked. A drawn-only lag of a few tenths of
             a metre (and, for a drop, up to 0.8 m ahead for a moment, coming back at about 1.5 m/s); only on lap 1 round turn 1, where the funnel meets the lap; the model's numbers,
             places and times are untouched */
          const h1=C.hsD||0, w1=r.Dl>h1-30&&r.Dl<h1+60&&r.Dl<(C.D1||1e9), sbF=w1?-0.8*(1-sstep(h1+25,h1+60,r.Dl)):r.jG?-2.2:0;
          if((w1||LIVE&&!r.rem&&!r.boot&&r.mst!=="fin")&&r.vlS!=null&&!r.air){ const dv=vl-r.vlS, lim=(w1?20:16)*dtP, up=(T<2?20:12)*dtP; if(dv>up) sbv+=Math.min(dv-up,4); else if(dv<-lim){ sbv+=Math.max(dv+lim,-4); if(!w1) r.jG=true; } }   /* (17b: and at every other step of his schedule: the model's pace changes from knot to knot, 10 to 20 km/h in one picture at the line after lap 1) */   /* (at most 4 m/s of a step: a lag of 1.6 m at most; a bigger step (a rider let out of a stopped queue) is only softened, never turned into a long lag that would park him at the cap) */
          const bq=b76on(), sy=slY>0&&r.lapN<=1&&r.D<slY&&cz<=0; { const aR=r.vlS!=null&&!r.rem?clamp((vl-r.vlS)/dtP,-40,40):0; r.aRw=aR; r.aSc=(r.aSc||0)+(aR-(r.aSc||0))*Math.min(1,dtP/0.12); }   /* (brief 76: his schedule's own acceleration, smoothed over 0.12 s) */
          r.vlS=r.rem?null:vl;
          if(sb0<0) vt=vl-Math.min(-4*sb0,(r.jG?Math.min(0.7,0.08+0.6*(-sb0)):Math.min(1.5,0.15+2*(-sb0)))+0.9*Math.max(0,-sb0-2.2)); else if(r.jG&&r.jT==null) r.jG=false;   /* (ahead of his schedule after a drop: back onto it gently) */
          if(cz<=0&&sb0>need){ const ex=sb0-need; vt=vl+Math.min(ex>4?2.6:1.8,0.2+ex*1.5,4*ex,spare(r,vl,nA,nd)); }   /* catching up: gently (1.8 m/s faster than the clock, 2.6 m/s when far back) */
          { const nw=Math.max(9,0.85*vr); if(nA&&nd<nw&&vr>4&&!(r.crashPlan&&r.crashPlan.A===nA)&&r.mst!=="fin"&&!r.rem&&!w1){ const rt=C.rate||1; if(!r.jN||r.jN.A!==nA||r.jN.lap!==r.lapN){ const tl=nd/Math.max(5,vr); r.jN=jumpHow(r,nA,nA.vx*rt,tl+(nA.b-nA.a)/(nA.vx*rt)); r.jN.lap=r.lapN; const vn=nA.vx*rt, pF=jumpPlan(r,nA,r.jN,vn,0.92,1.08); r.jN.vF=pF.v; r.jN.dF=(pF.dx||0)+pF.d; }
              const w=1-sstep(1.5,nw,nd), dv=Math.min(clamp(r.jN.vF-vl,-0.16*vl,0.12*vl),(sb0+1.9)*nA.vx*rt/(nA.b-nA.a))*w; if(dv<-0.1) vt=Math.min(vt,vl+dv); else if(dv>0.1&&cz<=0&&!r.ct){ r.jG=true; if(sb0>-0.9) vt=Math.max(vt,vl+dv); } } }   /* (number 17: he sets his speed for this jump) */
          if(r.jT!=null){ const u=T-r.jT; if(!(u>=0&&u<1.5)) r.jT=null; else if(!r.air&&cz<=0&&!r.ct&&!w1){ const w=1-sstep(0.55,1.35,u); if(r.jmv<0) vt=Math.min(vt,vl+r.jmv*w); else if(r.jmv>0){ r.jG=true; const g=Math.min(r.jmv*w*clamp((sb0+2.2)/0.8,0,1),spare(r,vl,nA,nd)); if(g>0.02) vt=Math.max(vt,vl+g); } } }   /* (number 17: out of a perfect landing he gains, out of a bad one he has to build his speed again) */
          if(r.yl>0&&!r.air){ if(sb0<r.yl-0.05) vt=Math.min(vt,vl-Math.min(1.8,0.3+(r.yl-sb0)*1.4)); else if(sb0<r.yl+0.5) vt=Math.min(vt,vl); }   /* (the blue flag: he shuts the gas for a moment and lets him go: r3d-lines.js) */
          if(cz>0) vt=Math.min(vt,vl-2.6*cz); if(r.crashPlan&&r.crashPlan.hit>=0) vt=Math.min(vt,PIL.late(r));   /* a crash ahead: slower through it (up to 2.6 m/s), made up afterwards */
          if(r.ct&&tl<(r.ct.c.P&&r.ct.c.P.pile?6.5:C.kind==="outdoor"?3.4:2.6)){ if(hb>sb0+0.04) vt=Math.min(vt,vl-Math.min(3.2,0.25+(hb-sb0)*1.8)); else if(hb>0.05) vt=Math.min(vt,vl); }   /* (brief 98: he checks up; then holds it until they touch) */
          { const vc=crest(r,C,MX.Course,vr); if(vc<vt) vt=vc; }   /* (N1: the last mound of a jump he did not clear, a bend right behind it: r3d-mound.js) */
          const vmin=Math.max(0.25*vl,Math.min(0.4*vl,Math.max(0,vB-0.3-3*Math.min(1,inside/0.5)))); vt=Math.max(vmin,Math.min(vt,vS));   /* (behind a slower rider: down to his speed, under it while he is in his bike; never under a quarter of his own: never a stop) */
          let aq=paceOf(r); if(sy){ r.vAir=null; sbv+=clamp(vl-vt-sbv,-5*dtP,Math.max(0.6,Math.min(r.aSc||0,r.aRw||0)-0.4)*dtP); }
          else if(!r.air){ r.vAir=null; const aS=r.aSc||0, gp=T<2?null:grip(C,MX.Course,r,vr,aS,r.jT!=null&&r.jmv>0?8:5,bq?BRK_TOT:12.5,tmpO); let wt=vl-vt; if(wt<0) wt=Math.max(wt,-Math.sqrt(10*Math.max(0,sb0-sbF))); sbv=pull(r,wt,sbv,gp?gp.gas:clamp(11-Math.max(0,aS),2.5,r.jT!=null&&r.jmv>0?8:5),(gp?gp.brk:clamp((bq?BRK_TOT:12.5)+Math.min(0,aS),bq?2:3.5,7))+8*Math.min(1,inside/0.4)+5*clamp((inside-0.35)/0.25,0,1),dtP,vt===vS&&vt<vl-0.05?aS:0,inside); }   /* (already inside the bike ahead: a rider checking up hard, 15 m/s^2, 20 for a moment when deep in it: still never a wall) */
          else { /* in the air the bike flies its own arc at the arc's speed (the arc was planned from his take-off speed, so a flight has true gravity; his schedule read metres ahead of
                    where he is drawn never speeds up or slows a flight), unless he is already in another bike: then a little slower (6 m/s^2, never under 85% of it: never a hang) */
            const Ja=r.jF||r.jR, va=Ja&&Ja.v>0?Ja.v:vr; if(r.vAir==null){ r.vAir=clamp(vl-sbv,0.8*va,1.2*va); r.am=r.am0=r.fl?r.fl.m:1; aq=1; } r.sba=0;   /* (N1: he leaves the lip with the speed he has: a step to the planned one was up to 10 km/h in one picture) */
            if(inside>0.05) r.vAir=Math.max(Math.min(r.vAir,0.85*va),r.vAir-6*dtP);
            sbv=vl-r.vAir*aq; }   /* (aq: a flight over a bend keeps its speed over the ground: r3d-flow.js) */
          /* (brief 76: the corner jolts. Into a corner his schedule already brakes at 8-9 m/s^2 as drawn; yielding to the rider ahead on top of it at 7 more was drawn at 15-16 m/s^2 (130 of
             the 222 corner jolts on Southwick, lap 1's closer field). The yield's own braking is now what is left of BRK_TOT after his schedule's (at least 2), its emergency terms as before.
             And the setback stopped DEAD at its cap (sbv to 0 in one frame: +28..+50 m/s^2, the worst corner frames): he now eases into it at CAP_A, as a rider coming off the brakes) */
          if(LIVE&&!r.air){ const room=Math.max(0,SBMAX+(inside>0.02?SBX:0)-sb0), svM=Math.sqrt(2*CAP_A*room); if(sbv>svM){ sbv=Math.max(svM,Math.min(sbv,(r.sbv||0)-(sb0>SBMAX?gasC(r):2*CAP_A)*dtP)); if(r.air) r.vAir=(vl-sbv)/aq; } }   /* (in the air too: a flight that would cross the cap eases its speed instead of stepping) */
          sbv=Math.min(sbv,vl-vmin);
          sb=sb0+sbv*dtP; if(r.air&&sb<0) r.jG=true;   /* (17b: nothing brakes or pushes a bike in the air: a flight may bring him a little ahead of his schedule (he hands it back on the ground), or leave him a little further behind it than the cap allows) */
          { const hard=r.air?-9:-3.6, wa=Math.max(0,-(r.sbv||0)), hf=sb0<hard?-9.5:Math.min(hard,sb0-wa*wa/12); if(sb<hf){ sb=Math.max(hf,Math.min(sb0,hard+0.4)); sbv=Math.max(Math.min(0,(sb-sb0)/dtP),sbv); sb=sb0+sbv*dtP; if(r.air) r.vAir=(vl-sbv)/aq; } }   /* (the most he may be ahead of his place: far in the air, where nobody can brake; on the dirt with the room to brake at 6 m/s^2, never a stop. The cloud's motion session, 27 Dec) */
          /* (brief 74, defect 5: at the cap he rode his schedule straight into the tail of a bike in his lane that was itself held back: 4 of the 9 nose-in-tail moments of a 150 s race)
             while he is inside the bike ahead the cap gives a little more, SBX (1.2 m); once clear the plan's usual catch-up brings him back under SBMAX, never a jump forward */
          if(LIVE){ const capT=SBMAX+(inside>0.02?SBX:0)+0.6+(r.air?3:0);   /* (brief 76: the hard cap 0.6 m past the soft one: only what the easing cannot take) */
            if(sb>capT&&!r.air&&sb0>capT-0.3&&(r.sbv||0)>-1){ sbv=Math.min(sbv,Math.max(-1,(r.sbv||0)-gasC(r)*dtP)); sb=sb0+sbv*dtP; }   /* (17b: he comes out of a flight further back than the cap: the gas, not a push; N1: however far back he is: who was more than 10.5 m behind his place and slow, let go by the plan of the start or by a fall, had his full speed in one picture, from 14 to 42 km/h) */ else if(sb>capT&&!(r.air&&sb0>capT)){ sb=Math.max(capT,Math.min(sb,sb0)); sbv=(sb-sb0)/dtP; if(r.air) r.vAir=(vl-sbv)/aq; } }   /* (above the cap from his SBX give: never further back; the plan's own catch-up brings him under it smoothly) */   /* ([hook:live] never more than SBMAX m behind the tower's place: at the cap he rides his schedule; the plan keeps the rate he really has) */
          r.sbv=sbv;
        } else if(live||still) sb=sb0;   /* ([hook:live] the race clock waits, or a frame of no time: nobody moves, the plan waits with him) */
        else { sb=LIVE?Math.min(SBMAX,need):need; r.sbv=0; r.vAir=null; r.vlS=null; }   /* a placement frame (the race restored, a test jump): placed at once ([hook:live] the setback cap holds here too) */
      }
      /* E4: the setback is a plan that rides the floor and the cap a few millimetres either way every frame (a 2-frame sawtooth: 10-15 m/s^2 of along-track acceleration that no rider has). The picture draws it through a
         dead-zone low-pass: the smoothed value (0.1 s), never more than 1.5 cm from the plan's own. The plan, the order and the times are the plan's; the draw is 1.5 cm at most from it */
      let D=r.Dl-sb; const fw=live||still?lineW(r):0; if(fw>0) D+=(sb-(sb>0?Math.min(sb,r.nF||0):0))*fw;
      if((live||still)&&D<r.D){ D=r.D; if(!(fw>0)) sb=r.Dl-D; }   /* never backwards */
      r.sb=sb;
      r.Dp=(r.init||r.rem)?r.D:D; r.D=D;
      r.P=D+Math.max(0,-r.Db);   /* where he is drawn on the start: the front row stands at the start path's first metre while the clock's first 0.95 m pass (the wheel spins) */
      const loc=MX.Course.atD(C,Math.max(0,D),tmpO);
      const sPrev=r.s; r.onStart=loc.onStart; r.s=loc.onStart?0:seamS(C,D,loc.s,false); r.lapN=loc.lap; if(r.pm||r.prl) PIL.rolls(r);   /* (the line at the end of lap 1: r3d-lines.js seamS) */
      /* a crash happens where the engine said, on the lap it said */
      if(racing&&r.crashPlan&&!r.crash&&r.crashPlan.D!=null&&dt>0){ const P0=r.crashPlan; if(r.livePlan&&r.livePlan.armed&&r.D>=P0.D-2) fillPlan(r,LIVE.G.tm.r[r.seat]);   /* (brief 98: never before the model has written it) */
        if(r.crashPlan&&!(r.livePlan&&r.livePlan.armed)){ const vq=Math.max(6,r.v||0), room=P0.Dc-r.D, lg=LAY.turn(r,P0,r.livePlan,LIVE.ct), must=lg==null&&!!(r.livePlan&&r.livePlan.h0!=null&&r.livePlan.h0-LIVE.ct<(r.air?90:380)), tight=must||room<=vq*vq/17+1.5; let go=must||r.D>=P0.D;   /* (must: the model puts him down in the next third of a second: a rider the traffic holds up behind his schedule goes down now, where he is, not in a jump to the model's point) */
          /* brief 98: a touch begins when they touch (a little before the planned spot, or he rides on a little for it, while the road left still stops the bike on the model's point); never reached: he went into the turn too hot, and that is what is told. The other man
             has gone down over him already (both go down): he goes too, whatever the distance is by now. Nobody goes down in mid-air but off a jump gone wrong: he lands first */
          const g=!P0.pile&&P0.cz&&P0.cz.k==="contact"&&P0.cz.o>=0?rs[P0.cz.o]:null;
          if(lg!=null){ if(lg) beginCrash(r.k); go=false; }   /* (N2: laid out: at its moment, at its place) */
          else if(P0.hit>=0&&rs[P0.hit]&&rs[P0.hit].crash) go=PIL.into(r,P0,go,tight);   /* (over a bike that lies there) */
          else if(P0.pile&&P0.cz&&P0.cz.k==="contact"&&(go||r.D>P0.D-16)){   /* (the bunch: he goes down against the bike beside him, or over the ones who are down already right in front of him) */
            let m=bunchNear(r); if(m<0&&r.hit&&T-r.hit.T<1.6) m=r.hit.k; if(m<0){ m=mateNear(r); if(m!==P0.cz.o&&!go) m=-1; } if(m>=0){ if(rs[m].crash||P0.D-r.D<6) go=true; } else if(go&&!tight) go=false;
            if(go){ if(m>=0){ const o=rs[m], c=o.crash; P0.cz={k:"contact",o:m}; P0.tD=apart(r.D-(c?(c.bD!=null?c.bD:c.D):o.D)); P0.tL=Math.abs(r.lat-(c?(c.bL!=null?c.bL:c.lat):o.lat)); } else P0.cz={k:"hot",o:-1,late:1,lost:1}; } }   /* (nobody within reach: he grabs the brake and loses the front, a slide; not flung as if somebody had hit him; no reason is named) */
          else if(g&&!(g.crash&&g.crash.cz&&g.crash.cz.o===r.k)&&(go||r.D>P0.D-14)){ const dD=apart(r.D-(g.crash?g.crash.D:g.D)), dL=Math.abs(r.lat-(g.crash?g.crash.lat:g.lat)), near=dL<(Math.abs(dD)>1.7?0.75:1.06)&&Math.abs(dD)<2.5;
            if(!go&&!r.air&&!g.crash&&(dL<0.5?dD<0&&dD>-2.08:dL<0.82&&Math.abs(dD)<1.6&&P0.D-r.D<4)) go=true; if(go){ P0.tD=dD; P0.tL=dL; if(!near){ if(!tight) go=false; else { const m=mateNear(r); P0.cz=m>=0?{k:"contact",o:m}:{k:"hot",o:-1,lost:1}; if(m>=0){ P0.tD=apart(r.D-rs[m].D); P0.tL=Math.abs(r.lat-rs[m].lat); } } } } }   /* (not the one he was to touch, but another bike right beside him: it is that one) */
          if(go&&r.air&&!P0.A&&!tight) go=false;
          if(go&&(must||room<=vq*vq/5.4+1||room<4)){ if(must&&vq*vq/19>room+6.5) P0.vm=Math.sqrt(19*(Math.max(0,room)+6.5)); beginCrash(r.k); } } }   /* (not before the road left can carry the bike to the model's point at a braking of 2.6 m/s^2 or more: a slow queue starts a little later) */   /* (fix12: a live, planned fall starts at its distance: the start path and lap 1 too) */
      else if(racing&&r.crashPlan&&!r.crash&&!r.onStart&&r.lapN>=r.crashPlan.lap&&dt>0){ const a2=MX.Course.wrap(C,r.crashPlan.s-sPrev), b2=MX.Course.wrap(C,r.crashPlan.s-r.s); if(a2<C.L/2&&(b2>C.L/2||b2<0.05)) beginCrash(r.k); }
    }
    /* the frames and the lateral lines, front to back (as drawn) */
    const ordB=ordA.slice().sort((a,b)=>(b.D-a.D)||(a.k-b.k)), loopStart=!(C.S&&C.S.n), turn1=loopStart?C.hsD:C.Ls, sl=racing&&!atGate&&slOn(); if(sl&&dt>0&&lapNo<=1&&!ZP.all) startLanes();   /* (brief 91: the lanes of the start) */
    if(racing&&!atGate&&dt>0) LA.step(rs,C);
    for(let a=0;a<ordB.length;a++){
      const r=ordB[a];
      let fr;
      if(r.onStart){ fr=MX.Course.startFrame(C,Math.max(0,r.P),tmpO2); if(r.P<0){ fr.x+=Math.cos(fr.th)*r.P; fr.z+=Math.sin(fr.th)*r.P; } }   /* the second row stands behind the start path's first point */
      else { fr=MX.Course.frame(C,r.s,tmpO2); fr.je=0; if(r.D<C.jEnd&&r.lapN<=1) joinOn(C,r.D,fr); }   /* (N1: off the start road on one line into the lap) */
      const hw=r.onStart?slHw(Math.max(0,r.P)):fr.hw;
      r.fr={x:fr.x,z:fr.z,th:fr.th,k:fr.k,hw:hw,y:fr.y||0,tag:fr.tag,sand:fr.sand||0};
      if(sl&&C.asis&&!C.S.evn&&r.lapN<=1&&Math.abs(r.D-C.Ls)<24) r.fr.th=joinTh(r.D,r.fr.th);   /* (brief 91; N1: r3d-startroad.js evenStep bends the road itself into the lap: no angle is left there) */
      if(r.crash) continue;
      if(r.ex){ r.latP=r.lat; r.lat=r.latT=r.exL; r.vl=r.vlD=r.exVl; r.al=r.exAl; r.czone=0; continue; }
      if(r.fl){ const l=r.air&&!r.onStart&&!r.rem?flyOn(r,C,MX.Course,fr,r.s):null; if(l==null) r.fl=null; else { r.latP=r.lat; const lw=l+r.fl.g; r.vlD=dtM>0?clamp((lw-r.fl.lw)/dtM,-6,6):0; r.fl.lw=lw; r.vl=r.vlD; r.al=0; r.lat=r.latT=l; r.czone=0; paceAt(r,dtM); continue; } }   /* (number 17, r3d-air.js: in the air he flies straight on, whatever the lane does) */
      if(r.zp&&ZP.across(r,T,r.init||r.rem?dtM:0,hw)) continue;   /* (N1: his line in the plan of the start) */
      let ia=-hw+0.55, ib=hw-0.55, iaS, ibS;
      if(!r.onStart){ /* the inside of a tight turn is not a line: nobody rides a radius under 4 m (a hairpin is ridden on its berm, two or three wide, not on its apex) */
        const k1=fr.k, k2=MX.Course.frame(C,r.s+6,tmpO).k, kk=Math.abs(k2)>Math.abs(k1)?k2:k1, RT=(r.lp?r.lp.rt:4)-1.7*(r.czone||0)*(r.lp&&r.lp.rt<4?0.5:1);   /* (number 8: when a man and his bike lie in the turn, its tight inside is a way round them) */
        if(kk>1/40) ib=Math.max(ia+0.6,Math.min(ib,1/kk-RT)); else if(kk<-1/40) ia=Math.min(ib-0.6,Math.max(ia,-(1/-kk-RT)));
        /* (brief 74, defect 4) the LINE sees that hairpin early: 6 + 1.8 v m ahead (the follower needs about that to move over at its own 3 m/s), so he steers out to the berm in
           time; the hard limit above (6 m ahead) used to find him still inside and drag him over at 6 m/s with the bike still pointing down the track (drawn sliding sideways) */
        const vq=Math.max(0,r.v||0); let kp=Math.max(0,kk), kn=Math.min(0,kk);
        for(let q=1;q<=3;q++){ const k3=MX.Course.frame(C,r.s+6+0.6*q*vq,tmpO).k; if(k3>kp) kp=k3; else if(k3<kn) kn=k3; }
        ibS=kp>1/40?Math.max(ia+0.6,Math.min(ib,1/kp-RT)):ib; iaS=kn<-1/40?Math.min(ibS-0.6,Math.max(ia,-(1/-kn-RT))):ia; if(fr.je>0) ibS=Math.max(iaS+0.6,ibS-fr.je); else if(fr.je<0) iaS=Math.min(ibS-0.6,iaS-fr.je); }
      else if(sl){ const vq=Math.max(0,r.v||0); ia=Math.max(ia,slLim(r.D,0)); ib=Math.min(ib,slLim(r.D,1)); iaS=Math.min(ib-0.6,Math.max(ia,slLim(r.D+0.6*vq,0))); ibS=Math.max(iaS+0.6,Math.min(ib,slLim(r.D+0.6*vq,1))); }   /* (brief 91: clear of a jump's side that reaches into the start road) */
      else { iaS=ia; ibS=ib; }
      if(r.onStart){ r.l0=ia; r.l1=ib; }   /* (r3d-solid.js: nobody is pushed out of his room) */
      if(atGate){ r.lat=gridLat(r.k); r.latT=r.lat; r.vl=0; r.al=0; r.alF=r.alV=0; r.ln=null; r.psi=0; continue; }   /* the grid: still, each in his own slot */
      let target, pushes=true;
      const startMode=r.onStart||(loopStart&&r.lapN===1&&r.D<C.hsD)||(sl&&r.lapN===1&&SLN&&r.D<SLN.l);
      if(startMode){
        /* the start: each rider holds his lane, the lanes narrow with the start (they keep their order across it); into turn 1 the racing line takes over */
        const lane=clamp(gridLat(r.k)*clamp((hw-0.6)/Math.max(0.5,GRID?GRID.use:hw),0.62,1),-(hw-0.6),hw-0.6), wS=sstep(turn1-44,turn1-18,r.D);   /* (the lanes narrow a little; where the start gets narrower still the outside riders tuck in behind: the funnel) */
        let line=r.bias*hw*0.45; { const kk=r.onStart?MX.Course.startFrame(C,Math.min(C.Ls,Math.max(0,r.P)+9),tmpO).k:MX.Course.frame(C,r.s+9,tmpO).k; if(Math.abs(kk)>1/30) line=-Math.sign(kk)*hw*0.36+r.bias*0.5; }
        if(sl&&r.ly!=null){ const wL=sstep(SLN.l,SLN.l+SLO,r.D); target=r.ly*(1-wL)+line*wL; pushes=wL>0.02; }   /* (brief 91: his own lane until the start has its last width) */
        else { target=lane*(1-wS)+line*wS; pushes=wS>0.02||!!LIVE; }   /* (from where the lanes start to bend to the racing line, level riders keep their sides; [hook:live] on the time model's clock the riders launch at their own pace: a quicker one finds room round a slower one on the start too) */
      } else { const kk=MX.Course.frame(C,r.s+9,tmpO).k; target=Math.abs(kk)>1/30?-Math.sign(kk)*hw*0.36+r.bias*0.5:r.bias*hw*0.45; target=LN.target(C,r,ordB,hw,target); }
      /* passing room, solved across the track (not one push after another): a rider LEVEL with him (overlapping along the track) is never crossed:
         he stays on his side of him, at least SEP away; a rider just ahead that he is closing on, is held back by or is already passing must not be
         in his lane: the line goes to the free gap nearest the racing line, with hysteresis (moving costs, a pass keeps its side for 1.6 s). A rider
         content to follow stays in the line ahead of him (a train in the ruts); if no gap is free, the setback above holds him behind. */
      /* nobody rides into a fallen rider or his bike, where they are now (the bike slides on, the rider is thrown further the other way): each
         blocks 1.9 m either side of it from 22 m before (the passing solver treats it like a rider to get round); level with it, it is a hard
         limit (1.45 m) and everyone slows through it */
      let blk=null, cz=0;
      for(let q1=0;q1<rs.length;q1++){ const o=rs[q1], c=o.crash; if(!c||o===r) continue;
        for(let q2=0;q2<2;q2++){ const pd=q2?(c.rD!=null?c.rD:c.D):(c.bD!=null?c.bD:c.D), pl=q2?(c.rL!=null?c.rL:c.lat):(c.bL!=null?c.bL:c.lat), dd=apart(pd-r.D);
          /* (number 8: while he and his bike are still sliding, a rider who comes from further back already goes for the side where neither of them will lie: the falling body knows where it stops before the picture shows it) */
          if(dd>5&&c.P&&c.P.ready&&T-c.T<c.P.rest&&c.kind){ const fl=c.lat+(q2?c.P.rll:c.P.latEnd), fd=apart(c.D+(q2?c.P.rdd:c.P.slideEnd)-r.D); if(fd>-3&&fd<26&&Math.abs(fl)<=hw+0.7) (blk=blk||[]).push([fl-1.9,fl+1.9,fl,fd]); }
          if(Math.abs(pl)>hw+0.7) continue;   /* off the track: no obstacle */
          if(dd>-3&&dd<22){ (blk=blk||[]).push([pl-1.9,pl+1.9,pl,dd]); cz=Math.max(cz,1-sstep(12,22,dd)); } } }
      r.czone=cz;
      if(pushes) target=blk?passLine(r,a,ordB,target,iaS,ibS,blk):LA.put(r,target,iaS,ibS,startMode);   /* (N1: his line and the lane he holds beside it) */
      if(blk){ const bs=blk.slice().sort((x,y)=>x[0]-y[0]), mg=[]; bs.forEach(v=>{ const l=mg[mg.length-1]; if(l&&v[0]<=l[1]) l[1]=Math.max(l[1],v[1]); else mg.push([v[0],v[1]]); });
        const cur=clamp(r.lat,iaS,ibS), tc=clamp(target,iaS,ibS), lo2=Math.min(cur,tc), hi2=Math.max(cur,tc);
        const hit=mg.find(v=>(tc>v[0]&&tc<v[1])||(cur>v[0]&&cur<v[1])||(lo2<=v[0]&&hi2>=v[1]));
        if(hit){ const left=hit[0]-iaS, right=ibS-hit[1], goL=left>=0.3, goR=right>=0.3, preferL=cur<=(hit[0]+hit[1])/2;
          target=goL&&goR?(preferL?hit[0]:hit[1]):goL?hit[0]:goR?hit[1]:openLane(iaS,ibS,cur,blk); } }   /* (fix12: no side is free of the 2.5 m berths: the point of the width furthest from every fallen body, the middle between a rider on one side and his bike on the other, not the edge next to one of them) */
      if(r.ct){ const cc=r.ct.c, tl=touchLeft(cc), o2=rs[r.ct.o]; if(tl<(cc.P&&cc.P.pile?6.5:2.2)&&tl>-1.5&&o2&&!o2.crash){ if(cc.f===r.k) target=o2.lat+cc.sd*(cc.side||Math.abs(apart(r.D-o2.D))<1.45?0.70:0.14);   /* (level with him he stays beside him: never one bike inside the other) */ else if(tl<1.0) target=r.lat; } }   /* (brief 98: he moves over on him; the other holds his line) */
      else if(r.crashPlan&&!blk&&!r.onStart&&!r.air){ const g=badLine(r,r.crashPlan,hw,iaS,ibS); if(g!=null&&laneFree(r,ordB,g)) target=g; }
      const gP=r.pm||r.crashPlan&&r.crashPlan.hit>=0?PIL.line(r,hw,target,ia,ib):null; if(gP){ target=gP.t; ia=iaS=gP.a; ib=ibS=gP.b; blk=null; }   /* (round them, on the dirt: r3d-pile.js) */
      target=clamp(target,iaS,ibS); r.latT=target;
      const lat0=r.lat;   /* (where he was drawn last frame: the sideways limit below) */
      /* the follower */
      if(!r.init&&!r.rem){ r.lat=target; r.vl=0; r.al=0; }   /* a placement frame */
      else if(dtM>0){
        const sw=sl&&startMode, cm=!sw&&!gP&&!blk&&!r.lu&&!r.ct&&!r.lab&&r.lp&&!r.lp.fin, am=gP?6:Math.min(cz>0||sw?6:cm?2.6:4,steer(r.v||0)), vmax=gP?gP.m:Math.min(sw?6:cz>0?4.5:cm?1.7:3.2,0.15+(sw?0.3*clamp(1-fr.k*r.lat,0.4,1):0.42)*Math.max(0,r.v||0)),   /* (cm, N1: on a straight, nobody against him: calm hands) */   /* (sw, brief 91: the start's edges come in at up to 5 m/s: the outside riders steer in with them) */
          jp=!sw&&!gP&&!blk&&!r.ct&&!r.onStart&&!(r.crashPlan&&r.crashPlan.D-r.D<50)&&LN.aim(C,r,BIKE.WB),   /* (N1: the last metres before a lip: he steers for the place where he comes down) */ n=Math.max(1,Math.ceil(dtM*120)), h=dtM/n, v0=r.vl||0, jk=1-Math.exp(-25.7*h);
        const soft=!r.onStart&&!gP&&!r.air, bE=soft?EB*clamp(C.bank[Math.round(r.s/C.ds)%C.N]||0,0,1):0, eL=E0+(fr.k>0?bE:0), eR=E0+(fr.k<0?bE:0), vE=Math.min(6,0.6+0.6*Math.max(0,r.v||0));   /* (N1: the edge of the road, the berm at its outside: r3d-edge.js) */
        let lat=r.lat, vl=v0, aS=r.al?r.alS||0:0;   /* (N1: aS (r.alS): the pull across the track grows and fades (4 hundredths of a second, all three steps tuned to it: he comes to his line without swinging over it): it used to jump from one side to the other in one picture) */
        for(let q=0;q<n;q++){ let ac=0;
          { const e=target-lat, vd=Math.sign(e)*Math.min(vmax,Math.abs(e)*2.86,Math.sqrt(2*am*0.6*Math.abs(e))), aa=r.air?1.2:am; ac=jp?clamp((r.av-vl)/Math.max(0.05,r.at-q*h),-4.5,4.5):clamp((vd-vl)*8.57,-aa,aa); if(soft) ac=edgeHold(ac,vl,lat,ia-0.15,ib+0.15,eL,eR,vE); }   /* (in the air only a little body english sideways) */
          aS+=(ac-aS)*jk; vl+=aS*h; lat+=vl*h; }
        r.al=(vl-v0)/dtM; r.alS=aS; r.vl=vl; r.lat=lat;
      }
      /* hard limits: the track's edge; a fallen rider or bike level with him */
      const vSide=r.onStart?Math.min(6,0.3+0.35*Math.max(0,r.v||0)):Math.min(6,0.6+0.6*Math.max(0,r.v||0));   /* (brief 74: the fastest a hard limit moves him sideways, 6 m/s at most and less when slow; the bike is drawn pointing that way: r.vlD below) */
      { const lim=dt>0&&(r.init||r.rem)?Math.max(0.02,vSide*dtM):99;   /* back inside the track's edge (and the inside of a hairpin): quickly, never in one jump */
        const fre=!r.onStart&&!gP&&r.init&&!r.rem, eA=fre?Math.min(ia-0.15,Math.max(0.1-hw,fr.k<-1/40?2.2+1/fr.k:-9)):ia-0.15, eB=fre?Math.max(ib+0.15,Math.min(hw-0.1,fr.k>1/40?1/fr.k-2.2:9)):ib+0.15;   /* (N1: he brakes for the edge himself, above: the wall is the edge itself, and the tightest a bike can turn where he is) */
        if(r.lat<eA){ r.lat+=Math.min(eA-r.lat,lim); if(r.vl<0) r.vl=0; } else if(r.lat>eB){ r.lat-=Math.min(r.lat-eB,lim); if(r.vl>0) r.vl=0; } }
      if(blk){ /* the fallen riders and bikes level with him: one merged no-go stretch each (never pushed from one onto the other), left on the
         nearest side, at most 6 m/s sideways (no jump: the soft line above has already steered him round from 22 m out) */
        const hzOf=m=>{ const hz=[]; for(let q=0;q<blk.length;q++){ const v=blk[q]; if(v[3]>-2.2&&v[3]<2.4) hz.push([v[2]-m,v[2]+m]); }
          hz.sort((x,y)=>x[0]-y[0]); const mz=[]; hz.forEach(v=>{ const l=mz[mz.length-1]; if(l&&v[0]<=l[1]) l[1]=Math.max(l[1],v[1]); else mz.push(v.slice()); }); return mz; };
        let mz=hzOf(1.45); if(mz.some(z=>z[0]<=ia+0.9&&z[1]>=ib-0.9)) mz=hzOf(1.3);   /* (1.45 m each side of a fallen rider or bike; fix12: where that would still shut the whole width (a narrow corner: a rider on one side, his bike on the other) 1.3 m: there is always a lane to ride through past them) */
        if(mz.length){
          for(const z of mz){ if(r.lat>z[0]&&r.lat<z[1]){ let toL=r.lat-z[0], toR=z[1]-r.lat; if(z[1]>ib+0.15) toR=1e9; if(z[0]<ia-0.15) toL=1e9;   /* (a walker at the track's edge: never out past the edge, the edge limit would push him straight back into him) */
          const sd=toL<=toR?-1:1, goal=sd<0?z[0]:z[1]; r.lat+=clamp(goal-r.lat,-Math.max(0.02,6*dtM),Math.max(0.02,6*dtM)); if(r.vl*sd<0) r.vl=0; break; } } } }
      if(gP) PIL.hold(r,dtM,ia,ib);
      /* (hotfix) RIDERS ARE SOLID SIDEWAYS TOO: two riders level along the track (within 2 m) never slide into each other's footprint (0.76 m across): the one placed later stops at the
         other's edge, on his own side (most overlaps began as such a merge, which the old setback then stopped dead); his line waits while the speed plan drops him in behind */
      if(dt>0&&T<2.5&&(r.init||r.rem)){ for(let b2=0;b2<a;b2++){ const o=ordB[b2]; if(!(o.onStart&&r.onStart)||o.crash||o.gone||Math.abs(apart(o.D-r.D))>=2.0) continue;   /* (N1: in the first moments after the gate only; from then on r3d-solid.js keeps them apart, at a pace a bike can have: this rule threw a slow man 5 cm aside in one picture) */
          const dp=lat0-(o.latP!=null?o.latP:o.lat); if(Math.abs(dp)<0.76||Math.abs(r.lat-o.lat)>=0.76) continue;   /* (inside each other already last frame: left to the speed plan) */
          const sg=dp>0?1:-1, nl=o.lat+sg*0.76; if(nl<ia-0.15||nl>ib+0.15) continue; const lm=Math.max(0.02,vSide*dtM); r.lat+=clamp(nl-r.lat,-lm,lm); if(r.vl*sg<0) r.vl=0; } }   /* (brief 74: at most vSide sideways, never a jump; the speed plan takes the rest) */
      r.vlD=r.init||r.rem?dtM>0?(r.lat-lat0)/dtM:dt>0?0:(r.vl||0):(r.vl||0);   /* (brief 74, defect 4) how fast he is REALLY drawn moving sideways this frame, every limit included: the heading follows it (rider(): the bike points where it goes) */
      r.latP=lat0;
    }
    if(racing&&!atGate&&dt>0) SOL.step(rs,C,dtM,T);   /* (N1: nobody rides through anybody: r3d-solid.js) */
    // [/hook:motion]
    /* the flagger: the white flag as the leader comes to the line to start the last lap, the checkered flag as the winner arrives */
    if(racing&&!finished){ const L0=leaderIdx(); if(L0>=0&&!rs[L0].onStart){ const tl=(C.L-rs[L0].s)/Math.max(4,rs[L0].v||8);
      if(tl<2.6&&lapNo===lenLaps-1&&flag!=="white") V.setFlag("white");
      if(tl<2.2&&(lapNo>=lenLaps||(lapPlan&&lapPlan.over&&lapPlan.n>=lapNo))&&flag!=="checkered") V.setFlag("checkered"); } }
    /* show moments: the holeshot into turn 1, the lap winner's first pass */
    if(show&&!show.ended&&racing){
      const L=leaderIdx();
      if(lapNo===1&&L>=0&&rs[L].D>=C.hsD-6) show.fire("holeshot");
      if(lapPlan&&lapPlan.win!=null&&lapPlan.win>=0&&!show.fired.pass){ const rk=trackRank(lapPlan.win); if(lapPlan.rank0>=0&&rk<lapPlan.rank0){ show.fire("pass"); if(rs[lapPlan.win]) shown("pass",{s:rs[lapPlan.win].seat}); } }
    }
    /* the announcers' moments that need no lap result (hooks.shown): the holeshot, a rider lapped by the leader */
    if(racing&&dt>0&&!finished&&hooks.shown){
      const L=leaderIdx();
      if(!shownHs&&lapNo===1&&L>=0&&rs[L].D>=C.hsD-6){ shownHs=true; shown("holeshot",{s:rs[L].seat}); }
      if(L>=0&&!rs[L].onStart){ const DL=rs[L].D;
        for(let i=0;i<N;i++){ const r=rs[i]; if(i===L||r.gone||r.crash||r.onStart) continue; const k=Math.floor((DL-r.D)/C.L);
          if(lappedK[i]==null) lappedK[i]=k; else if(k>lappedK[i]){ lappedK[i]=k; if(k>=1) shown("lapped",{s:r.seat,by:rs[L].seat}); } } }
    }
    if(finished&&!FGT.on&&!fgDone&&EXIT&&EXIT.on&&LIVE&&dt>0){ fgA+=dt; if(fgT0<0) fgT0=fgA; if(fgA-fgT0>60) fgDone=true; else if(fgA-fgT0>3&&(!VIEW.show||fgA-fgT0>16)&&(!fgWait()||fgA-fgT0>45)){   /* (after the winner's show, or sooner if that goes on; and after the crash replay) */ let v=null; try{ const S0=lastRace&&lastRace.season?lastRace.season():null, Fm=MX.Fights; v=Fm&&S0&&Fm.on(S0)?Fm.view(S0,LIVE.G,false):null; }catch(e){ v=null; }
      if(!v) fgDone=true; else { const ia=rs.findIndex(r=>r.seat===(v.start===v.a?v.a:v.b)), ib=rs.findIndex(r=>r.seat===(v.start===v.a?v.b:v.a)), ok=k=>k>=0&&!rs[k].gone&&!rs[k].crash&&!rs[k].fx&&rs[k].pos&&EXIT.api.st(k)>=1&&EXIT.api.st(k)<=2; if(ok(ia)&&ok(ib)&&Math.hypot(rs[ia].pos.x-rs[ib].pos.x,rs[ia].pos.z-rs[ib].pos.z)<34){ fgDone=true; let h=0; for(let q=0;q<v.key.length;q++) h=(h*31+v.key.charCodeAt(q))>>>0; if(V.fightNow(ia,ib,{seed:(h%1000)/1000})) fgSay(v); } else if(ia>=0&&ib>=0&&rs[ia].gone&&rs[ib].gone&&!rs[ia].crash&&!rs[ib].crash){ fgDone=true; let h=0; for(let q=0;q<v.key.length;q++) h=(h*31+v.key.charCodeAt(q))>>>0; if(V.fightNow(ia,ib,{place:"pits",seed:(h%1000)/1000,now:true})) fgSay(v); } } } }   /* (both home already, the replay was long: they have it out beside the way out) */   /* number 11: the fight the race's record holds (fights.js) starts once both men are rolling home */
    fgInfield(dt,racing); fgArmStep(dt); if(FGT.on){ FGT.frame(dt); V.fightFx(1); fgMiles(); if(!FGT.on){ for(const r of rs) r.fx=false; V.fightFx(0); fgEv("end"); } } FGP.update(FGT,dt,R);
    if(!ivOn()) apartPrepare(rs,racing&&!atGate&&!ZP.on?T:0,dt);
    { const v=ivOn(); if(v!==ivWas){ ivWas=v; if(INTV&&INTV.away) INTV.away(!v&&INTV.on); FX.quiet(v); if(LOOK.shade) LOOK.shade.guests=null; ivQuiet(v); if(R&&R.shown) R.shown.fill(0); } }   /* (the interview and a clip under his words take turns: each man is posed where the picture now has him at once, never blended over from the other one: his body flew from the stage to the bike while the clip began) */
    const dtS=SHOW&&SHOW.on&&racing&&dt>0&&dtP>0&&dtP<dt?Math.max(dt*0.2,dtP):dt;   /* (N1: a clip in slow motion: the men, their springs, their lean, the dirt off their tyres and the blocks go by the clip's own time. They got the picture's: at half pace a man was a man at half his speed, his bike stood nearly upright through a bend he had leaned into at 45 degrees and his flight was laid too low; the lens keeps the picture's time) */
    if(ivOn()) intFrame(dt); else for(let i=0;i<N;i++){ const r=rs[i]; if(!r.fx&&((r.gone&&!r.crash)||!r.fr)){ hideRider(R,i); RST[i].visible=false; continue; }
      const q0=FIN?FIN.time(i):1, q=q0*(dtS<dt?dtS/dt:1); VDT=q0===1&&LIVE&&racing&&dtP>0?dtP:0; if(q===1) rider(i,r,dt,atGate,tw); else { const d0=R.dt; R.dt=d0*q; rider(i,r,dt*q,atGate,tw); R.dt=d0; } }   /* (q: the winner's trick in slow motion, his own time only) */
    // [hook:fx]
    { const Li=leaderIdx(), Ld=Li>=0?rs[Li]:null, Me=meSeats.length?rs.find(r=>r.seat===meSeats[0]):null; FX.focus(Ld&&Ld.pos?Ld.pos:null,Me&&Me.pos?Me.pos:null); }   /* the leader and the person: where the viewer mostly looks (race state only, never the camera: the frames stay a pure function of the tick) (r3d-fx.js) */
    FX.step(dtS);   /* the particles move on (r3d-fx.js) */
    // [/hook:fx]
    // [hook:rider]
    /* (brief 99: commit() and the bikes' level of detail now run after the camera is placed: see relod below) */
    // [/hook:rider]
    // [hook:dirt]
    if(world.dirt&&world.dirt.frame&&!HOMES) world.dirt.frame(dt,RST);   /* per-frame work for the track surface: tyre tracks, ruts (r3d-track.js addTrack().frame) */
    // [/hook:dirt]
    // [hook:stadium]
    if(flagger&&flagger.grp.visible) flagger.wave(tw,flag?1:0.05);
    if(marshal&&marshal.grp.visible) marshal.wave(tw*1.2,1);
    if(world.frame){ const Lx=racing?leaderIdx():-1; world.frame(dt,tw,cam,racing?T:null,racing?lapNo:0,lenLaps,Lx>=0&&list[Lx]?list[Lx].num:null,racing?RST:null,Lx,finished||!!(FIN&&FIN.hot())); } if(FIN) FIN.frame(dt,tw); if(!HOMES) HOME.frame(dt,rs,list,0,C,MX.Course,world.ctx&&world.ctx.hf,racing&&C&&C.kind==='outdoor');   /* (number 29) */   /* per-frame work for the surroundings: the crowd, lights, the big screen (race clock, lap, the leader's number) (r3d-world.js buildWorld().frame) */
    if(world.props) world.props.frame(dtS,T,racing?RST:null);   /* brief 93: who touches a block knocks it over; the ones on the move go on (r3d-props.js) */
    // [/hook:stadium]
    // [hook:cams]
    CAMS.director(dt);   /* which shot next */
    CAMS.camera(dt);     /* the camera: position, look-at, field of view */
    if(SHOW&&racing&&dtP>0&&!SHOW.on) SHOW.sample(cam);   /* number 14: who the live picture showed */
    // [/hook:cams]
    if(world.props){ const rt=CAMS.replayT; if(rt>=0) world.props.at(rt); else world.props.live(); }   /* brief 93: a replay shows the blocks as they were then */
    keepCam.copy(cam.position);   /* (where the director put the lens: the near-lens keep sphere below holds only for the director's own camera) */
    // [hook:harness]
    let hkKeep=null;
    if(V.camHook){ const h=V.camHook(dt,rs,T); if(h){ hkKeep=h.keep||null; cam.position.set(h.eye[0],h.eye[1],h.eye[2]); CAMS.target.set(h.target[0],h.target[1],h.target[2]); cam.lookAt(CAMS.target); if(h.fov&&Math.abs(cam.fov-h.fov)>1e-4){ cam.fov=h.fov; cam.updateProjectionMatrix(); } } }   /* the capture harness' camera (demo.js; null in the game): after the director, before the sky and the shadow box follow the lens */
    // [/hook:harness]
    if(FLY.on){ FLY.step(dt,cam,CAMS.target); if(!FLY.on) stillT=9; } else if(world.after) world.after(cam,CAMS.target,CAMS.shot,CAMS.way);   /* (brief 112, outdoors: at a cut, what stands between the lens and the track is hidden for the whole shot: r3d-outdoor.js) */
    if(ivOn()){ INTV.aspect=W/Math.max(1,H); const h=INTV.camera(intShot,intU); if(h){ cam.position.set(h.eye[0],h.eye[1],h.eye[2]); CAMS.target.set(h.target[0],h.target[1],h.target[2]); cam.lookAt(CAMS.target); if(Math.abs(cam.fov-h.fov)>1e-4){ cam.fov=h.fov; cam.updateProjectionMatrix(); } hkKeep=[h.target[0],h.target[1]+0.3,h.target[2],2.5]; } }   /* number 15: the interview's own camera (r3d-interview.js) */
    /* the chase subject is spared from the riders' and bikes' near-lens fade (milestone 2 merge, the cams' request: CAMS.keep = his hip and a radius, w = 0 for nobody; r3d-util.js MX_KEEP);
       a camera the capture harness placed elsewhere spares nobody */
    MX_KEEP.value.copy(CAMS.keep); if(cam.position.distanceToSquared(keepCam)>1e-10) MX_KEEP.value.w=0;
    if(hkKeep) MX_KEEP.value.set(hkKeep[0],hkKeep[1],hkKeep[2],hkKeep[3]);   /* (polish: a harness rig on a rider spares and un-smears its subject exactly as the game's chase does) */
    if(FGT.on&&world.crew&&world.crew.aid) FGT.sec(world.crew.aid);   /* number 11: the security and the marshal at the fight */
    if(world.crew){ if(ivOn()&&INTV.at) for(const p of world.crew.people) if((p.x-INTV.at[0])*(p.x-INTV.at[0])+(p.z-INTV.at[1])*(p.z-INTV.at[1])<121) p.hid=1; world.crew.frame(dt,tw,T,racing?RST:null,cam); }   /* (who of them stands within 11 m of the interview is left out until the next cut away from it: r3d-crew.js clear() asks anew at every cut) */   /* brief 93: the marshals, the starter, the photographers, the pit boards: posed for the lens as it stands now (r3d-crew.js) */
    // [hook:relod]
    { const sj=CAMS.subject(); R.force=(sj>=0&&rs[sj]&&rs[sj].crash&&rs[sj].pos&&!CAMS.replaying()&&Math.hypot(rs[sj].pos.x-cam.position.x,rs[sj].pos.z-cam.position.z)<14)?sj:-1; }   /* (brief 100: the rider the lens is on while he is down, gets up and kicks his bike: the best bike and the full model, on the Fire TV too) */
    if(ivOn()) R.force=INTV.i;
    relod(R,cam); commit(R,cam,dt,H);   /* the bikes' level of detail and the riders' full model by the camera AS DRAWN, every instance buffer and the bone texture are uploaded (r3d-riders.js; brief 99: it used to run before the camera moved) */
    // [/hook:relod]
    if(CAMS.shot){ if(world.ctx.skyMesh) world.ctx.skyMesh.position.copy(cam.position); if(LOOK.shadows) LOOK.fitShadow(cam,CAMS.target); }   /* the sky follows the lens; the shadow box follows the action */
    phonePieces();   /* number 33 */
    if(INTV&&INTV.on){ const M=look&&look.mood, P=LOOK.post; INTV.wet=M&&M.rain>0?M.wet||0:0; INTV.film=P&&P.phone&&P.flags&&P.flags.tone==="race"?1:0; }   /* (the light on Victoria fits the weather and the picture's film: r3d-lady-b.js) */
    LOOK.face=ladyWant&&ivOn();   /* (the reporter's face fills the picture: no grainy corner shading on her skin) */ LOOK.frame(cam,CAMS.target,dt,tw,subjectDist());   /* the camera-relative lights (rim, kick) and the depth of field's focus (r3d-look.js) */
    tags();
    // [hook:sound]
    if(dt>0&&MX.Engine&&rollT<0){ ENG.clock=dtP; if(dtS<dt) for(let i=0;i<N;i++) RST[i].v*=dtS/dt; MX.Engine.frame(ENG); }   /* (in slow motion the engines' note falls with the picture, as before) */   /* the bikes' engines (mxsound.js MXWar.Engine): once a frame, with this frame's state; they never touch the race */
    // [/hook:sound]
  }
  /* the depth of field's subject: the rider nearest the middle of the picture within 34 m of the lens (0 = nobody: a wide shot, no blur) */
  const sjF=new THREE.Vector3();
  function subjectDist(){
    if(!LOOK.flags.dof) return 0;
    const lng=!!(LOOK.post&&LOOK.post.phone)&&cam.fov<32;   /* number 33: the phone's picture: a long lens (the broadcast cameras) focuses on its rider, the background goes soft (r3d-phone-post.js) */
    if(QUAL.tier.pieces&&!lng&&!(CAMS.replaying()||FLY.on||finished||mode==='gate')) return 0;   /* number 33: the depth of field is for replays and shows, never the live chase */
    cam.getWorldDirection(sjF); let best=0, bs=1e9, bf=0; const cmin=lng?Math.cos(cam.fov*Math.PI/180*0.75):0.62;
    for(let i=0;i<rs.length;i++){ const r=rs[i]; if((r.gone&&!r.crash)||!r.pos) continue;
      const dx=r.pos.x-cam.position.x, dy=r.pos.y-cam.position.y, dz=r.pos.z-cam.position.z, d=Math.sqrt(dx*dx+dy*dy+dz*dz);
      if(lng&&d>bf&&d<600&&dx*sjF.x+dy*sjF.y+dz*sjF.z>=cmin*d) bf=d;   /* number 33: the farthest rider in the long lens' view: the phone's depth of field keeps every rider sharp */
      if(d>(lng?160:34)||d<1.2) continue;
      const ca=(dx*sjF.x+dy*sjF.y+dz*sjF.z)/d; if(ca<cmin) continue;
      const sc=d*(1.9-ca); if(sc<bs){ bs=sc; best=d; } }
    if(lng&&LOOK.post.setBand) LOOK.post.setBand(bf);
    return best;
  }
  let VDT=0;   /* (the race clock's step of this picture, 0: the picture's own: see step) */
  /* one rider: speed, the axles (sprung masses on the wheels), the stance, the bike and body matrices */
  function rider(i,r,dt,isGate,tw){
    const fr=r.fr, s=r.s, onStart=r.onStart, fM=MOT.drawn(C,r,fr,tmpM);   /* (the physics audit: the drawn line without the centre-line's zigzags, r3d-motion.js) */
    const th=fM.th, cth=Math.cos(th), sth=Math.sin(th), nx=-sth, nz=cth, lat=r.lat;
    let x=fM.x+nx*lat, z=fM.z+nz*lat;
    // [hook:motion]
    /* (brief 74, defect 4) THE SEAM where the start path meets the loop: the two do not meet to the centimetre (a rider out at 2.7 m saw his point step 0.1-0.2 m back and
       across in one frame: drawn going sideways or backwards, up to 172 deg). The step becomes an offset that fades in 0.25 s (place and heading), so the bike rides on as it was going
       (N1: where start road and lap are one line (r3d-startroad.js evenStep: S.evn) nothing steps, and this itself made one of 5 cm: it goes by the track's metre, a man on the outside covers more ground) */
    if(r.wasOn&&!onStart&&!C.S.evn&&!r.crash&&!isGate&&dt>0&&r.init&&r.pos&&r.th!=null){ const ds=Math.max(0,r.D-(r.Dp!=null?r.Dp:r.D)), ox=r.pos.x+Math.cos(r.th)*ds-x, oz=r.pos.z+Math.sin(r.th)*ds-z;
      const o2=ox*ox+oz*oz, gs=slOn();   /* (gs, brief 91: with the gate start the pack comes to the join as wide as the road, and a real start meets the lap at up to 20 degrees (Unadilla 39): out at 4 m that is a step of 1.3 to 2.6 m: taken in too, over a longer time the bigger it is) */
      if(o2<(gs?9:1)){ let dh=r.th-(th+(r.psi||0)); while(dh>PI) dh-=2*PI; while(dh<-PI) dh+=2*PI; r.seam={x:ox,z:oz,h:Math.abs(dh)<(gs?0.9:0.3)?dh:0,T:gs?0.25+0.14*Math.sqrt(o2):0.25}; } }
    r.wasOn=onStart;
    if(r.seam){ if(dt>0){ const f=Math.exp(-dt/r.seam.T); r.seam.x*=f; r.seam.z*=f; r.seam.h*=f; } if(r.crash||Math.abs(r.seam.x)+Math.abs(r.seam.z)<0.002) r.seam=null; else { x+=r.seam.x; z+=r.seam.z; } }
    { const ao=MOT.ao(r,dt,isGate||!r.init); if(ao&&!r.crash){ x+=nx*ao; z+=nz*ao; } }   /* (the audit of the start: bikes never stand inside each other, drawn only: r3d-apart.js; at a bike's sideways pace: r3d-motion.js) */
    let v=r.ex?r.exV:r.rem?0:r.init&&(dt>0||VDT>0)?(r.D-r.Dp)/(VDT>0?VDT:dt):(isGate?0:MX.Course.vOfD(C,Math.max(0,r.D)));   /* (a remount rides on from a stop: r.rem; N1: VDT: by the race clock's own step, the one his place went by: after a picture of 0.86 s, told as 0.5, a man at 12 m/s was one of 20, and flew off the lip like one; and a picture drawn in between, told as nothing (renderOnce), gave him the course's speed) */
    if(!isFinite(v)||v<0) v=0; r.vp=r.v; r.v=r.init?r.v+(v-r.v)*Math.min(1,dt*10):v; r.vi=v;   /* (r.vi: this frame's own speed, unsmoothed: the jump arcs plan with it) */
    /* (2026-12-26, the lines: how fast he really rides: on the inside of a turn his way is shorter than the lane's, round the outside longer. The brakes, the springs, the gas, the dirt off his tyre and the engine's note follow this speed) */
    { const q=onStart||r.ex||r.rem?1:r.air&&r.wp!=null?(r.fl?clamp(r.fl.m,0.5,1.6):r.wp):clamp(1-fr.k*lat,0.62,1.40); if(r.wp==null||!r.init||!(dt>0)) r.wp=q; else r.wp+=(q-r.wp)*Math.min(1,dt*5); r.vw0=r.vw; r.vw=r.v*r.wp; }
    const acc=dt>0&&r.init&&r.vw0!=null?(r.vw-r.vw0)/dt:0;
    const hW=th+(r.psi||0)+(r.slp||0)+(r.seam?r.seam.h:0)+(r.mYo||0), wF=onStart?null:wheelGround(r,s,BIKE.WB/2,WPF,x,z,hW), wR=onStart?null:wheelGround(r,s,-BIKE.WB/2,WPR,x,z,hW);   /* (fix11: where each tyre really stands, and the dirt it really meets; the physics audit: from the bike as drawn, its sideways give and its yaw about its middle included) */
    const gF=ride(r,s,onStart,BIKE.WB/2,wF), gR=ride(r,s,onStart,-BIKE.WB/2,wR), tF=gnd(r,s,onStart,BIKE.WB/2,wF), tR=gnd(r,s,onStart,-BIKE.WB/2,wR);
    const gl0=onStart?0:clamp(MX.Course.ground(C,s,lat+0.5)-MX.Course.ground(C,s,lat-0.5),-1.2,1.2);   /* the dirt's slope across the lane (dy per lateral metre, + = rises to the right): the shadow and the lean's cap read it */
    const wh=onStart||r.crash||r.roll?0:whoopW(r,s);   /* fix5: how deep in a whoop section he is, and at what pace (0..1): the rider's hips go back, his legs work, the nose is light */
    const aF=onStart||r.crash?null:jumpArc(r,s+BIKE.WB/2,true), aR=onStart||r.crash?null:jumpArc(r,s-BIKE.WB/2,false);   /* this rider's own flight over a jump, from his speed at the lip */
    // [/hook:motion]
    if(r.fx){ fightPose(i,r); return; }
    if(r.crash){ crashPose(i,r,tw,dt); return; }
    let landed=false, impact=0;   /* this frame the bike touches down, and how hard: the axles' downward speed just before (m/s) */
    if(!r.init||dt<=0){
      initAxle(r.F,gF,aF,r.v); initAxle(r.Rr,gR,aR,r.v); if(!r.init&&r.jLP){ r.jLP.on=0; r.jLP.yP=null; } r.init=true; r.eF=r.eR=null;   /* (scale: the wheels are placed afresh too: wheelExt) */
      // [hook:motion]
      r.rem=false;
      // [/hook:motion]
      if(!r.init0||dt>0){ r.init0=true; r.aS=0; r.slo=0; r.wf=r.wfv=r.wr=r.wrv=0; r.slp=r.slpv=0; r.str=r.strv=0; }   /* (brief 115) */
      r.stand=standTarget(r,aF||aR); r.lean=leanTarget(r,gl0); r.lv=0; r.dab=0; r.dBk=0; r.kPs=0; r.gFt=null; r.dOn=0; r.dX=0; r.dabH=0; r.kP=0; r.gF=gF; r.gR=gR; r.vgF=r.vgR=0;
    } else {
      const sub=Math.max(1,Math.ceil(dt/(1/120))), h=dt/sub, vgF=(gF-r.gF)/dt, vgR=(gR-r.gR)/dt; r.vgF=vgF; r.vgR=vgR;
      const vyIn=(r.F.v+r.Rr.v)*0.5;
      const kg=r.roll?2.6:1; AXT=dt; AXV=r.vi!=null?r.vi:r.v; if(!leapStep(r,C,MX.Course,aF,aR,gF,gR,vgF,vgR,dt,r.v,kg,axle,!onStart&&!isGate&&!(wh>0)&&!r.rem)) for(let k=0;k<sub;k++){ axle(r.F,aF,gF,vgF,h,r.v,kg); axle(r.Rr,aR,gR,vgR,h,r.v,kg); }   /* (kg, number 13: a man who rolls over a jump soaks its lip up with his legs: the wheels go down the other side with the dirt) */
      // [hook:motion]
      if(!aF&&!aR&&!leapOn(r)) holdAir(r,gF,gR,dt);   /* (hotfix) off a jump arc the bike is ridden, not thrown (r3d-leap.js: a hop it flies is its own) */
      // [/hook:motion]
      r.gF=gF; r.gR=gR;
      const inAir=!!(aF||aR)||hopOn(r);
      landed=r.air&&!inAir; if(landed) impact=Math.max(0,-vyIn); if(landed&&r.jH&&r.jH.T1==null){ const H=r.jH, tm=LIVE&&LIVE.G&&LIVE.G.tm; H.T1=T; impact=H.k==="perfect"?clamp(H.hit*0.6,0.7,2.6):clamp(H.k==="short"?Math.max(H.hit,3.4+1.6*H.sev):H.hit,0.7,9); r.jT=T; r.jmv=tm&&tm.flag!=null&&r.mpr!=null&&(tm.L-r.mpr)*tm.p<6||r.lapN<=1&&r.D<(C.hsD||0)+60?0:H.mv; if(H.k==="crook"&&!r.wb) r.wb={T:T,a:0.14+0.18*H.sev,sd:H.sd}; }   /* (number 17: his momentum: the speed plan reads r.jT / r.jmv; none of it in the last seconds before the flag) */   /* (the dust: r3d-fx.js, FX.rider below) */
      if(inAir&&!r.air) r.toT=T;
      if(landed&&r.toT!=null&&T-r.toT>=1.15&&mode==="race"){ const rk=LIVE&&LIVE.ord?LIVE.ord.indexOf(r.seat):-1; if(rk===0||meSeats.indexOf(r.seat)>=0) CAMS.rpEvent("jump",i,{rank:rk,place:rk+1,air:+(T-r.toT).toFixed(2),ev:r.toT}); }   /* brief 72: a big jump of the leader or the person's rider (Often only) */
      if(inAir&&!r.air&&!aF&&!aR&&!r.fl) hopWay(r);
      r.air=inAir;
      r.stand+=clamp(standTarget(r,inAir)-r.stand,-dt*3.5,dt*3.5);
      { const lt0=leanTarget(r,gl0), fly=inAir&&airLean(r,C,MX.Course,dt,LEANGAIN), lt=inAir&&!(r.ln&&r.ln.end)?0:lt0, jl=!inAir&&r.jN&&r.jN.A?MX.Course.wrap(C,r.jN.A.a-r.s-BIKE.WB/2)/Math.max(5,r.v||0):9, vd=clamp((lt-r.lean)*6,-LEANRATE,LEANRATE)*(jl<0.3?sstep(-0.02,0.28,jl):1);   /* (number 17: in the air no bend of the lane leans a bike: he brings it upright; what it does beyond that is his scrub or his whip) */
        if(!fly){ r.lv=r.lv||0; const la=dt*(jl<0.3?18:LEANACC); r.lv+=clamp(vd-r.lv,-la,la); r.lean+=r.lv*dt; } offLean(r,dt); }   /* (fix5: a touch quicker into the turn; the lean also comes a fifth of a second AHEAD of the bend, below; brief 82: at most 2.6 rad/s and 16 rad/s2 (a roll-in of about 0.45 s to full lean, no step in the rate)) */
      /* fix5 THE LEG OUT (the CEO, "put their leg out as they're turning"): the inside foot comes off the peg and out, forward, a hand over the dirt, as soon as the turn asks for more than about 20 deg of
         lean (full at about 34), seated (not in the air, not standing on the pegs, not at a walk), and goes back as the turn ends: a third of a second each way, never a pop. The demand is the lane's
         (r.leanD, before the dirt's cap), so a sweeper at speed shows it a little and a berm turn all the way. */
      dabStep(r,inAir,dt); if(onStart&&RD.startLeg) RD.startLeg(r,rs,dt,inAir);   /* (package 4: the first turn: r3d-rider-gate.js) */   /* brief 82: the leg comes out BEFORE a hard turn, stays through it, goes back on the exit (view only: below) */
    }
    let yF=r.F.y, yR=r.Rr.y; const LsEq=BIKE.TRAVEL-BIKE.SAG;
    /* brief 115 THE BIKE ANSWERS HIS HANDS (the CEO, 2026-12-24: "it should move the way a bike should move"; VIEW ONLY: the point on the road, the speed and the clock are untouched). The weight goes forward on the brakes and back with
       the power, ON THE SPRINGS: each end carries 2 a h / (g WB) more or less of its load, 1.25 cm of fork a m/s2 (7 m/s2 of brakes: the front down 9 cm, the back up 8, the nose 6 degrees down, both tyres on the dirt; the chain holds the
       back up by half with the power). Two damped springs: the dive takes a fifth of a second, and when he lets go the fork comes back past its ride height once and settles. (It was a stiff pitch about one wheel: the fork never moved and
       the front tyre hung 5 to 15 cm over the dirt all the way down a straight.) */
    if(dt>0){ r.aS=(r.aS||0)+(clamp(acc,-12,12)-(r.aS||0))*Math.min(1,dt*11);
      { const sl=isGate||r.air?0:clamp((tF-tR)/BIKE.WB,-1,1); r.slo=(r.slo||0)+(sl-(r.slo||0))*Math.min(1,dt*9); }   /* (the hill: what gravity takes on a jump's face or gives on its back is no brake and no throttle: it moves no weight) */
      const aw=isGate||r.air?0:clamp((r.aS+G*r.slo/Math.sqrt(1+r.slo*r.slo))*(1-0.8*wh),-8,8), fT=aw<0?-0.0128*aw:-0.0100*aw, rT=aw<0?-0.0112*aw:-0.0060*aw, fk=LU&&(isGate||onStart)?LU.fork(i,r.aS):0, n=Math.max(1,Math.ceil(dt/0.0083)), h=dt/n;   /* (fk: at the gate he pushes the forks down; the start device holds them there to the first turn) */
      for(let k=0;k<n;k++){ r.wfv+=(110*(fT+0.0128*fk-r.wf)-10.5*r.wfv)*h; r.wf+=r.wfv*h; r.wrv+=(81*(rT-r.wr)-11.5*r.wrv)*h; r.wr+=r.wrv*h; } }
    yF-=clamp(r.wf||0,-0.09,0.12); yR+=clamp(r.wr||0,-0.06,0.09);
    /* fix11 THE BUMP STOP AND THE BELLY (measured: through the whoops the front tyre was up to 0.18 m under a crest and the frame up to 0.11 m: the shock ran out of travel and the drawn wheel went on
       into the dirt; the chassis hung between two faces with the crest between the wheels). (1) An axle point is never nearer the dirt than its wheel's centre plus the fork's last 1.2 cm (the fork
       has bottomed: the stop lifts the chassis, it never lets the tyre through); the spring state is lifted with it and its downward speed is killed (a bump stop). (2) The chassis' lowest line
       (BELLY above the bike's origin, the frame and the engine) is never under the dirt along its length: the whole bike is lifted (both axle points, so the wheels stay on the dirt and the fork
       extends: it rocks over the crest instead of cutting it). */
    if(!onStart){
      const fF=tF+BIKE.WR+0.012, fR=tR+BIKE.WR+0.012;
      if(yF<fF){ const m=Math.min(0,r.vgF||0); r.F.y+=fF-yF; yF=fF; if(r.F.v<m) r.F.v=m; } if(yR<fR){ const m=Math.min(0,r.vgR||0); r.Rr.y+=fR-yR; yR=fR; if(r.Rr.v<m) r.Rr.v=m; }   /* (N1: stopped by the dirt he goes on WITH the dirt: down a landing it falls at 6 m/s, and set to a standstill he was thrown up by those 6 m/s: the front wheel popped up 80 cm behind every second landing at RedBud's table) */
      if(!aF&&!aR&&!r.air&&!wF.sh&&!wR.sh){ let need=0;
        for(let q=0;q<3;q++){ const t=BELLYT[q], yc=yR+(yF-yR)*t-BIKE.WR-LsEq+BELLY, gb=MX.Course.ground(C,wR.s+(wF.s-wR.s)*t,wR.lat+(wF.lat-wR.lat)*t)+0.01-yc; if(gb>need) need=gb; }
        if(need>0){ yF+=need; yR+=need; } }
    }
    if(!onStart&&!isGate){ const raw=Math.atan2(yF-yR,BIKE.WB); if(!(dt>0)||r.pf==null||Math.abs(raw-r.pf)>0.9){ if(r.pf==null||dt>0){ r.pf=raw; r.pfv=0; r.pfr=raw; r.pfw=0; } } else { r.pfw+=(clamp((raw-r.pfr)/dt,-5,5)-r.pfw)*Math.min(1,dt/0.03); r.pfr=raw; const n=Math.max(1,Math.ceil(dt/0.0084)), h=dt/n; for(let k=0;k<n;k++){ r.pfv=clamp(r.pfv+clamp(484*(raw-r.pf)+44*(r.pfw-r.pfv),-80,80)*h,-4.2,4.2); r.pf+=r.pfv*h; } }
      const ym=(yF+yR)/2, dy=BIKE.WB/2*Math.tan(r.pf); yF=ym+dy; yR=ym-dy; const a=tF+BIKE.WR+0.012-yF, b=tR+BIKE.WR+0.012-yR; if(a>0){ yF+=a; if(b<0) yR+=a*0.5; } if(b>0){ yR+=b; if(a<0) yF+=b*0.5; } } else r.pf=null;   /* (number 17: a bike and a man do not snap from a landing into the next ramp: the frame turns with its own weight, forks and shock take up the rest; no tyre goes under the dirt. 17b: the spring is told how fast the line under the wheels turns (r.pfw), so it follows a ramp without lagging behind it: he left every lip with the nose 10 to 24 degrees under his path and lifted it in the air) */
    const pitch=Math.atan2(yF-yR,BIKE.WB);
    let oy=(yF+yR)/2-BIKE.WR-LsEq;
    /* polish: weight transfer: the bike squats and lifts its front under hard throttle (the gate drop, out of a turn) and dives on the
       brakes into a turn, pivoting on the wheel that stays down */
    /* brief 115: that is the springs' now (above). What is left here is the front wheel coming OFF the dirt: light in the whoops, and now and then out of a turn or off the gate, when he has more power than weight: a hand's width, for a moment
       (r.wlS: his luck of this turn, a seeded third of them: dabStep; it is used up in about a second) */
    if(r.wlS>0&&r.pa>0.02&&!onStart&&dt>0) r.wlS*=Math.exp(-1.3*dt);
    const paT=(isGate||r.air||onStart&&r.D<0.5)?0:(onStart?0.055*sstep(3,6.5,r.aS||0)*(0.35+0.65*((i*7919)%10)/9):0.085*sstep(2.2,4.2,r.aS||0)*(r.wlS||0)*(1-sstep(0.35,0.7,Math.abs(r.lean||0))))+0.03*wh;   /* (fix5: the front wheel light through the whoops) */ r.pa=(r.pa||0)+(paT-(r.pa||0))*Math.min(1,dt*7); if(FIN) r.pa=FIN.lift(i,r.pa,dt);
    oy+=BIKE.WB/2*Math.abs(Math.sin(r.pa));
    // [hook:motion]
    /* THE BIKE POINTS WHERE IT GOES: its heading is the track's plus the angle of its own path (the lateral speed against the forward speed,
       low-passed 0.12 s; the bike no longer crab-walks across a lane with its nose locked to the track), and a lane change leans it into the
       turn it makes (the lateral acceleration, low-passed 0.15 s) */
    { const vf=Math.max(r.pm?0.8:2,(r.v||0)*(1-fr.k*lat)), psiT=isGate?0:Math.atan2((r.vlD!=null?r.vlD:(r.vl||0))+(r.ao?r.aov||0:0),vf)*sstep(r.pm?0.1:0.3,r.pm?0.8:2.0,r.v||0);   /* (brief 74: r.vlD, the sideways speed as drawn, limits and all) */
      if(dt>0){ if(r.pm&&r.phd!=null) r.psi=r.phd; else r.psi+=(psiT-r.psi)*Math.min(1,dt/(r.psiHold>0?0.35:0.12));   /* (past a pile-up he rides where his plan points: r3d-pileplan.js) */ if(r.psiHold>0) r.psiHold-=dt; sway(r,!r.air?r.al||0:!(r.ln&&r.ln.end)?0:r.fl?r.alF:r.al||0,dt); }
      else if(!isFinite(r.psi)) r.psi=0; }   /* (number 17: and points along that line: in the air too, the way he goes, r3d-flow.js) */
    /* brief 115 THE BACK END STEPS OUT AND IS CAUGHT: with the power on in a leaned bike the rear tyre drifts to the outside (up to 8 degrees, more on sand, a little on the brakes at the way in), a quick damped spring, and THE BARS (st.steer below)
       turn against it. The bars lead the bend: at walking and turning speed they turn in 0.2 s before the lean comes; at speed a lean is begun by a short push the other way, and a leaned bike needs less of them */
    { const on=!onStart&&!r.air&&!isGate, sg=(r.lean||0)<0?-1:1, la=Math.abs(r.lean||0), v1=r.v||0;
      if(dt>0){ const sT=on?sg*sstep(0.26,0.58,la)*(0.150*sstep(0.8,3.6,Math.max(r.aS,0.9*(RST[i].aP||0)))*(r.slS||0.7)*(r.lp?r.lp.slip:1)+0.045*sstep(2,5.5,-r.aS))*clamp((v1-2)/3,0,1)*(1+0.4*(fr.sand||0)):onStart&&!isGate&&!r.air&&mode==="race"?snake(i,T,v1):0, n=Math.max(1,Math.ceil(dt/0.0083)), h=dt/n;   /* (the gate team: off the gate the bikes weave a little, r3d-start-go.js) */
        const kS=onStart?fr.k:MX.Course.frame(C,s+clamp(0.35+v1*0.17,0.5,2.8),tmpP).k, hi=sstep(5,13,v1), stT=isGate?0:r.air?Math.atan(BIKE.WB*fr.k)*0.25:Math.atan(BIKE.WB*kS/Math.max(0.35,1-kS*(r.lat||0)))*(1.0-0.40*hi)-0.036*(r.lv||0)*hi;
        for(let k=0;k<n;k++){ r.slpv+=(78*(sT-r.slp)-9.4*r.slpv)*h; r.slp+=r.slpv*h; r.strv+=(360*(stT-r.str)-34*r.strv)*h; r.str+=r.strv*h; } r.slp=clamp(r.slp,-0.17,0.17); } }
    const yM=MOT.yaw(r,fr.k,lat,r.v||0,dt,isGate||r.air||r.pm&&r.phd!=null), hd=th+r.psi+(r.slp||0)+(r.seam?r.seam.h:0)+yM;   /* the bike's heading (brief 74: plus what is left of the start path's seam; the physics audit, yM: turned about its middle so the back wheel runs along it, r3d-motion.js) */
    let roll=r.lean+swayLean(r.alF), yaw=-hd, pz=pitch+r.pa; if(r.ln&&r.ln.q&&!isGate){ x+=nx*r.ln.q; z+=nz*r.ln.q; }   /* (N1: in the air the bike turns about the weight of bike and man: r3d-lean.js) */
    if(Math.abs(roll)>0.5&&!(r.air&&r.ln&&r.fl&&r.ln.f===r.fl)){ const sg=roll<0?-1:1, c0=Math.min(leanCap(sg*gl0,Math.abs(r.dab||0),r.cmpA||0),Math.max(natLean(sg*gl0),Math.abs(r.lean))+0.05), cp=r.cpD=r.cpD>0&&dt>0?r.cpD+clamp(c0-r.cpD,-0.9*dt,0.9*dt):c0; roll=sg*satLean(Math.abs(roll),cp); } else r.cpD=0; if(dt>0) r.rdv=clamp((roll-(r.rd||0))/dt,-3,3); r.rd=roll;   /* (fix5: the lane-change term stacked on the lean was 67 deg: the same cap holds the sum; N1: the cap itself moves evenly (every stroke of the springs stood the bike up 3 degrees at once); r.rd: the lean as drawn: he leaves the lip with it) */
    const rv=isGate?revK(r.k,tw):0;   /* brief 91: this rider's rev (0 idle .. 1 on the limiter; his own start within 0.3 s of the others') */
    /* the men in the line (r3d-lineup.js): his foot on the ground, the bike leaned onto it, his own place, look and hands; after the drop the foot is dragged and what stood aslant runs out */
    const lu=!LU?null:isGate?LU.gate(i,dt,rv,lat):onStart&&mode==="race"&&!r.crash?LU.away(i,T,r.D+gridBack(i)):null;
    if(isGate){ roll=0; pz+=Math.sin(tw*31+i)*0.0015+rv*0.005*Math.sin(tw*47+i*2.1); }
    if(lu){ r.dab=lu.dab; roll+=lu.ln; yaw+=lu.yw; x+=cth*lu.dx; z+=sth*lu.dx; if(lu.wl>0&&!isGate&&!r.air){ pz+=lu.wl; oy+=BIKE.WB/2*Math.sin(lu.wl); } }
    /* brief 76 (defect 9): THE LANDING. The axles fly the arc with the suspension hung out, then the front lands first and compresses while the rear still flies: the bike touched down
       nose-down 7-14 deg against its landing (lab p50 10 deg). In the last 0.2 s of a flight (past 35% of it) the bike's pitch is brought to the landing's own slope (the dirt under both
       wheels at his touch point, read once per flight), held while the rear comes down, and handed back to the axles over about 0.1 s after the touch. Draw only (the replay ring records
       the drawn pose) */
    { const lq=leapLand(r); if(lq>=0){ landed=lq>0; impact=lq>0?lq:0; } }   /* (r3d-leap.js: the dust, the knees and the sound at the real touch of the tyres) */
    if(!isGate&&dt>=0&&b76on()&&!leapOn(r)){ const J=r.air?(r.jF||r.jR):null;
      if(J&&J.d>0){ if(J.pl==null){ const sl=J.a+J.d; J.pl=Math.atan2(MX.Course.ground(C,sl+BIKE.WB/2,r.lat)-MX.Course.ground(C,sl-BIKE.WB/2,r.lat),BIKE.WB); }
        const xf=MX.Course.wrap(C,s+BIKE.WB/2-J.a), xq=xf>J.d+BIKE.WB+2?-1:xf, tl=(J.d-xq)/Math.max(4,J.v), w=(1-sstep(0,0.2,tl))*sstep(0.35,0.6,xq/J.d);
        const Hj=J.H; if(Hj){ const te=Math.atan(J.tan-G*J.d/(J.v*J.v)); if(J.pd==null) J.pd=clamp(J.pl+Hj.e-te,-0.30,0.34); const u=clamp(xq/J.d,0,1); r.pO=xq<0?0:xq>=J.d?J.pl+Hj.e-pz:J.pd*u*u*(3-2*u)+Hj.h*Math.sin(PI*u); if(xq>=J.d&&Math.abs(r.pO)>0.35) r.pO=0.35*Math.sign(r.pO); } else r.pO=w*(J.pl-pz); }   /* (number 17: two wheels on one arc turn the bike by themselves, as in life; what is left to the landing's slope is spread over the whole flight, not thrown in at the end) */
      else if(r.pO){ r.pO*=Math.exp(-Math.max(0,dt)/(r.jH&&r.jH.sev>0?0.15:0.1)); if(Math.abs(r.pO)<1e-3) r.pO=0; }
      if(r.pO) pz+=r.pO; }
    // [/hook:motion]
    /* HOW HE RIDES THE JUMP (number 17, r3d-air.js): scrubs, whips, a bike that moves about under him, on every picture setting (the whip of brief 75 was off on the TV). The bike turns about the weight of bike and man, not about its tyres */
    if(!isGate&&!onStart&&!r.roll){ const J=r.air?(r.jF||r.jR):null; if(J||r.awr||r.awy||r.awn||r.awc){ let xa=0; if(J){ xa=MX.Course.wrap(C,s+BIKE.WB/2-J.a); if(xa>J.d+BIKE.WB+2) xa=0; } AIRW.i=i; AIRW.J=J; airStep(r,r.crashPlan&&J&&r.crashPlan.A===J.A?null:J,xa,dt,airCtx);
        if(r.awr||r.awy||r.awn){ const r0=roll; roll=r0+(softRoll(r0+r.awr)-softRoll(r0)); yaw-=r.awy; pz+=r.awn; const q0=HC*(Math.sin(r0)-Math.sin(roll)); x+=nx*q0; z+=nz*q0; oy+=HC*(Math.cos(r0)-Math.cos(roll)); } } }
    else if(r.awr||r.awc) r.awr=r.awy=r.awn=r.awc=0;
    if(FIN&&r.air){ const k=FIN.att(i,r); if(k){ roll+=k.roll; yaw+=k.yaw; pz+=k.pz; } }   /* (number 12: the winner's trick) */ else if(FIN&&FIN.joy&&r.ex===1){ const k=FIN.joy.ground(i,hd); if(k){ roll+=k.roll; yaw+=k.yaw; x+=k.x; z+=k.z; } }   /* (number 31: he turns the bike under him where he stands) */
    /* (scale, 2026-10-19: the CEO, "the suspension needs to be better") THE WHEELS: the dirt pushes a wheel up at once; off the dirt it comes back down no faster than the fork's and
       the shock's rebound (wheelExt), to full extension at most. Through the whoops the tyres ride the tops and leave the backs, the fork and the shock working from full extension to
       about 0.15 m at every crest; the drawn stroke ends at the real bottom (0.19 m from sag: 0.29 of the 0.30 m travel; it was drawn to 0.28 from sag, past the bottom) */
    { const H=r.jH; let yT=0, rT=0; if(H&&H.y&&r.air&&H.T1==null){ const J=r.jF||r.jR; if(J&&J.H===H){ let u=MX.Course.wrap(C,s+BIKE.WB/2-J.a); if(u>J.d+BIKE.WB+2) u=0; u=clamp(u/J.d,0,1); yT=H.sd*H.y*sstep(0.1,0.8,u); rT=-H.sd*H.y*0.7*sstep(0.05,0.5,u)*(1-sstep(0.5,0.92,u)); } }
      if(yT||r.jy){ const f=dt>0?Math.min(1,dt/(r.air?0.07:0.15)):0; r.jy=(r.jy||0)+(yT-(r.jy||0))*f; r.jro=(r.jro||0)+(rT-(r.jro||0))*f; if(!yT&&Math.abs(r.jy)<0.003){ r.jy=0; r.jro=0; } yaw-=r.jy; roll+=r.jro||0; } }   /* (number 17: crossed up in the air, straightened out after the touch; N1: his lean is back before it, a bike that touched down rolled over swung upright under him in a tenth of a second) */
    const mk=r.crashPlan||r.wb||r.ct?mistake(i,r,roll,pz):r.jH||r.jb?jumpBody(r,dt):null; if(mk&&mk.on){ roll+=mk.r; yaw-=mk.y; pz+=mk.p; if(mk.h>0&&mk.p<0&&!r.air) oy-=BIKE.WB/2*Math.sin(mk.p)*mk.h; if(mk.l){ x+=nx*mk.l; z+=nz*mk.l; } }   /* (brief 98: the mistake before a fall, the wobble of a rider who was touched) */
    if(r.crashPlan){ const h=r.hs0||(r.hs0={r:0,p:0,y:0,l:0}); let dy=-yaw-th; while(dy>PI) dy-=2*PI; while(dy<-PI) dy+=2*PI; h.r=roll; h.p=pz; h.y=dy; h.l=mk&&mk.on?mk.l:0; const ht=T-(h.t||-9); h.vd=ht>0.004&&ht<0.3?Math.max(0,r.D-h.D)/ht:ht>=0.3?0:h.vd; h.D=r.D; h.t=T; }   /* (vd: how fast the picture carried him along the track (the fall's own measure: on the start's funnel the world speed is more): the fall goes on at that speed, r3d-crash.js build) */   /* (how he goes into the fall: crashPose starts from it) */
    const compF=clamp(LsEq-wheelExt(r,"eF",yF,tF,dt),-BIKE.SAG,LsEq-0.01), compR=clamp(LsEq-wheelExt(r,"eR",yR,tR,dt),-BIKE.SAG,LsEq-0.01); r.cmpA=0.5*(compF+compR);   /* (brief 82: the lean's cap reads how far the chassis sits down on its springs, next frame) */
    /* fix11 THE DRAWN TYRES ON THE DIRT, EXACT. The axle heights above are a vertical-bike model; the drawn bike is pitched and leaned, its front wheel slides up a fork raked 27 deg and its rear
       axle swings on an arm, so a tyre could still stand up to 6 cm under the dirt (the wheel's height above the origin is xl sin(pitch) + yl cos(roll) cos(pitch), its lowest point R sqrt(1 - (sin(roll)
       cos(pitch))^2) under its centre: the same geometry r3d-bike.js poseBike draws). Here the bike's lowest tyre points are computed as drawn and the bike is raised, pitched about the wheel that
       is fine, by what a tyre is short of its dirt (never lowered: a wheel in the air or on a rebounding fork stays as it is). */
    { const sn=clamp((BIKE.RA.y+compR-BIKE.PIVOT.y)/BIKE.ARM,-0.97,0.97), xF=BIKE.FA.x+BIKE.UP.x*compF, yFl=BIKE.FA.y+BIKE.UP.y*compF, xR=BIKE.PIVOT.x-BIKE.ARM*Math.sqrt(1-sn*sn), yRl=BIKE.PIVOT.y+sn*BIKE.ARM;
      let dF, dR;
      if(wF&&wR&&!wF.sh&&!wR.sh&&(Math.abs(roll)>0.12||!wF.flat||!wR.flat)){ dF=ringDip(wF,xF,yFl,BIKE.WB/2,oy,roll,pz,hd); dR=ringDip(wR,xR,yRl,-BIKE.WB/2,oy,roll,pz,hd); }   /* (the dirt under the tyre's own ring, lean and all) */
      else { const sr=Math.sin(roll), cr=Math.cos(roll), sp=Math.sin(pz), cp=Math.cos(pz), ay=sr*cp, rk=BIKE.WR*Math.sqrt(Math.max(0,1-ay*ay));   /* (the flat start strip: the ring's lowest point against its height) */
        dF=Math.max(0,tF-(oy+xF*sp+yFl*cr*cp-rk)); dR=Math.max(0,tR-(oy+xR*sp+yRl*cr*cp-rk)); }
      if(dF>0||dR>0){ oy+=(dF+dR)/2; pz+=(dF-dR)/BIKE.WB; } }
    eul.set(roll,yaw,pz,"YZX"); q.setFromEuler(eul);
    BW.compose(v3.set(x,isGate&&rv>0?oy+rv*(0.005*Math.sin(tw*61+i*2.1)+0.004*Math.sin(tw*43+i*1.3)):oy,z),q,sc1); if(FIN) FIN.hold(i,BW,roll,yaw,pz);   /* (brief 91 round 1: the bike and the rider on it shake about 5 cm top to bottom at 7 and 5 times a second on the limiter) */
    { const vw=(r.vi!=null?r.vi:r.v)*(r.wp||1); MOT.spin(r,x,z,hd,(r.str||0)-(r.slp||0)*0.95,vw,r.air||isGate?1:1+0.5*(RST[i].slip||0)*sstep(1,4,r.aS||0)-0.55*sstep(4,8,-(r.aS||0)),dt,r.air||isGate); }   /* (the physics audit: each wheel at its own axle's road speed, r3d-motion.js) */   /* (brief 115: with the power on the back wheel turns faster than the road, on hard brakes it is half locked) */   /* the wheels turn with the bike's drawn speed this frame (hotfix: the smoothed speed spun them on a bike drawn standing still) */
    /* the rider crouches with the CHASSIS' load (the springs over the ground the chassis rides: a landing, a compression), not with a wheel punching a whoop's crest under a calm
       chassis (scale: the drawn wheels now track every crest, and a crouch from them bobbed the rider 4-5 cm at every whoop) */
    const crouch=clamp((2*LsEq-(yF-gF-BIKE.WR)-(yR-gR-BIKE.WR))*1.6,0,0.6)+(isGate?(lu?0.26+0.26*lu.low:0.5)+0.16*rv+0.02*rv*Math.sin(tw*23+i*1.9):0);   /* (brief 91: on the revs he crouches over the bars and bounces a little) */
    const gy=Math.min(tF,tR), hAir=Math.max(0,oy-gy);
    /* the per-rider state every module reads (CONTRACT.md) */
    const st=RST[i];
    // [hook:motion]
    st.visible=true; st.me=!!list[i].me; st.red=!!list[i].red; st.x=x; st.y=oy; st.z=z; st.th=hd; st.yaw=yaw; st.pitch=pz;   /* st.th = the bike's heading (the track's + its path angle): the roost leaves the real rear wheel */
    // [/hook:motion]
    st.v=r.vw; st.acc=acc; st.lat=r.lat; st.s=s; st.D=r.D; st.onStart=onStart; st.k=fr.k; st.tag=fr.tag||""; st.sand=fr.sand||0; st.gate=isGate; { const m0=st.lu; st.lu=lu; if(lu&&lu.g.e>0.001) st.ges=lu.g; else if(m0&&st.ges===m0.g) st.ges=null; }
    st.air=r.air; st.landed=landed; st.impact=impact; st.hAir=hAir; st.gF=gF; st.gR=gR; st.tF=tF; st.tR=tR; st.gy=gy;
    st.compF=compF; st.compR=compR; st.spinF=r.spinF; st.spinR=r.spinR; st.stand=isGate?0:r.stand; st.dab=r.dab; st.dabH=r.dabH||0; st.kP=r.kP||0; st.gFt=r.gFt; st.lean=roll; st.gl=gl0; st.whoop=wh; st.tir=mode==="race"?clamp(((r.lapN||1)-1)/Math.max(2,lenLaps)-0.45,0,0.55)/0.55:0; st.crouch=Math.min(0.8,crouch+(r.awc||0)+(!r.air&&!isGate&&r.jN&&r.jN.A?airPre(MX.Course.wrap(C,r.jN.A.a-s-BIKE.WB/2)/Math.max(5,r.v||0),r.jN.A.b-r.jN.A.a,r.jN.A.run):0)+(!r.air&&!isGate&&!onStart?soakAt(C,s+0.08*(r.v||0),r.v||0):0)); st.rev=rv;
    st.crash=null; st.body=null; st.limbs=null; st.fallen=false;
    /* brief 115: what his eyes and hands know (r3d-rider-pose.js workStep / poseRide): the change of speed a quarter of a second ahead (m/s2: the model's own schedule there, plus what this rider does
       differently from it now, held up in traffic or catching up: he shuts the gas and reaches for the lever BEFORE the bike slows, and never brakes a bike that is pulling away), the bend
       0.8 s ahead (he looks there first), the time left in the air, the bars' turn (against the slide: above) */
    st.slo=r.slo||0;
    { const D0=Math.max(0,r.D), vq=r.v||0; if(isGate||r.rem||r.boot){ st.aP=isGate?0:(r.aS||0); r.n1=r.n2=r.eA=0; }
      else { const e=Math.max(0.5,vq*0.06), ld=Math.max(0.8,vq*0.24), ra=clamp(vq/Math.max(1,MX.Course.vOfD(C,D0)),0.5,1.4), a0=schedA(D0,e)*ra, a1=schedA(D0+ld,e)*ra;
        if(dt>0){ r.n1=(r.n1||0)+(a0-(r.n1||0))*Math.min(1,dt*10); r.n2=(r.n2||0)+(r.n1-(r.n2||0))*Math.min(1,dt*11); r.eA=(r.eA||0)+(clamp((r.aS||0)-r.n2,-9,9)-(r.eA||0))*Math.min(1,dt*9); }
        st.aP=clamp(a1+(r.eA||0),-12,12); } if(r.ex) st.aP=clamp(r.exA,-12,12);
      st.kE=onStart||isGate?0:MX.Course.frame(C,s+Math.max(2,vq*0.8),tmpP).k; const J=r.air?(r.jF||r.jR):null; st.tl=null; if(J&&J.d>0){ const xf=MX.Course.wrap(C,s+BIKE.WB/2-J.a); st.tl=xf>J.d+BIKE.WB+2?0:Math.max(0,(J.d-xf)/Math.max(4,J.v)); }
      st.steer=clamp((r.str||0)-(r.slp||0)*0.95-(r.awy||0)*1.05-(r.awr||0)*0.18+(mk&&mk.on?mk.st:0),-BIKE.STEER_MAX,BIKE.STEER_MAX); st.mU=mk&&mk.on?mk.U:0; st.mB=mk&&mk.on?mk.B:0; st.mP=mk&&mk.on?mk.P:0; }
    /* brief 82 THE TEAR-OFF'S GATES (view only: this reads the model's road and the drawn state and writes two flags for r3d-rider-pose.js; nothing flows back). st.toHold: this very moment is calm (a plain straight, on the
       ground, not just landed, not in the start, not in a remount's first 2.2 s, not in a hard turn, riding at pace). st.toOK: a tear-off may START: calm for 0.7 s, the dirt on the lens is worth it (checked only when it is over
       0.55), the road is plain for the next 30 m (the track's tag, its bend, and the model's own speed: a braking zone is a drop of 8% in the next 30 m), nobody within 5 m in front in his lane. */
    /* E5 (2026-12-27, the CEO: "I still haven't seen a rider rip their tear strip off"): a tear-off is view only, so it may wait for the lens and the lens for it. st.toSee: his helmet is in the live picture, ahead of the lens and at least a twelfth of its
       height (0 when not: the number is the helmet's share of the height); st.toCmd: the director's tear shot (r3d-cams.js) asks him to do it now. A man who is seen (or asked) tears at a lens of 0.28 after 0.35 s of calm instead of at his own 0.60-0.85 after 0.7 s;
       the road, the braking zone, the traffic ahead are checked as ever (st.toGo = every safety check, without the dirt). Nothing flows back into the model. */
    { const tg2=fr.tag||"", calm=!r.air&&!landed&&!onStart&&!isGate&&!r.rem&&!r.boot&&tg2===""&&Math.abs(fr.k)<1/40&&!r.dOn&&(r.v||0)>7&&r.D>40;
      r.toQ=calm?(r.toQ||0)+dt:0; st.toHold=calm; st.toHoldL=!r.air&&!landed&&!onStart&&!isGate&&!r.rem&&!r.boot&&tg2===""&&Math.abs(fr.k)<1/20&&!r.dOn&&(r.v||0)>5;   /* (E5 round 2: a tear-off that is under way and was asked for or seen goes on through a gentle bend) */ st.toOK=false; st.toGo=false; st.toSee=0;
      if(isGate){ st.lens=0; st.toCmd=false; }
      if(calm&&!isGate&&r.pos&&!CAMS.replaying()){ const hx=r.pos.x-cam.position.x, hy=r.pos.y-cam.position.y, hz=r.pos.z-cam.position.z, dd=Math.sqrt(hx*hx+hy*hy+hz*hz); if(dd>0.8&&dd<9){ const tn=Math.tan(cam.fov*Math.PI/360), sz=0.30/(2*dd*tn); if(sz>=1/12){ tagP.set(r.pos.x,(r.gy!=null?r.gy:r.pos.y-1)+1.5,r.pos.z).project(cam); if(tagP.z<1&&Math.abs(tagP.x)<0.9&&Math.abs(tagP.y)<0.88) st.toSee=sz; } } }
      st.toWhy=calm?5:6;
      if(calm&&r.toQ>0.35&&((st.lens||0)>(st.toSee>0||st.toCmd?0.26:0.40)||VIEW.tearWant===true)){ let ok=true; const v0=r.v||0; st.toWhy=0;
        const dMax=st.toCmd?12:st.toSee>0&&VIEW.tearWant!==true?24:30; for(let d=6;d<=dMax&&ok;d+=6){ const f2=MX.Course.frame(C,r.s+d,tmpO);   /* (E5: the whole tear-off is 1.1 s: 24 m at 22 m/s) */ if(f2.tag!=="") { ok=false; st.toWhy=1; } else if(Math.abs(f2.k)>(st.toCmd?1/25:1/50)){ ok=false; st.toWhy=2; } else if(!st.toCmd&&MX.Course.vOfD(C,r.D+d)<v0*0.92){ ok=false; st.toWhy=3; }   /* (a tear-off the picture asked for: a gentle bend or a small lift is no reason to refuse) */ }
        for(let q=0;q<rs.length&&ok;q++){ const o2=rs[q]; if(o2===r||o2.gone||o2.crash) continue; const dd=apart(o2.D-r.D); if(dd>-1&&dd<5&&Math.abs((o2.lat||0)-r.lat)<1.1){ ok=false; st.toWhy=4; } }
        st.toGo=ok; st.toOK=ok&&((r.toQ>0.7&&(st.lens||0)>0.55)||((st.toSee>0||st.toCmd)&&(st.lens||0)>0.26)); } }
    /* number 10 (rough.js, view only): a rider who was wronged shows it: the model says who and when (tm.ro.g: [t ms, seat, gesture, toward seat]); the left hand comes off the bar only on a calm stretch (the tear-off's rule: st.toHold), about 1.1 s, and a stretch
       that stops being calm ends it. The picture only: nothing flows back into the model. */
    { const gl=LIVE&&LIVE.G&&LIVE.G.tm&&LIVE.G.tm.ro&&LIVE.G.tm.ro.g; let Y=st.rg;
      if(gl&&gl.length&&!r.crash&&!r.gone&&!st.home&&!st.trk){ const ct=LIVE.ct;
        if(!Y||Y.k===0){ for(let q=0;q<gl.length;q++){ const x=gl[q]; if(x[1]===r.seat&&ct>=x[0]&&ct<x[0]+6000&&x[0]!==(Y&&Y.done)&&st.toHold&&r.toQ>0.5&&r.pos&&cam.position.distanceTo(r.pos)<28&&inPicture(r)){ const od=rs.find(o2=>o2.seat===x[3]); Y=st.rg={k:RG_K[x[2]]||2,e:0,t:0,s:od?(od.lat>r.lat?1:-1):1,rx:0,hon:0,done:x[0],len:x[2]===5?1.0:0.8,fin:x[2]===5,on:1}; break; } } }
        if(Y&&Y.on){ Y.t+=dt; const ok=st.toHold||Y.t>0.35; const up=Math.min(1,Y.t/0.25), dn=Math.min(1,Math.max(0,(Y.len-Y.t)/0.25)); Y.e=ok?0.8*Math.min(up,dn):Math.max(0,Y.e-dt*5);   /* small and short: seen when the camera is there anyway */ if(Y.t>=Y.len||(!ok&&Y.e<=0.001)){ Y.on=0; Y.e=0; Y.k=0; } }
        if(Y&&Y.on&&Y.e>0.001&&!st.ges){ st.ges=Y; st.toOK=false; } }
      if(Y&&!Y.on&&st.ges===Y) st.ges=null; r.rgk=Y&&Y.on&&Y.e>0.05?Y.k:0; }   /* (r.rgk: the gesture being shown, for the test bench) */
    // [hook:fx]
    /* the effects inputs (r3d-fx.js owns these formulas): the throttle and the rear wheel's wheelspin as 0..1 (st.throttle, st.slip), how hard it
       throws dirt (st.roost); st.mud (0..1, kept between frames, raised when riding in another rider's roost) is raised in FX.rider */
    FX.inputs(st,dt); if(mk&&mk.on&&mk.gas){ st.throttle=1; st.slip=Math.max(st.slip,0.6); st.roost=st.slip*8; }   /* (brief 98: over-gassed: the grip, the engine's sound and the dirt off the tyre) */
    // [/hook:fx]
    // [hook:bike]
    /* extra pose inputs for the bike (read by r3d-bike.js poseBike): st.compF / st.compR (suspension compression, m), st.spinF / st.spinR (wheel spin, rad), and
       st.lodD: the distance to the lens that picks the level of detail (a bike behind the lens or well outside the picture counts as far; a narrow lens as near),
       st.mud (0..1, kept between frames): the dirt builds up with the distance ridden, faster in sand, and a hard landing throws more on */
    { const bv=st.bv||(st.bv=new THREE.Vector3()), bq=st.bq||(st.bq=new THREE.Quaternion()), cp=st.cp||(st.cp=new THREE.Vector3()), th2=Math.tan(cam.fov*PI/360);
      /* a cut (the camera jumped): the level of detail is chosen afresh, never from the last shot's */
      st.lodCut=cp.distanceToSquared(cam.position)>9; cp.copy(cam.position);
      const dd=Math.sqrt((cam.position.x-x)*(cam.position.x-x)+(cam.position.y-oy)*(cam.position.y-oy)+(cam.position.z-z)*(cam.position.z-z));
      bv.set(x-cam.position.x,oy+0.6-cam.position.y,z-cam.position.z).applyQuaternion(bq.copy(cam.quaternion).invert()); const dz2=-bv.z;
      const off=dz2<-1||Math.abs(bv.x)>th2*cam.aspect*dz2+4||Math.abs(bv.y)>th2*dz2+4;
      /* brief 99: how big the bike is on the screen is its DEPTH along the view, not its distance (a bike off to the side of a wide lens is up to twice as big as its distance says: it was the far model at 110 px and more); the distance stays for a bike beside or behind the lens */
      st.lodD=(dz2>0.5?Math.min(dd,dz2*1.02):dd)*(th2/0.577)*(off?2.6:1);
      st.mud=Math.min(1,(st.mud||0)+dt*r.v*0.00058*(1+2.5*(fr.sand||0))+(landed?0.03*Math.min(impact,8)/8:0)); }
    // [/hook:bike]
    // [hook:rider]
    /* extra pose inputs for the rider (read by r3d-riders.js poseRider): st.stand 0..1, st.dab -1..1, st.crouch, st.lean; the bike's own acceleration is measured from the matrix there */
    /* (the rider branch raised st.mud toward 1 with a 50 s time constant here: in the merged build st.mud has ONE physical source, the bike zone above (distance ridden, sand, landings: the bike specialist's request) plus the roost of other riders (r3d-fx.js FX.inputs); a second, time-based writer would have every bike and rider fully caked after two laps). The skinned riders' shader browns the boots, legs, gloves and chest with st.mud. */
    // [/hook:rider]
    if(FIN) FIN.state(i,r,st); if(EXIT) EXIT.state(i,r,st); LN.state(r,st,dt); if(FIN&&FIN.joy) FIN.joy.state(i,r,st);
    if(st.ges===r.pg&&r.pg) st.ges=null; if(r.pm||r.pg) PIL.state(r,st,dt);   /* (at a fall: he sits up, looks, a foot out) */
    if(st.rg&&st.rg.on&&st.rg.e>0.001&&!st.ges&&!st.trk&&!st.home){ st.ges=st.rg; st.toOK=false; }   /* (number 10: the exit's and the joy's own state() reset st.ges after the block above: the gesture is put back just before the pose) */
    poseRider(R,i,BW,st); { const k=i*16, px=R.lb[k+12], pz=R.lb[k+14], h=r.tPic!=null?T-r.tPic:1; if(h>0.004&&h<0.3){ r.pvx=(px-r.ppx)/h; r.pvz=(pz-r.ppz)/h; } else if(h>=0.3) r.pvx=r.pvz=0; r.ppx=px; r.ppz=pz; r.tPic=T; }   /* the bike, then the rider on it (r3d-riders.js, r3d-bike.js); tPic: when this riding picture was made, pv: how fast it carried the bike in the world (a fall starts from it, fallIn) */
    if(r.smk){ if(T>r.smk.t) r.smk=null; else smokeStep(r,dt,r.smk.rate,BW.elements,cth*r.v*0.35,sth*r.v*0.35); }   /* (number 8: he rides on with a smoking engine for a while) */
    const gl=gl0;
    let shx=x, shz=z, shy=(tF+tR)/2;
    if(hAir>0.25&&!onStart){ const k=Math.min(6,hAir)/Math.max(0.35,SUN.y), ox=-SUN.x*k, oz=-SUN.z*k, al=ox*cth+oz*sth, lt=ox*nx+oz*nz; shx=x+ox; shz=z+oz; shy=MX.Course.ground(C,s+al,lat+lt); }
    // [hook:motion]
    shadowAt(R,i*2,shx,shy,shz,hd,2.1,0.9,clamp(1-hAir/6,0.3,1),clamp((tF-tR)/BIKE.WB,-1.2,1.2),clamp(gl,-1.2,1.2),LOOK.blobOp(shx,shy,shz));   /* (the blob turns with the bike) */
    // [/hook:motion]
    shadowAt(R,i*2+1,0,-999,0,0,0,0,0);
    // [hook:motion]
    r.pos=r.pos||new THREE.Vector3(); r.pos.set(x,oy+1.0,z); r.th=hd-(r.slp||0)-yM; r.oy=oy; r.gy=gy;   /* r.th = the way he rides (brief 115: without the back end's slide: the cameras follow the rider, not the tail) */
    // [/hook:motion]
    // [hook:fx]
    if(isGate&&FX.revPuff&&dt>0){ const e=BW.elements, lx=-0.66, ly=0.80, lz=0.15; FX.revPuff(e[0]*lx+e[4]*ly+e[8]*lz+e[12],e[1]*lx+e[5]*ly+e[9]*lz+e[13],e[2]*lx+e[6]*ly+e[10]*lz+e[14],e[0],e[2],rv>0.12?rv:0,rv>0.12?dt:dt*PUFFK*0.45,i,rv>0.12?0.8:0.42*PUFFK); }   /* brief 91: the exhaust at the rev; and a thin haze over the line while the engines run (PUFFK: two-strokes smoke) */
    FX.rider(st,dt);   /* landing dust, the roost off the rear wheel (r3d-fx.js) */
    // [/hook:fx]
  }
  /* brief 115: how hard the model's own schedule speeds up or slows down at race distance D (m/s2: v dv/ds over 2 e metres) */
  function schedA(D,e){ const p=MX.Course.vOfD(C,Math.max(0,D-e)), q=MX.Course.vOfD(C,D+e); return (q*q-p*p)/(4*e); }
  function gnd(r,s,onStart,off,W){ if(onStart) return startG(r,off); return W.g; }
  /* fix11 (the CEO, 2026-12-20: "the riders are riding through the dirt, through the jumps"; measured: a wheel was more than 3 cm under the drawn dirt in 44-49% of the corner samples, 5-26% of the
     jump faces and whoops, up to 0.42 m deep) THE TYRE ON THE DIRT. A wheel used to be ONE POINT on the lane line at s +- WB/2. But the bike is not always parallel to its lane (its heading is the
     lane's plus the path angle psi, up to 20 deg in a lane change or a hairpin) and a lane is shorter on the inside of a turn (the lane's metre is 1/(1-k lat) of s): the real tyre stood up to
     0.4 m off that point, on the wall of a rut or the lip of a berm, and a round tyre on a slope touches the dirt ahead of the point under its centre (R x (1/cos - 1): 5-10 cm on a jump face).
     Now (1) the wheel's contact is found where it really is: the bike's origin plus WB/2 along its own heading, put back into the track's (s, lat) by two steps of projection; (2) the dirt under
     the tyre is the HIGHEST of five points along the tyre's circle (+-0.24 m) each lowered by the circle's drop there (R - sqrt(R^2-d^2)): the height at which a wheel of radius R rests on that
     profile. Cheap (the ground is a table lookup) and the same numbers for the solo page and the Party TV. */
  const BELLY=0.225, BELLYT=[0.3,0.5,0.7];   /* the chassis' lowest line above the bike's origin (the model's lowest frame point is 0.242), and where along the wheelbase it is checked */
  const WRING=[-0.24,-0.12,0,0.12,0.24], WRDROP=WRING.map(d=>BIKE.WR-Math.sqrt(BIKE.WR*BIKE.WR-d*d)), WF1={}, WPF={s:0,lat:0,g:0}, WPR={s:0,lat:0,g:0};
  function wheelGround(r,s,off,out,mx,mz,hw){
    const fr=r.fr, th=fr.th, hd=hw!=null?hw:th+(r.psi||0)+(r.slp||0), psi=hd-th, lat=r.lat, Co=MX.Course;   /* (mx, mz, hw: the bike's middle and heading as drawn) */
    out.sh=false; const px=(mx!=null?mx:fr.x-Math.sin(th)*lat)+Math.cos(hd)*off, pz=(mz!=null?mz:fr.z+Math.cos(th)*lat)+Math.sin(hd)*off;
    let sw=s+off*Math.cos(psi)/Math.max(0.35,1-fr.k*lat), f=Co.frame(C,sw,WF1), la=lat;
    for(let it=0;it<2;it++){ const dx=px-f.x, dz=pz-f.z, ct=Math.cos(f.th), sn=Math.sin(f.th); la=-dx*sn+dz*ct; if(it===1) break; sw+=(dx*ct+dz*sn)/Math.max(0.35,1-f.k*la); f=Co.frame(C,sw,WF1); }
    if(r.pm&&Math.abs(la)>f.hw){ out.s=sw; out.lat=la; out.g=surfY(sw,la,f,px,pz); out.th=f.th; out.k=f.k; out.flat=true; out.sh=true; return out; }   /* (round a fall over the edge: the dirt beside the road as it is drawn) */
    const cp=Math.cos(psi)/Math.max(0.35,1-f.k*la), sp=Math.sin(psi); let g=-1e9, lo=1e9, hi=-1e9;
    for(let i=0;i<5;i++){ const d=WRING[i], y0=Co.ground(C,sw+d*cp,la+d*sp), y=y0-WRDROP[i]; if(y>g) g=y; if(y0<lo) lo=y0; if(y0>hi) hi=y0; }
    out.s=sw; out.lat=la; out.g=g; out.th=f.th; out.k=f.k; out.flat=hi-lo<0.03; return out;   /* (flat: the dirt under the tyre is level to 3 cm over its contact length: an upright tyre needs no ring test) */
  }
  /* fix11 how far the ring of a DRAWN tyre dips under the dirt (m; 0 = clear): nine points of the tyre's circle (+-60 deg round its bottom) taken through the real pose (pitch, roll, the fork's
     slide, the swingarm's arc: the same geometry r3d-bike.js draws), each put back into the track's (s, lat) from the wheel's contact (W, found by wheelGround) and set against the dirt there.
     A bike leaned 40 deg puts its tyre's lowest points up to 0.25 m off the lane line, on a rut's wall or a berm's lip, which no point under the lane line can see. */
  const RGA=[-1.05,-0.79,-0.52,-0.26,0,0.26,0.52,0.79,1.05], RGS=RGA.map(Math.sin), RGC=RGA.map(Math.cos);
  function ringDip(W,xc,yc,off,oy,roll,pz,hd){
    const Co=MX.Course, cr=Math.cos(roll), sr=Math.sin(roll), cp=Math.cos(pz), sp=Math.sin(pz), chd=Math.cos(hd), shd=Math.sin(hd), ctw=Math.cos(W.th), stw=Math.sin(W.th), ik=1/Math.max(0.35,1-W.k*W.lat), sh=Math.abs(roll)>0.15?(roll>0?1:-1):0;   /* (sh: which shoulder is the low one) */
    let dip=0;
    for(let j=0;j<9;j++){
      const xl=xc+BIKE.WR*RGS[j], yl=yc-BIKE.WR*RGC[j], f=xl*cp-yl*cr*sp-off, lo=yl*sr, dx=f*chd-lo*shd, dz=f*shd+lo*chd, y=oy+xl*sp+yl*cr*cp;
      const d=Co.ground(C,W.s+(dx*ctw+dz*stw)*ik,W.lat+(dz*ctw-dx*stw))-y; if(d>dip) dip=d;
      /* a leaned tyre stands on its shoulder (0.035 m off the crown, 0.0075 m less radius): on the low side that is up to 2 cm under the crown's ring */
      if(sh!==0&&j>=2&&j<=6){ const zl=sh*0.035, r2=(BIKE.WR-0.0075)/BIKE.WR, xs=xc+(xl-xc)*r2, ys=yc+(yl-yc)*r2, fs=xs*cp-(ys*cr-zl*sr)*sp-off, ls=ys*sr+zl*cr, dxs=fs*chd-ls*shd, dzs=fs*shd+ls*chd, yw=oy+xs*sp+(ys*cr-zl*sr)*cp;
        const d2=Co.ground(C,W.s+(dxs*ctw+dzs*stw)*ik,W.lat+(dzs*ctw-dxs*stw))-yw; if(d2>dip) dip=d2; } }
    return dip;
  }
  /* (scale) a wheel's spring length this frame (its axle point yA over the wheel's centre): it extends at most REB m/s (rebound) up to full extension, the dirt t stops it at once;
     a placement frame puts it on the dirt or hanging out. 2.2 m/s: over a whoop's back (the dirt falls 5-6 m/s under a wheel at 14 m/s) the tyre leaves the dirt and the next face
     catches it, the fork about full out (a real fork set up for whoops rebounds about that fast) */
  const REB=2.2;
  function wheelExt(r,key,yA,t,dt){
    const eG=yA-(t+BIKE.WR); let e=r[key];
    if(e==null||!(dt>0)) e=Math.min(BIKE.TRAVEL,eG); else { e=Math.min(BIKE.TRAVEL,e+REB*dt); if(e>eG) e=eG; }
    e=Math.max(0.01,e); r[key]=e; return e;
  }
  // [hook:motion]
  /* (hotfix, QD milestone 2 defect 1: the lap-1 rocket bikes) THE START PATH BLENDS INTO THE LOOP: the start path is flat, the loop where it joins is not (the berm on the outside of the
     turn it joins, the relief), so a wheel crossing from one to the other met a step of up to 0.65 m in one frame (the outer lanes), and the shock fired the bike 4-12 m into the air.
     Over the start path's last 8 m each wheel's ground eases from the flat start into the loop's ground under its own lane (what that wheel will meet a moment later): no step. */
  function startG(r,off){
    if(r.ex===2) return EXIT.ground(r,off);   /* (number 13: the dirt of the way out) */
    const y0=(r.fr.y||0)+0.02, d=Math.max(0,r.P||0)+off, u=C.S&&C.S.n?sstep(C.Ls-8,C.Ls,d):0;
    let g=y0; if(LG&&LG.C===C){ const th=r.fr.th, hd=th+(r.psi||0); g=lgAt(r.fr.x-Math.sin(th)*r.lat+Math.cos(hd)*off,r.fr.z+Math.cos(th)*r.lat+Math.sin(hd)*off,y0); }   /* (brief 91: the dirt one sees under this wheel) */
    return u>0?g+(MX.Course.ground(C,C.join+(d-C.Ls),r.lat)-g)*u:g;
  }
  const WK_SAG=0.05, WK_SAGS=0.30, WK_PUSH=0.40, WK_PUSHS=0.45;   /* (fix5) the whoops' sag and push at speed, and the extra for a slower rider */
  const SKD=0.17, SKF=0.3;   /* (scale) the skim line SKD under the crests; a crest through it pushes the chassis SKF of its height (skim(), ride()) */
  function ride(r,s,onStart,off,W){
    if(onStart) return startG(r,off);
    const g=W.g, v=r.v||0, w=r.roll?0:sstep(5,9,v), sk=w>0?skim(W.s):0;   /* (fix11: the wheel's own s and the dirt under its tyre) the skim line over the whoops' tops is a thing of speed: a rider at walking pace (a remount) rolls through the troughs */
    if(sk<=0) return w>0?g+(whoopIn(C,MX.Course,W.s,off,v,W.lat,g,g,SKD)-g)*w:g;
    /* (scale, 2026-10-19: the CEO, "the suspension needs to be better") the chassis rides the skim line; a crest poking through it pushes the CHASSIS only SKF of its height (a
       real shock's high-speed compression blows off): the wheel takes the rest (wheelExt: the fork and shock work, the chassis stays calm, no pogo off every top). Below skimming
       speed the whole of it fades to the dirt itself (w: one blend, so a rider slowing through the whoops is never handed a crest's full height in one frame) */
    /* fix5 THE WHOOPS' LOOK (the CEO: "the whoop section needs to look a little bit more realistic"): the old line was dead flat at the crests' height (the chassis moved 0.11 m over a 0.6 m
       whoop, the pitch +-1 deg: a bike on rails, the tyres hanging 0.38 m over the troughs). Now the line SAGS between the crests (WK_SAG of the whoop's depth at speed: the bike settles a little into
       each trough on its suspension and is lifted again by the next top) and a crest pushes the chassis a good part of its height (WK_PUSH): the bike works the tops, rocks a few degrees, the tyres
       are never far from the dirt. A SLOWER rider (below about 13 m/s, a lap-1 pack, one coming out of a turn, one after a fall) is given more of each whoop: the line sags deeper and the tops push
       harder, until at the pace the skim stops (5-9 m/s) he rides the dirt itself. */
    const base=MX.Course.frame(C,W.s,tmpO).y, fast=sstep(9,14,v), u=Math.min(1,sk/Math.max(0.05,skimH-SKD)),
      sag=(WK_SAG+(1-fast)*WK_SAGS)*Math.max(0,skimH-clamp(g-base,0,skimH))*u, line=sk+base-sag, push=WK_PUSH+(1-fast)*WK_PUSHS, rs=whoopIn(C,MX.Course,W.s,off,v,W.lat,g,g>line?line+(g-line)*push:line,SKD);   /* (the way in and out: r3d-leap.js) */
    return g+(rs-g)*w;
  }
  /* JUMP ARCS THAT FOLLOW THE SPEED (view side). course.js gives every jump ONE spatial arc, flown at its design speed (A.vx); the riders reach the
     lip at their own speed (the cards' gaps move them up to 16% either side of the schedule), so a fixed arc made slow riders hang (an implied
     gravity of 7 m/s^2) and slammed fast ones (11.7). Each rider now flies his OWN ballistic arc from the lip at his own speed with real gravity:
     the distance grows with the speed (d x (v / vx)^1.4: a faster rider flies higher, further and longer, lands further down the landing), kept
     on the landing (never short onto its face, never off its far end: per kind of jump), never through the dirt on the way. The arc is chosen
     when the front wheel leaves the lip and both wheels fly it. */
  const JLIM={rhythm:[-0.6,0.6],double:[-1.4,2.6],triple:[-1.4,2.6],table:[-3.5,3.0],stepup:[-0.8,1.2],drop:[-1.0,2.0]};   /* how much shorter / longer than the design each landing takes (m): onto the peak's top at the shortest, never its face */
  function arcY(J,x){ return {y:J.ya+x*J.tan-G*x*x/(2*J.v*J.v),dy:J.tan-G*x/(J.v*J.v),A:J.A,u:x/J.d}; }
  /* ---------------- HOW HE JUMPS IT (number 17; the CEO, 2026-12-25: "not every rider who hits a jump has to land it perfectly. If they happen to obviously they will gain momentum", and an hour later: "looks ridiculous ... it should follow
     physics... should look natural like in real life") ----------------
     The dirt and the speed are made for each other when the course is built (r3d-jumps.js): the ramp ends in the angle the flight needs. What is left is the rider's, and it is little, as in life: he picks his speed on the way to the ramp
     (within a tenth), works the lip with his legs (within five degrees), and gravity does the rest: he comes down WHERE THAT TAKES HIM. So:
       perfect  on the slope, along it (about 30 of 100)     good  a step before or after it (about 40)     short  a little slow: he touches on the top of the landing, the back wheel knocks      long  a little fast: past the slope, on the flat
       nose / tail  one wheel a moment before the other      crook  a little sideways
     WHO lands it is no dice: it is the race. The model's own pace of this rider in the 2.6 s after the touch against the 2.6 s before the lip is most of it, then his day (a seeded share: race, seat, jump, lap) and a little for the men in
     front. Out of a perfect landing he carries his speed and gains, out of a bad one he loses some and builds it again. View only: places, times and results are the model's. */
  function landOf(A){ if(A.jl) return A.jl; const g=u=>MX.Course.ground(C,A.a+u,0), d=A.b-A.a; let e=d, f=d, o, n;   /* the landing, metres from the lip: edge = where it starts to fall, foot = where the slope has run out, room = the next rising face or lip */
    n=0; while(e>Math.max(2,d-9)&&(g(e)-g(e-0.5))/0.5<-0.06&&n++<60) e-=0.25; n=0; while((g(f+0.5)-g(f))/0.5<-0.07&&n++<64) f+=0.25; o=f; n=0; while((g(o+0.5)-g(o))/0.5<0.12&&n++<56) o+=0.25;
    for(let k=0;k<C.arcs.length;k++){ const q=C.arcs[k]; if(q===A) continue; const u=MX.Course.wrap(C,q.a-A.a); if(u>d-1&&u-1.4<o) o=u-1.4; } A.edge=e; return A.jl={edge:e,foot:f,room:o}; }
  /* what a rider knows when his wheels leave the lip (r3d-air.js airPick reads it once a flight): his own seed for this jump on this lap, who he is, how far up he runs, whether a man is close beside him */
  const AIRW={i:0,J:null,o:{seed:0,man:0,name:"",year:0,rank:0,lap1:false,near:0,big:true}};
  function airCtx(){ const i=AIRW.i, r=rs[i], J=AIRW.J, o=AIRW.o, w=list[i]||{}; o.seed=MX.Course.hash(raceKey()+"|air|"+(r.seat!=null?r.seat:i)+"|"+(J.A?J.A.a:0)+"|"+(r.lapN||0)); o.name=w.name||""; o.dev=w.dev||null; o.year=lastRace&&lastRace.year||0; o.man=MX.Course.hash("man|"+(w.name||w.num||r.seat||i)); o.rank=r.cr<900&&N>1?r.cr/(N-1):0.5; o.lap1=mode==="race"&&(r.lapN||1)<=1; o.near=0;
    for(let k=0;k<N;k++){ const q=rs[k]; if(k===i||q.gone||q.crash) continue; const dl=(q.lat||0)-(r.lat||0); if(Math.abs((q.D||0)-(r.D||0))<3.2&&Math.abs(dl)<1.7){ o.near=dl<0?-1:1; break; } } return o; }
  function jumpHow(r,A,v,tf){
    let z=MX.Course.hash(raceKey()+"|jump|"+(r.seat!=null?r.seat:r.k)+"|"+A.a+"|"+(r.lapN||0))>>>0; const rn=()=>{ z=(Math.imul(z,1664525)+1013904223)>>>0; return ((z>>>8)&0xffff)/65536; }; rn();
    const tm=LIVE&&LIVE.G&&LIVE.G.tm, Rm=tm&&tm.r[r.seat]; let g=0;
    if(Rm&&tm.v===4&&MX.Beat.knotsOf&&MX.Beat.xAt) try{ const kt=MX.Beat.knotsOf(Rm,tm).t, ct=LIVE.ct, a=ct+tf*1000, b=Math.min(a+2600,kt[kt.length-1]), x=t=>MX.Beat.xAt(LIVE.G,r.seat,t); if(b-a>700&&ct-2600>kt[0]){ const p0=(x(ct)-x(ct-2600))/2600; if(p0>0) g=clamp((x(b)-x(a))/(b-a)/p0-1,-0.055,0.055); } }catch(e){}
    const sc=0.75*g/0.022+0.65*2*(rn()+rn()+rn()-1.5)+(r.cr<900&&N>1?0.25-0.5*r.cr/(N-1):0), w=rn(), sd=rn()<0.5?-1:1, d=A.b-A.a, H={A:A,k:"good",sd:sd,e:0,h:0,y:0,pop:(rn()-0.5)*0.11,q:clamp((d-7)/12,0.15,1),sev:0,mv:0,hit:0,T1:null,u:rn(),g:g}, L=landOf(A);
    if(sc>0.55){ H.k="perfect"; H.h=0.03*rn(); H.mv=1.5+1.3*H.q; }
    else if(sc>-0.45||d<7.5){ H.e=sd*0.05*rn(); H.h=-0.02+0.07*rn(); }
    else { const c=H.sev=clamp((-0.45-sc)/1.2,0.15,1); H.k=w<0.32?"short":w<0.62?(L.room>L.foot+1.3&&L.room>d+2?"long":"tail"):w<0.76?"nose":w<0.90?"tail":"crook";
      if(H.k==="short"){ H.e=0.05+0.04*c; H.mv=-1.1; } else if(H.k==="long"){ H.e=0.03; H.h=0.04; H.mv=-1; } else if(H.k==="nose"){ H.e=-(0.08+0.09*c); H.mv=-0.7; }
      else if(H.k==="tail"){ H.e=0.10+0.10*c; H.h=0.05; H.mv=-0.4; } else { H.y=(0.10+0.14*c)*(0.6+0.4*H.q); H.mv=-0.7; }
      H.mv*=(1.1+1.6*c)*(0.6+0.4*H.q); }
    return H; }
  /* the place on the landing he goes for (m from the lip) */
  function jumpTo(H,A,v){ const L=landOf(A), d=A.b-A.a, sl=L.foot-L.edge, g=u=>MX.Course.ground(C,A.a+u,0); let so=d, m=1e9;
    if(sl>0.8) for(let u=Math.max(L.edge+0.5,d-1);u<=Math.min(L.foot-0.3,d+1);u+=0.25){ const h=Math.abs((g(u+0.4)-g(u-0.4))/0.8-(g(u)-A.ya)/u+G*u/(2*v*v))+0.06*Math.abs(u-d); if(h<m-0.002){ m=h; so=u; } }
    if(H.k==="short") return sl>0.6?(A.kind==="table"&&d>9?L.edge-(0.3+1.6*H.sev):L.edge+0.1):d-0.8;
    if(H.k==="long") return Math.min(L.room-1.2,Math.max(L.foot,so+0.8)+0.3+1.8*H.sev);
    if(H.k==="perfect") return so; return clamp(so+(-0.9+1.7*H.u),sl>0.6?L.edge+0.35:d-0.6,Math.max(so,L.foot)); }
  /* (17b: too slow for this one, in the pack of the first lap or after a fall: he does not try it: he comes down on the back of a mound on the way that he can reach, and rides on from there) */
  function jumpNear(A,v,to,lat,fl){ return leapNear(A,v,to,u=>MX.Course.ground(C,A.a+u,lat),fl); }   /* (the place is tried with the flight he would really fly: r3d-leap.js leapNear) */
  /* his flight, planned (on the way to the ramp: the speed he needs; at the lip: the flight itself) */
  function jumpPlan(r,A,H,v,lo,hi){ const fl=u=>flightOf(C,A,r.lat,v,u,H.pop,lo,hi); return softly(C,A,r.lat,fl(jumpNear(A,v,leapAim(A,H,v,jumpTo(H,A,v),u=>MX.Course.ground(C,A.a+u,0)),r.lat,fl))); }   /* (leapAim: a good landing's tyres on the slope, not its top: r3d-leap.js) */
  /* what his body does with it: hips up / back (U / B), chest (P, + = down over the bars), the bars (st): through mistake()'s own channel, eased over a tenth of a second */
  function jumpBody(r,dt){ const m=MK, H=r.jH, b=r.jb||(r.jb={U:0,B:0,P:0,st:0}); m.p=m.r=m.y=m.l=m.st=m.U=m.B=m.P=m.h=0; m.gas=0; m.on=false; let U=0,B=0,P=0,st=0;
    if(H){ const z=0.35+0.45*H.q, c=0.5+0.5*H.sev;
      if(H.T1==null){ const J=r.jF||r.jR; if(r.air&&J&&J.H===H){ let x=MX.Course.wrap(C,r.s+BIKE.WB/2-J.a); if(x>J.d+BIKE.WB+2) x=0; x=clamp(x/J.d,0,1); const w=sstep(0.4,0.95,x);
          if(H.k==="perfect") P=0.05*w*z; else if(H.k==="long"){ U=0.08*w*z*c; P=-0.16*w*z*c; } else if(H.k==="short"){ B=0.09*w*z*c; P=-0.12*w*z*c; } else if(H.k==="nose"){ B=0.13*w*z*c; P=-0.18*w*z*c; } else if(H.k==="tail") P=0.12*w*z*c; else if(H.k==="crook"){ U=0.04*w*z; st=-H.sd*H.y*1.2*w; } } }
      else { const t=T-H.T1; if(!(t>=0&&t<1.1)) r.jH=null; else { const a=(1-sstep(0.12,0.9,t))*z; if(H.k==="perfect") P=0.12*a; else if(H.k==="long"){ U=-0.08*a*c; P=0.22*a*c; } else if(H.k==="short"){ U=-0.05*a*c; P=0.18*a*c; } else if(H.k==="nose") B=0.08*a*c; else if(H.k==="tail") P=0.12*a*c; } } }
    const f=dt>0?Math.min(1,dt/0.10):0; b.U+=(U-b.U)*f; b.B+=(B-b.B)*f; b.P+=(P-b.P)*f; b.st+=(st-b.st)*f; if(!r.jH&&Math.abs(b.U)+Math.abs(b.B)+Math.abs(b.P)+Math.abs(b.st)<0.004){ r.jb=null; return m; }
    m.on=true; m.U=b.U; m.B=b.B; m.P=b.P; m.st=b.st; return m; }
  /* (N1, step 6) A FREE HOP IS A FLIGHT TOO: a man thrown up by a mound no jump planned (he came down short and rides over the landing's own hump) followed the bend of the road in the air: up to 28 degrees in 0.9 s. Now he flies straight, like off every lip (r3d-flow.js), and comes down where that takes him */
  function hopWay(r){ const P=r.jLP; if(!P||!P.J||!r.fr||r.onStart||r.rem||r.roll) return; const sl=MX.Course.wrap(C,P.J.a+P.xt+0.3), d=MX.Course.wrap(C,sl-r.s), v=Math.max(3,P.vx); if(!(d>2&&d<40)) return; const hw1=MX.Course.frame(C,sl,tmpO).hw-0.7, l0=r.lat||0;
    lipLean(r,C,MX.Course,sl,Math.max(0.15,d/v),LEANGAIN); flyPath(r,C,MX.Course,r.s,l0,sl,PIL.land(sl,LN.land(C,sl,d,r,clamp(l0+clamp((r.vl||0)*d/v*0.5,-0.8,0.8),-hw1,hw1)),hw1)); }
  function jumpArc(r,s,front){
    const key=front?"jF":"jR"; let J=r[key];
    if(J){ const x=MX.Course.wrap(C,s-J.a); if(x<=J.d) return arcY(J,x); if(x>C.L*0.5&&J===r.jF){ if(r.jLP&&r.jLP.on===2){ r.jF=null; if(r.jH===J.H) r.jH=null; } return null; } r[key]=null; }   /* this wheel is down again (N1: or not yet at the place where he leaves the ground: r3d-short.js softly) */
    const a=MX.Course.airAt(C,s); if(!a){ if(front){ if(r.jDone) r.jDz=r.jDone; r.jDone=null; } else r.jDz=null; return null; }   /* (past the jump: the next lap flies it again; jDz, 17b: the back wheel is still on that jump: after a short landing it took off once more by itself for the last metre and a half) */
    if(!front){ const F=r.jF; if(F&&F.A===a.A){ r.jR=F; const x=MX.Course.wrap(C,s-F.a); return x<=F.d?arcY(F,x):null; } return r.jDone===a.A||r.jDz===a.A||r.roll?null:a; }   /* the rear wheel flies the front's arc */
    if(r.jLP&&r.jLP.on===2&&r.jLP.J&&r.jLP.J.A!==a.A&&r.F&&r.F.y-MX.Course.ground(C,s,r.lat)>BIKE.WR+BIKE.TRAVEL+0.12&&!(r.crashPlan&&r.crashPlan.A===a.A)){ if(r.jDone&&r.jDone!==a.A) r.jDz=r.jDone; r.jDone=a.A; }   /* (N1: he comes over this lip in the air, from the jump before it: he flies on over it. The new flight took him 40 cm down to its lip in one picture) */
    if(r.jDone===a.A||r.roll) return null;   /* already flown (he landed short of the design's touch point; number 13: a man who rolls home does not fly) */
    if(r.jDone) r.jDz=r.jDone;   /* (N1: the jump before this one reaches past this lip (he came down short of its touch point): the back wheel, still behind, must not take off on it again: at Fox's line it went up 70 cm by itself and was dropped in one picture) */
    /* his speed IN THE AIR: the schedule flies every arc at its design speed A.vx and the cards' gap rate scales it (the rider's own speed over the
       schedule's at this point); planning with the speed on the face (braking to the lip) made the flight floaty (implied gravity 7.9) */
    const vs=MX.Course.vOfD(C,Math.max(0,r.D)), q=clamp((r.vi!=null?r.vi:r.v)/Math.max(1,vs),0.55,1.35), rt=C.rate||1;
    const A=a.A, d=A.b-A.a, v0=clamp(MX.Course.vOfD(C,Math.max(0,r.D+2.5))/Math.max(1,vs),0.85,1.18)*vs*q, v=LIVE&&mode==="race"&&r.sb!=null?lipV(r,v0):v0, lat=r.lat,   /* (the speed he comes with, r3d-flow.js: a flight that brings him ahead of his schedule hands it back on the dirt) */ gAt=u=>MX.Course.ground(C,A.a+u,lat);
    r.jH=null;
    { const P=r.crashPlan; if(P&&P.A===A&&P.cz&&!P.cz.late&&P.D-r.D<90){   /* brief 98: THE JUMP GONE WRONG: too much gas = he flies past the landing slope (as much higher as that takes), short = down on its edge; the same speed over the ground, true gravity */
        const df=MX.Course.wrap(C,P.s-(JCZ[P.cz.k]||0)-A.a), dx=P.cz.k==="over"?df-0.35:P.cz.k==="short"?df-0.35:df; if(dx>3&&dx<Math.max(d,(A.b0||0)-A.a)+17){ const t2=(gAt(dx)-A.ya)/dx+G*dx/(2*v*v); J=r.jF={A:A,a:A.a,d:dx,ya:A.ya,tan:t2,v:v,bad:P.cz.k}; r.jDone=A; const x=MX.Course.wrap(C,s-J.a); return x<=J.d?arcY(J,x):null; } } }
    /* (number 17) his flight: along the ramp, at the speed he came with (a little of it is the bike's pop off the lip), down where gravity takes him */
    { const H=(r.jN&&r.jN.A===A&&r.jN.lap===r.lapN?r.jN:null)||(mode==="race"&&r.mst!=="fin"&&!r.rem?jumpHow(r,A,v,d/v):{A:A,k:"good",sd:1,e:0,h:0,y:0,pop:0,q:0.5,sev:0,mv:0,hit:0,T1:null,u:0.45,g:0}), vn=clamp(v,0.55*A.vx*rt,1.3*A.vx*rt), p=jumpPlan(r,A,H,vn,0.99,1.01); r.jN=null;   /* (17b: the speed he HAS, not the one the jump was built for: he was shot forward at the lip (40 to 59 km/h in a tenth of a second on lap 1) and braked in the air) */
      const dx=p.dx||0; J=r.jF={A:A,a:A.a+dx,d:p.d,ya:p.ya,tan:p.tan,v:p.v,H:H}; r.jDone=A; H.hit=Math.max(0,p.v*((gAt(dx+p.d+0.4)-gAt(dx+p.d-0.4))/0.8-(p.tan-G*p.d/(p.v*p.v)))); H.d=p.d; H.dd=d; if(mode==="race"&&r.mst!=="fin") r.jH=H;
      if(!r.onStart&&!r.rem&&r.fr){ const sl=MX.Course.wrap(C,A.a+dx+p.d+lineTail(A)), hw1=MX.Course.frame(C,sl,tmpO).hw-0.7, l0=r.lat||0; lipLean(r,C,MX.Course,sl,Math.max(0.15,(p.d+BIKE.WB/2-0.5)/Math.max(3,p.v)),LEANGAIN); flyPath(r,C,MX.Course,r.s,l0,sl,PIL.land(sl,LN.land(C,sl,p.d,r,clamp(l0+clamp((r.vl||0)*p.d/p.v*0.5,-0.8,0.8),-hw1,hw1)),hw1)); } }   /* (hit: how fast the wheels meet the dirt, across it, m/s) */
    const x=MX.Course.wrap(C,s-J.a); return x<=J.d?arcY(J,x):null;
  }
  // [/hook:motion]
  /* the skim line through the whoops / rollers: the tops' height, ramped in over the first whoop and a half; out AFTER the last top (hotfix: it used to come down between
     the last two tops, so the last whoop's face rose under the wheels at full speed like a kicker: 14 of the race's 16 near-vertical wheelies were there) down to the dirt
     1.25 whoops later */
  /* (scale, 2026-10-19) the skim line is SKD under the whoops' own crests (course.js gives every whoop its crest and height: the line follows them from crest to crest), so every
     top pokes about SKD through it: the wheel is pushed up that much (the fork and the shock compress about 0.12 m at each crest and hang out over the troughs), never the whole
     whoop (the 0.9 x the height line of before left the tyres floating 0.85 m over 1.05 m whoops). Rollers (outdoors, 15-25 m apart) are ridden, not skimmed. */
  let skimH=0;   /* (fix5) the whoop's crest height at the last skim() */
  function whoopW(r,s){ const v=r.v||0; if(v<5) return 0; const k=skim(s); if(k<=0) return 0; return Math.min(1,k/Math.max(0.05,skimH-SKD))*sstep(5,9,v); }
  function skim(s){
    s=MX.Course.wrap(C,s);
    for(let k=0;k<C.feats.length;k++){ const f=C.feats[k]; if(f.k!=="whoops") continue; const sp=f.sp||((f.to-f.from)/(f.n||5)); if(s<f.from-1||s>f.to+sp) continue;
      let h=(f.h||0.75); const cr=f.crests;
      if(cr&&cr.length){ let j=0; while(j<cr.length-1&&cr[j+1][0]<s) j++; const a=cr[j], b=cr[Math.min(cr.length-1,j+1)]; h=b[0]>a[0]?a[1]+(b[1]-a[1])*clamp((s-a[0])/(b[0]-a[0]),0,1):a[1]; }
      skimH=h; return Math.max(0,h-SKD)*sstep(f.from+sp*0.25,f.from+sp*1.6,s)*(1-sstep(f.to-sp*0.5,f.to+sp*0.75,s)); }
    return 0;
  }
  function initAxle(A,g,air,v){ const LsEq=BIKE.TRAVEL-BIKE.SAG; if(air){ A.y=air.y+BIKE.WR+BIKE.TRAVEL*0.85; A.v=air.dy*v; } else { A.y=g+BIKE.WR+LsEq; A.v=0; } }
  /* one axle: the chassis point above a wheel. On the ground a spring (about 1.6 Hz, sag 10 cm, 30 cm travel) and a damper; off the ground
     it falls (g); in a jump's arc it rides the arc (the wheels follow the flight path, the suspension hangs out); bottoming never launches */
  const K=100, Z=0.45, ZR=0.9, LREST=BIKE.TRAVEL-BIKE.SAG+G/K;   /* (scale: ZR = the rebound's damping ratio; it was Z both ways) */
  const BUMP=230;      /* m/s2 (N1): a hard landing takes the whole stroke evenly, as a fork with a hydraulic stop does: whoever comes down at 8 m/s is stopped over 27 cm with 12 g; the spring let the first half go by nearly free and the damper's last third and the stop took the rest in one picture (36 g) */
  let AXT=0, AXV=0;   /* (this picture's time and his speed along the arc: for axle's first moment in the air) */
  function axle(A,air,g,vg,h,v,kg){
    if(air){ const u=air.dy*AXV; if(A.lo==null||!A.fly){ A.fly=1; A.lo=clamp(A.y-air.y+u*AXT,BIKE.WR+0.03,BIKE.WR+BIKE.TRAVEL+0.4); A.lv=clamp(A.v-u,-4.5,4.5); } { const q=Math.min(Math.abs(A.lv),Math.min(Math.abs(A.lv)/0.08,40)*h); A.lv-=A.lv>0?q:-q; } A.lo+=A.lv*h+(BIKE.WR+BIKE.TRAVEL*0.80-A.lo)*Math.min(1,h/0.35); A.v=u+A.lv; A.y=air.y+A.lo; return; } A.fly=0;   /* (N1: his height is the last picture's, so is its place on the arc: each wheel lost a whole picture of climb at the lip, every bike stood still in the air twice, 8 cm, at every jump; and the climb the face gave him goes over into the arc's within a tenth of a second, a big difference slower, 4 g on that wheel at the most. A ramp's top is round: the wheel is off it up to a metre before the arc begins, so he stands higher over the arc than his fork is long: he comes down to it in a third of a second, he was put there at once, 15 cm in one picture) */   /* (number 17: gravity has the bike, not the arc's paint line: it leaves the lip at the height it is at, pressed down from the ramp, and only then the forks hang out) */
    const gw=g+BIKE.WR, Ls=A.y-gw;
    let a=Ls>BIKE.TRAVEL*0.9?-G*kg:-G;
    // [hook:motion]
    /* a PROGRESSIVE spring (stiffer over the last 55% of the travel, 4x at the bottom) and a hydraulic bump stop (more compression damping deep in
       the stroke): a 4 m/s landing uses about 0.13 m of the shock, a 6 m/s landing 0.16 m, only 7 m/s and more bottoms it (it bottomed from 4 m/s) */
    /* (hotfix, QD milestone 2 defect 1) WHAT THE GROUND CAN PUSH INTO THE CHASSIS IS BOUNDED. The ground's speed under the wheel is at most what a wheel rolling at his speed can
       climb (1.2 x his speed, 8 m/s at most: a step in the dirt is not a 20-34 m/s ground speed), and the damper's push from a rising ground blows off at 6 g (a real shock's
       high-speed valve), unless the chassis' own fall asks for more (a landing keeps its full damping): a rising ground lifts the bike, it never fires it */
    vg=clamp(vg,-Math.min(8,1.2*v+0.5),Math.min(8,1.2*v+0.5));
    /* (scale, 2026-10-19: the CEO, "the suspension needs to be better") THE REBOUND IS DAMPED HARDER THAN THE COMPRESSION, as on a real fork and shock: the spring comes back to its
       ride height without throwing the bike up past it (a landing's rebound overshot the ride height by 6 cm at p90 and the chassis bobbed twice: the pogo); the compression
       stays as soft as it was (the landings and the whoops use the same travel) */
    if(Ls<BIKE.TRAVEL){ const Lc=Math.max(Ls,0.03), xp=clamp((BIKE.TRAVEL-Lc-0.45*BIKE.TRAVEL)/(0.55*BIKE.TRAVEL),0,1), dv=A.v-vg, cd=2*Math.sqrt(K)*(dv<0?Z*(1+7*xp*xp):ZR);
      let fd=-cd*dv; if(fd>0&&vg>0) fd=Math.min(fd,Math.max(60,-cd*A.v));
      const sp=K*(1+3*xp*xp)*(LREST-Lc), c=Math.min(vg,2)-A.v; let f=sp+fd;
      if(c>2){ const n=G*kg+0.62*c*c/Math.max(0.02,Lc-0.035); f=clamp(f,Math.min(n,BUMP),Math.max(n*1.1,sp-2*Math.sqrt(K)*Z*dv)); }   /* (n: what stops him just before the end of the stroke, evenly) */
      a+=Math.max(0,f); }   /* (N1: the dirt pushes a bike, it never pulls it: where the ground fell away the damper dragged him down after it, up to 9 g, every brow and every edge ridden like a rail; now he goes light there and gravity brings him back) */   /* (the force of the bottom of the stroke at most: a wheel that finds itself under a step in the dirt is not shot into the sky) */
    // [/hook:motion]
    A.v+=a*h; A.y+=A.v*h;
    if(A.y-gw<0.03){ A.y=gw+0.03; if(A.v<vg) A.v=Math.min(vg,1.5); }   /* bottomed: lifted with the ground, at most 1.5 m/s up (was 3.2: a step's lift became a launch) */
  }
  /* (hotfix, QD milestone 2 defect 1: 16 near-vertical wheelies a race, up to 71 degrees) OFF A JUMP ARC THE BIKE IS RIDDEN, NOT THROWN: with both wheels off the ground the rider
     levels it (the axles' difference in vertical speed decays, tau 0.2 s, and its pitch rate is at most 1.6 rad/s); as a last resort its pitch never passes 40 degrees and
     neither axle rises more than 0.6 m above its shock's full extension over the line it rides */
  const PMAX=Math.tan(40*PI/180)*BIKE.WB;
  function holdAir(r,gF,gR,dt){
    const F=r.F, B=r.Rr;
    if(F.y-gF-BIKE.WR>=BIKE.TRAVEL&&B.y-gR-BIKE.WR>=BIKE.TRAVEL){ const vm=(F.v+B.v)/2, dv=clamp((F.v-B.v)*Math.exp(-dt/0.2),-1.6*BIKE.WB,1.6*BIKE.WB); F.v=vm+dv/2; B.v=vm-dv/2; }
    const d=F.y-B.y; if(d>PMAX){ F.y=B.y+PMAX; if(F.v>B.v) F.v=B.v; } else if(d<-PMAX){ B.y=F.y+PMAX; if(B.v>F.v) B.v=F.v; }   /* (the high end comes down: the low one may be on the ground) */
    const cF=gF+BIKE.WR+BIKE.TRAVEL+0.6, cR=gR+BIKE.WR+BIKE.TRAVEL+0.6;
    if(F.y>cF&&F.v>0) F.v=Math.max(0,F.v-30*dt); if(B.y>cR&&B.v>0) B.v=Math.max(0,B.v-30*dt);   /* (N1: he rises no further; he is not set down: the back wheel of a man who came off a table's edge dropped 30 cm in one picture; nor stopped dead: over a steep mound the front wheel went from 7 m/s up to nothing in one picture) */
  }
  function standTarget(r,air){
    if(air) return 1; if(r.ex) return r.exS; const t=r.fr.tag;
    if(t==="whoops"||t==="rhythm"||t==="jump"||t==="bigjump"||t==="rollers") return 1;
    if(!r.onStart&&Math.abs(r.fr.k)>1/12) return 0;   /* fix5: a tight corner is taken seated (the leg out), whatever comes after it: he stands up on the way out */
    if(r.dOn&&!r.onStart) return 0;   /* (brief 82: the leg is out, so he sits through the hard turn, whatever jump comes right after it) */
    if(!r.onStart){ for(let d=4;d<=16;d+=4){ const tt=MX.Course.frame(C,r.s+d,tmpO).tag; if(tt==="jump"||tt==="bigjump"||tt==="whoops"||tt==="rhythm") return 1; } }
    if(Math.abs(r.fr.k)>1/22) return 0;
    if(r.onStart) return r.D>10?0.75:0.1;
    return r.v>12?0.75:0.35;
  }
  /* fix5 THE LEAN OF A TURN (the CEO, "the players need to turn into the turns better"; and "driving right through the dirt": the old lean stacked to 67 deg and the inside boot, peg and bar end went
     INTO the dirt in 1.6-9.6% of the frames of a tight turn). What the lane asks: the speed on the lane (the centre-line speed times 1 - k lat) and the lane's own curvature (k / (1 - k lat)) give the
     sideways acceleration, the bike leans atan(a / g); a little EARLY (the bend a fifth of a second ahead on the road, 65% of it: a bike is leaned before it turns), saturating where the inside peg / boot /
     bar end would meet the dirt (leanCap: the dirt's slope across the lane gives a berm more room, the leg out gives the boot room). What the physics asks above that is the rider's, not the bike's: his leg
     out and his hips in (r3d-rider-pose.js). r.leanD = the demand, signed, before the cap (the leg out reads it). */
  const tmpL={}, tmpP={}, tmpM={}, LEANRATE=2.0, LEANACC=11, LEANGAIN=0.84;
  /* THE NATURAL LEAN (brief 115; the CEO, 2026-12-24: "I feel like the riders are leaning in too hard. Just make their turns natural. And follow the physics"). The layouts are shorter than the real tracks, so the speed and the
     radius of a turn ask for 55-65 degrees all the time; a real motocross bike leans about 30-40 in a flat turn and 45-50 only where a berm carries it. So: 84% of what the speed asks, easing out at 40 degrees on the flat plus half of
     the bank's own slope (52 at the most), and it rolls in and out more gently. What is left is the rider's: he sits up over the bike */
  /* (N1) how much quicker than his schedule the next second of road lets a man go (m/s): 11 m/s2 across in the turn, the brakes before it. A good landing in front of a hairpin gave him 2 m/s more: he went into it at 43 km/h, 2.4 g sideways */
  const tmpS={}; function spare(r,v,A,nd){ if(r.onStart||!(v>2)) return 9; let m=9; if(A&&nd<2.5*v){ const u=MX.Course.vOfD(C,Math.max(0,r.D+nd))/Math.max(1,MX.Course.vOfD(C,Math.max(0,r.D))); m=lipFree(r.sb||0,v,v*clamp(u,0.6,1.5),A.b-A.a,nd); } for(let q=0;q<5;q++){ const x=q*0.22*v, f=MX.Course.frame(C,r.s+x,tmpS), k=Math.abs(f.k); if(k<0.02) continue; const w=Math.sqrt(11/(k*Math.max(0.35,1-f.k*(r.lat||0)))+12*x)-v; if(w<m) m=w; } return Math.max(0.2,m); }
  const natLean=g=>0.70+Math.min(0.21,0.55*Math.max(0,Math.atan(g)));
  /* (N1, step 6: how far a bike goes over in the air has a soft end: at 49 degrees the roll stopped like against a wall) */
  function softRoll(x){ const a=Math.abs(x); return a<=0.5?x:(x<0?-1:1)*(0.5+0.38*Math.tanh((a-0.5)/0.38)); }
  function leanTarget(r,gl){
    const f=r.fr, v=r.v||0, k0=f.k; let ka=k0;
    if(!r.onStart&&v>1){ const k2=MX.Course.frame(C,r.s+clamp(v*0.22,0.6,4),tmpL).k; ka=k0+(k2-k0)*0.65; }
    const d=Math.max(0.3,1-ka*(r.lat||0)), a=v*d*v*ka, dem=Math.atan(a/G)*LEANGAIN;   /* (v d)^2 * k / d (brief 82: the physical lean atan(a / g), gain 1, was 0.95) */
    r.leanD=dem; r.kLane=Math.abs(ka)/d;   /* (r.kLane: the lane's own curvature, the leg-out controller's radius test) */
    if(Math.abs(dem)<0.05) return dem;
    const sg=dem<0?-1:1; let gI=sg*(gl||0);
    if(Math.abs(dem)>0.6){ const g0=MX.Course.ground(C,r.s,r.lat||0); for(let q=0;q<4;q++){ const off=0.10+0.10*q, sl=(MX.Course.ground(C,r.s,(r.lat||0)+sg*off)-g0)/off; if(sl>gI) gI=sl; } }   /* (brief 82: the dirt's rise to the inside as it really is 0.1-0.4 m in: the lane's own slope hides a rut or a lip; the steepest of them is the cap's) */
    const cp=Math.min(leanCap(gI,Math.abs(r.dab||0),r.cmpA||0),natLean(gI));   /* (gl is dy per lateral metre, + rising to the right: toward the inside of a right lean that is gl, of a left lean its opposite) */
    return sg*satLean(Math.abs(dem),cp);
  }
  /* brief 82 THE LEG DOWN (the CEO, 2026-12-23: "leg down when turning hard"; VIEW ONLY: the model, the drawn path, speed and heading, every lap time are untouched, this reads them).
     HARD = the lane asks for more than about 0.40 g of sideways acceleration (a = v^2 k d, the same number the lean is made from: a bike leaned past 22 deg) on a bend tighter than 40 m radius; the
     rider reads it 0.3 s and 0.6 s AHEAD too (the road's curvature there at the speed the model has there), so the foot comes off the peg in the braking and the turn-in (0.15 s and 0.35 s ahead: the drawn path's own sideways acceleration comes about 0.3 s after the lane's bend), is out in full by the apex,
     and stays out through the turn. It goes back when the demand (now and 0.15 s ahead) has been under 0.27 g for 0.12 s, never before 0.4 s: a switch with a gap (0.40 on, 0.27 off) and a minimum
     time on, so it never flickers. 0.40 was picked from the drawn path: the lab's hard turns (>= 0.45 g, radius <= 25 m) are all over it, a gentle bend (< 0.30 g) is under the off line. Harder = lower
     and further out (st.dabH 0..1, from 0.45 to 1.1 g). Out in 0.33 s, back in 0.38 s (a foot speed under 5 m/s). r.dSide: the inside leg; r.kP: the bend 0.5 s ahead (the head looks into it). */
  function dabStep(r,inAir,dt){
    const v=r.v||0, ld=r.leanD||0, aN=Math.abs(ld)>0.02?Math.tan(Math.min(1.2,Math.abs(ld)/LEANGAIN)):0, sgN=ld<0?-1:1;
    let aP1=0, aP2=0, sgP=sgN, klP=0, aPb=0, kP=0;
    if(v>3&&!r.onStart){
      for(let q=0;q<2;q++){ const ds=v*(q?0.24:0.12),   /* (brief 115: the leg goes out late, as he tips the bike in: it was 0.35 / 0.15 s ahead) */ f2=MX.Course.frame(C,r.s+ds,tmpP), vv=r.ex?v:Math.max(0,MX.Course.vOfD(C,Math.max(0,r.D)+ds)), d2=Math.max(0.3,1-f2.k*(r.lat||0)), a2=vv*vv*d2*Math.abs(f2.k)/G, w2=q?a2*0.77:a2;
        if(q) { aP2=a2; kP=f2.k*d2; } else aP1=a2;
        if(w2>aPb){ aPb=w2; sgP=f2.k<0?-1:1; klP=Math.abs(f2.k)/d2; } }
    }
    r.kPs+=(kP-r.kPs)*Math.min(1,dt*7); r.kP=r.kPs;
    const aOn=Math.max(aN,aPb), aNear=Math.max(aN,aP1), nowBig=aN>=aPb, kl=nowBig?(r.kLane||0):klP, near=v>4.5&&!r.onStart;
    if(r.dX&&aOn<0.36) r.dX=0;   /* (dX: the side of the turn he has already taken the foot back in) */
    if(!r.dOn){ if(near&&!inAir&&aOn>=0.40&&kl>=1/40&&(nowBig?sgN:sgP)!==(r.dX||0)){ { const hw=MX.Course.hash(raceKey()+"|"+r.seat+"|"+(r.lapN||0)+"|"+Math.round(r.s/12)); r.wlS=(hw%1000)<330?0.6+0.4*((hw>>>10)%100)/100:0; r.slS=0.35+0.65*((hw>>>17)%100)/100; }   /* (brief 115: how much the back end steps out of this turn, and whether the front wheel lifts: one hash a turn) */ r.dOn=1; r.dT=0; r.dLow=0; r.dSide=nowBig?sgN:sgP; } }
    else { r.dT+=dt;
      if(aN>=0.40&&sgN!==r.dSide) r.dSide=sgN;   /* (an S-bend: the other leg takes over) */
      const pwr=(r.aS||0)>0.8&&aP2<0.50&&aN<0.85; if(r.dT>0.35&&(aNear<0.30||pwr)) r.dLow+=dt; else r.dLow=0;   /* (brief 115: back on the peg early: as soon as the power is on and the turn lets go a quarter of a second ahead) */
      if(r.dLow>0.08||v<2.5||r.onStart){ r.dOn=0; r.dX=pwr?r.dSide:0; } }
    /* another bike alongside on the inside (within 1 m along the track, 0.3-1.35 m across): the leg stays in, as a rider's does */
    let blk=0;
    if(r.dOn&&Math.abs(r.dab)>0.04){ const sd=r.dSide||1; for(let j=0;j<rs.length;j++){ const o=rs[j]; if(o===r||o.gone||o.crash||o.onStart||!o.init) continue; const dD=apart(o.D-r.D); if(dD>-1.0&&dD<1.0){ const dl=((o.lat||0)-(r.lat||0))*sd; if(dl>0.3&&dl<1.35){ blk=1; break; } } } }
    r.dBk+=(blk-r.dBk)*Math.min(1,dt*10);
    const L=r.dOn?sstep(0.45,1.1,aNear):0, lock=1-sstep(0.25,0.6,r.stand);
    const dabT=(r.dOn&&!inAir&&v>2.5)?(r.dSide||1)*(0.82+0.18*L)*lock*(1-0.65*r.dBk):0, grow=Math.abs(dabT)>Math.abs(r.dab)&&dabT*r.dab>=0, rate=grow?3.0:2.6;
    r.dab+=clamp(dabT-r.dab,-dt*rate,dt*rate);
    r.dabH+=(L-r.dabH)*Math.min(1,dt*6);
    /* the dirt under the boot: the highest of the ground 0.3-1.1 m to the inside of the lane (the boot comes out with the lean), over the lane's own (the foot hangs over it: r3d-rider-pose.js) */
    if(Math.abs(r.dab)>0.02){ const sd=r.dSide||1, g0=MX.Course.ground(C,r.s,r.lat||0); let m=-9; for(let q=0;q<8;q++){ const g=MX.Course.ground(C,r.s+((q&1)?0.5:0.0),(r.lat||0)+sd*(0.3+0.25*(q>>1))); if(g>m) m=g; }   /* (the boot reaches 0.45 m ahead of the bike's origin: its toe) */ r.gFt=clamp(m-g0,-0.6,1.2); } else r.gFt=null;
  }
  /* the most a bike leans (rad) before the inside peg, the boot on it, or the bar end is within 8 cm of the dirt; g = how much the dirt rises toward the inside (dy per metre, negative on a berm);
     adab = the leg out (0..1): the boot is off the peg, only the peg itself counts. A point (z across, y up) of the bike rolled by phi about the ground line is d = z cos + y sin across and h = y cos - z sin
     up; the dirt there is g d: clearance = (y - g z) cos - (z + g y) sin >= m. */
  function capF(g,m,z,y){ const A=y-g*z, B=z+g*y, Rr=Math.sqrt(A*A+B*B); return Rr<=m?1.4:Math.acos(m/Rr)-Math.atan2(B,A); }   /* (no closures: nothing is allocated per frame) */
  function leanCap(g,adab,cmp){
    const m=0.085+0.9*clamp(cmp||0,0,0.12), m2=m-0.055;
    const boot=capF(g,m,0.31,0.40), peg=capF(g,m,0.21,0.43), bar=capF(g,m,0.51,1.10), cas=capF(g,m2,0.109,0.305);   /* (the engine case on the inside: 3 cm clear) */
    return clamp(Math.min(boot+(peg-boot)*adab,bar,cas),0.62,1.08);   /* (brief 82: peg and bar end 8.5 cm (+ the suspension's compression) clear of the dirt, never more than 62 deg (a flat turn: 57, a berm: up to 62): was 8 cm and 56 deg, a bike lying down reads as sunk in the dirt) */
  }
  /* straight up to 72% of the cap, then a soft knee into it (never a flat spot in the picture) */
  function satLean(x,cp){ const a=0.86*cp; return x<=a?x:a+(cp-a)*Math.tanh((x-a)/(cp-a)); }

  /* brief 98: HOW DEEP THE RUT IS at (s, lat): the drawn dirt there (r3d-track.js: the relief at the night's wear) under the mean of the dirt a third of a metre to both sides of it (m). The one place that knows: ruts that remember where every bike went (brief 81) come in
     here by themselves, they are in the same ground. rutLine: the deepest one where he is going to fall, between his own line and the dug racing line (ln: r3d-dirt-relief.js R.line, the outside of the turn) and 1.1 m past them; the dug line itself when none is
     deeper (outdoors it lies 2 m and more from the middle, and the TV's coarse ground shows its ruts mostly as dark grooves) */
  function rutAt(s,lat){ return 0.5*(MX.Course.ground(C,s,lat-0.34)+MX.Course.ground(C,s,lat+0.34))-MX.Course.ground(C,s,lat); }
  function rutLine(P,lat,a,b){ const f=MX.Course.frame(C,P.s+9,tmpP), ln=clamp(Math.abs(f.k)>1/30?(f.k>0?-1:1)*f.hw*0.36:0,a,b), dp=l=>0.5*(rutAt(P.s-1.4,l)+rutAt(P.s-0.3,l)), hi=Math.min(b,Math.max(lat,ln)+1.1); let bl=ln, bd=P.rd=dp(ln);
    for(let l=Math.max(a,Math.min(lat,ln)-1.1);l<=hi;l+=0.1){ const d=dp(l), w=d-0.012*Math.min(Math.abs(l-lat),Math.abs(l-ln)); if(w>bd+0.002){ bd=w; bl=l; P.rd=d; } } return bl; }
  /* the line of the last second and a half before a fall in a turn: into the rut, or (too fast) wider and wider to the outside of the turn; null: his own */
  function badLine(r,P,hw,a,b){ const cz=P.cz; if(!cz||cz.late||P.D==null) return null; const tt=(P.D-r.D)/Math.max(5,r.v||0); if(tt>1.7||tt<-1.2) return null;
    if(cz.k==="rut"){ if(P.rl==null) P.rl=rutLine(P,r.lat,a,b); return P.rl; }
    if(cz.k==="hot"&&tt<1.35){ if(P.kc==null){ let kc=0; for(let q=-1;q<4;q++){ const k=MX.Course.frame(C,P.s+q*3,tmpP).k; if(Math.abs(k)>Math.abs(kc)) kc=k; } P.kc=kc; } return P.kc?(P.kc>0?-1:1)*(hw-0.75):null; }
    return null; }
  function laneFree(r,ord,g){ const a=Math.min(r.lat,g)-0.85, b=Math.max(r.lat,g)+0.85; for(let q=0;q<ord.length;q++){ const o=ord[q]; if(o===r||o.crash||o.gone) continue; const d=apart(o.D-r.D); if(d>-2.6&&d<3.4&&o.lat>a&&o.lat<b) return false; } return true; }
  /* ---------------- brief 98: THE MISTAKE COMES FIRST (the CEO: "For a rider to crash there had to be a reason") ----------------
     The last second or so before a planned fall, as the drawn bike shows it (nothing here moves the rider along the track: his place, speed and clock are the model's): MK = {p pitch, r roll, y heading (+ right), l sideways (m), st the bars, U / B / P the
     rider's hips up / back and his chest (rad), gas: wide open}. The wheels stay on the dirt (rider() lifts what would go under), the body answers by itself (r3d-rider-pose.js springs). One shared object: nothing is allocated. */
  const MK={p:0,r:0,y:0,l:0,st:0,U:0,B:0,P:0,h:0,gas:0,on:false};   /* (h: 1 = the front wheel stays on its dirt and the back one lifts) */
  function mistake(i,r,roll,pz){
    const m=MK, P=r.crashPlan, bp=(u,a,b,c)=>u<=a||u>=c?0:u<b?sstep(a,b,u):1-sstep(b,c,u); m.p=m.r=m.y=m.l=m.st=m.U=m.B=m.P=m.h=0; m.gas=0; m.on=false;
    if(r.wb){ const W=r.wb, t=T-W.T; if(t>2.4||t<0) r.wb=null; else { const q=r.air?0.4:1; W.g=W.g==null?q:W.g+clamp(q-W.g,-6*(T-W.t1),6*(T-W.t1)); W.t1=T;   /* (N1: the shake grows from nothing in a sixth of a second: a bike cannot stand 7 degrees over in one picture; and it goes on evenly over a lip and a landing) */
      const a=W.a*Math.exp(-t/0.55)*W.g*sstep(0,0.17,t), sd=W.sd; m.on=true; m.r=sd*a*0.34*Math.sin(t*11+0.35); m.st=-sd*a*0.42*Math.sin(t*11+1.2); m.y=sd*a*0.12*Math.sin(t*11+0.7); m.B=0.05*a; } }   /* touched and saved: the bike snaps away from the other one, the bars slap, he catches it */
    if(r.ct&&r.ct.c.f!==r.k){ const u=1-clamp(touchLeft(r.ct.c)/0.6,0,1); if(u>0&&u<1.01){ m.on=true; m.r+=-r.ct.c.sd*-0.08*sstep(0.3,1,u)+0.05*Math.sin(T*36)*sstep(0.5,1,u); m.st+=0.22*Math.sin(T*30)*sstep(0.45,1,u); } }
    if(!P||!P.cz||P.D==null||r.crash||P.cz.late) return m;
    const left=P.D-r.D, v=Math.max(5,r.v||0), tt=Math.max(0,left/v), k=P.cz.k, sd=P.sd||1; if(tt>3||left<-14) return m;
    if(JCZ[k]!=null){ const J=r.air?(r.jF||r.jR):null;
      if(!(J&&P.A&&J.A===P.A)){ if(k==="over"&&P.A&&MX.Course.wrap(C,P.A.a-r.s)<16){ m.on=true; m.gas=1; m.P=0.06; } return m; }   /* (over: wide open all the way up the face) */
      let xw=MX.Course.wrap(C,r.s+BIKE.WB/2-J.a); if(xw>J.d+6) xw=0; const x=clamp(xw/J.d,0,1); m.on=true;
      if(k==="over"){ m.p=((0.34+((J.pl||0)+0.05-0.34)*sstep(0.45,0.95,x))-pz)*sstep(0.03,0.32,x); m.U=0.17*sstep(0.25,0.6,x)*(1-0.7*sstep(0.94,1,x)); m.B=0.10*sstep(0.25,0.6,x); m.P=-0.34*sstep(0.3,0.75,x); m.gas=x<0.22?1:0; }   /* the nose stays high (the bike does not follow the flight down), legs and arms stretched out, looking for the ground; then FLAT, on both wheels at once */
      else if(k==="short"){ m.p=((0.20+(0.07-0.20)*sstep(0.6,1,x))-pz)*sstep(0.25,0.7,x); m.B=0.12*sstep(0.3,0.8,x); m.P=-0.22*sstep(0.3,0.8,x); }   /* he pulls the front up to get over the edge: the back wheel finds it */
      else if(k==="nose"){ m.p=0.10*bp(x,0,0.15,0.4)-0.86*sstep(0.22,1,x); m.B=0.20*sstep(0.3,0.75,x); m.U=0.08*sstep(0.3,0.75,x); m.P=-0.30*sstep(0.3,0.75,x); }
      else { m.y=sd*0.72*sstep(0.02,0.8,x); m.r=-sd*0.60*sstep(0.02,0.55,x)*(1-0.45*sstep(0.75,1,x)); m.p=-0.14*sstep(0.4,1,x); m.U=0.08*sstep(0.2,0.6,x); m.st=-sd*0.5*sstep(0.3,0.9,x); }   /* crossed up: the back comes round, the bars turned against it */
      return m; }
    if(k==="swap"||k==="whoops"){ let sp=4.2; for(let q=0;q<C.feats.length;q++){ const f=C.feats[q]; if(f.k==="whoops"&&MX.Course.wrap(C,P.s-f.from)<f.to-f.from+4){ sp=f.sp||4.2; break; } }
      if(k==="swap"){ const a=1-clamp(tt/1.5,0,1), c=Math.cos(PI*left/sp); if(a<=0) return m; m.on=true; m.y=sd*0.50*a*c; m.r=-sd*0.36*a*Math.cos(PI*left/sp+0.6); m.l=-0.74*Math.sin(m.y); m.p=0.07*a*Math.cos(2*PI*left/sp); m.st=-0.8*m.y; m.B=0.10*a; }   /* side to side, one swing a whoop, wider every time; the front wheel stays on its line */
      else { const a=1-clamp(tt/1.0,0,1); if(a<=0) return m; m.on=true; m.p=0.15*a*Math.cos(2*PI*left/sp)*sstep(0.12,0.3,tt)-0.52*(1-sstep(0.02,0.34,tt)); m.B=0.16*a; m.P=-0.2*a; m.U=0.05*a; }
      return m; }
    const kc=r.fr&&r.fr.k||0, sg=Math.abs(roll)>0.12?(roll>0?1:-1):Math.abs(kc)>0.008?(kc>0?1:-1):-(P.side||1);   /* (the way he leans, the inside of the turn) */
    if(k==="rut"){ const u=1-clamp(tt/0.85,0,1); if(u<=0) return m; m.on=true; m.h=1; const j=bp(u,0.08,0.34,0.74), e=sstep(0.70,1,u); m.p=-0.27*sstep(0.06,0.26,u)*(1-0.45*bp(u,0.3,0.5,0.7))-0.16*e; m.r=-roll*0.88*j+sg*0.16*e; m.st=sg*(-0.80*bp(u,0.08,0.26,0.50)+0.95*sstep(0.50,0.78,u)); m.y=-sg*0.16*j+sg*0.20*e; m.B=-0.05*j; m.U=0.10*j; m.P=0.16*sstep(0.1,0.35,u); return m; }   /* the front wheel drops in and the back lifts, he is thrown at the bars; the bike stands up out of its lean, the bars snap one way, then all the way the other */
    if(k==="hot"){ const u=1-clamp(tt/1.05,0,1); if(u<=0) return m; m.on=true; m.h=1; m.p=-0.10*sstep(0,0.25,u);
      if(P.hi==null) P.hi=CR.kindOf("hot",r.livePlan&&r.livePlan.hms!=null&&LIVE?CR.sevFromHold(r.livePlan.hms,LIVE.G.tm)||0:0.9,v,P.fit)==="highside"?1:0;
      if(P.hi){ m.y=sg*0.52*sstep(0.25,1,u); m.l=-0.74*Math.sin(m.y)*0.9; m.r=sg*0.10*sstep(0.2,0.7,u); m.st=-sg*0.55*sstep(0.35,0.9,u); m.B=0.05; }   /* the back comes round */
      else { m.y=-sg*0.10*sstep(0.35,1,u); m.l=-sg*0.35*sstep(0.35,1,u); m.r=sg*0.34*sstep(0.35,1,u); m.st=sg*0.70*sstep(0.25,0.7,u); }   /* the front pushes wide, the bars turned in, over further and further */
      return m; }
    if(k==="contact"){ const u=1-clamp(tt/0.7,0,1), to=P.cz.o>=0&&rs[P.cz.o]?(rs[P.cz.o].lat>=r.lat?1:-1):1; if(u<=0) return m; m.on=true; m.r+=to*0.13*sstep(0.25,1,u)+0.06*Math.sin(T*38)*sstep(0.5,1,u); m.st+=to*0.18*sstep(0.3,1,u)+0.26*Math.sin(T*31)*sstep(0.45,1,u); m.y+=to*0.09*sstep(0.3,1,u); return m; }
    return m; }
  let FALLS=[]; V.crashes=function(){ return FALLS.slice(); };   /* (this race's falls as the picture showed them: {s, why ("" = not drawn), o (the other rider's seat, -1), ck, kind, T, lap, at ...}: the replays' caption, the shows, the interviews) */
  /* ---------------- crashes ---------------- */
  const VR0=r=>r.pm||r.crash&&r.crash.la?3:6;   /* (N2: the slowest a fall begins: in the crowd before a pile-up a man may be at a walk) */
  function beginCrash(i){
    const r=rs[i], c=r.crashPlan; r.crashPlan=null;
    const vr=Math.min(CR.V_MAX,c.vm||99,Math.max(c.la?3:VR0(r),r.v||MX.Course.vOfD(C,r.D)));   /* (fix12: vr = his real speed; the script's slide speed v0 is capped at 10 as before except in a PLANNED live fall, which brakes from vr over the road to the model's point) */
    r.crash={T:T,lap:lapNo,kind:c.kind,s:c.s,tau:T-r.g,D:Math.max(0,r.D),side:c.side,vr:vr,vd:r.hs0&&r.hs0.vd>0?Math.min(CR.V_MAX+3,r.hs0.vd):0,v0:Math.min(10,vr),a:null,lat:r.lat,down:c.kind==="out"?1e9:(c.down||4.6),th:r.fr?r.fr.th:0,fx:0};
    if(r.hs0&&c.D!=null){ r.crash.st0={r:r.hs0.r,p:r.hs0.p,y:r.hs0.y}; r.crash.lat+=r.hs0.l; } if(c.lead) r.crash.lead=c.lead; if(c.pile) r.crash.pile=1; if(c.la) r.crash.la=c.la;   /* (brief 98: the fall starts from the mistake's own lean, pitch and heading) */
    r.tg=null; r.crashAir=!!(r.air||c.A);   /* (number 8: he comes down out of the air: the falling body has that speed) */
    pickKind(r,r.crash,c);
    { const cz=r.crash.cz, o=cz&&cz.o>=0?rs[cz.o]:null, dr=cz&&!cz.late;   /* brief 98: what it was, for whoever asks: the booth, the replays, the shows (V.crashes()) */
      if(o&&cz.k==="contact"){ o.hit={k:r.k,T:T}; if(o.crashPlan&&o.crashPlan.cz&&o.crashPlan.cz.k==="contact"&&(o.crashPlan.cz.o===r.k||o.crashPlan.pile)&&!o.crashPlan.la) o.crashPlan.D=Math.min(o.crashPlan.D,o.D+0.16*Math.max(5,o.v||0)); else if(!o.crash) o.wb={T:T,sd:o.lat>=r.lat?1:-1,a:1}; r.ct=null; if(o.ct&&o.ct.o===r.k) o.ct=null; }
      FALLS.push({s:r.seat,why:dr?(c.hit>=0&&cz.o===c.hit?"pile":cz.k):"",o:o?o.seat:-1,ck:r.crash.ck,kind:c.kind,sev:+(r.crash.sev||0).toFixed(2),T:+T.toFixed(2),lap:lapNo,at:+(r.s||0).toFixed(1),tD:c.tD!=null?+c.tD.toFixed(2):null,tL:c.tL!=null?+c.tL.toFixed(2):null,rd:c.rd!=null?+c.rd.toFixed(3):null,lost:cz&&cz.lost?1:0}); if(FALLS.length>90) FALLS.shift(); }   /* fix46d: the kind of fall (and the side the bike goes, for a collision), before the marshal and the director look at it */
    const f=r.fr||{x:0,z:0,th:0};
    // [hook:fx]
    FX.crashStart(f,r.gy||0,r);   /* the burst of dirt and dust where the rider goes down (r3d-fx.js) */
    // [/hook:fx]
    { const shot=CAMS.shot, LP=r.livePlan; placeMarshalS(r.s,r.crash.side,shot&&shot.type==="crash"?shot.cam:null,r.crash.kind,LP&&LP.Dc!=null?clamp(LP.Dc-r.D,0,45):0); }   /* (brief 84: how far he slides on: LP.Dc = where he comes to rest) */
    if(show){ show.fire("crash"); const S=show; setTimeout(()=>S.fire("yellow"),2400); }
    const rk=LIVE&&LIVE.ord?LIVE.ord.indexOf(r.seat):trackRank(i), F1=FALLS[FALLS.length-1];
    shown("crash",{s:r.seat,kind:c.kind,ck:r.crash.ck,sev:r.crash.sev,pack:r.crash.pack,why:F1.why||null,o:F1.o,both:F1.o>=0&&bothDown(r.k,rs[c.cz.o]),rank:rk,me:meSeats.indexOf(r.seat)>=0});   /* (ck: the kind of fall, for the booth: fix46d; rank: his place on the tower, 0 = the leader: brief 84, how loud the call is) */
    // [hook:cams]
    CAMS.rpEvent("crash",i,{rank:rk,place:rk>=0?rk+1:0,ck:r.crash.ck||"",out:c.kind==="out"?1:0,lead:r.crash.lead||0,why:F1.why||"",by:F1.o>=0?F1.o:null});   /* brief 72: a replay of it, if it is big enough (the place he had on the tower) */
    CAMS.fell(i,rk);   /* (brief 84: the director decides: the fall now, or the race first and then the fall) */
    // [/hook:cams]
    if(r.livePlan) liveGo(r);   /* (the fall is built once, from its first picture, with the speed and the hold it will have: no second build a picture later) */
  }
  /* the marshal: beside the track a little past the crash, on the far side from the camera that shows it (never in front of the lens) */
  function placeMarshalS(s,side,camP,kind,sl){
    if(!marshal) return; const rest=camP&&sl>4?MX.Course.frame(C,s+sl,{}):null;   /* (brief 84: the middle of the lane where the rider comes to rest, sl metres on: the lens pans after him, and the marshal and his flag must not stand between the two then either) */
    /* polish: right at the track's edge near the crash (the old 11 m on and 2.2 m out left the flag a speck); where the camera that shows
       the crash sees him BEHIND the action, never between the lens and the rider; with no camera, the far side */
    const fc=MX.Course.frame(C,s+3,{}), cands=[];
    for(const ds of [8,3,13,-4]) for(const sd of [1,-1]){
      const f=MX.Course.frame(C,s+ds,{}), lat=sd*(f.hw+1.5), x=f.x-Math.sin(f.th)*lat, z=f.z+Math.cos(f.th)*lat;
      if(!clear(C,x,z,0.5)) continue;
      let sc=ds===8?1:ds===3?0.7:ds===13?0.45:0.2;
      if(camP){ const ax=fc.x-camP.x, az=fc.z-camP.z, bx=x-camP.x, bz=z-camP.z, da=Math.hypot(ax,az)||1, db=Math.hypot(bx,bz)||1, cosA=(ax*bx+az*bz)/(da*db);
        if(db<da+1.5) sc-=4; else if(cosA<0.86) sc-=1.5; else sc+=1+(db-da)*0.02; if(db<7) sc-=2+1.5*(7-db);   /* (number 8: never at the lens itself: his flag filled the whole picture in a tight turn) */
        if(!CAMS.sees(camP,v3.set(x,MX.Course.ground(C,s+ds,sd*f.hw)+1.8,z),0.1)) sc-=3;   /* hidden behind a jump from the crash camera */
        if(rest){ const rx=rest.x-camP.x, rz=rest.z-camP.z, L=Math.hypot(rx,rz)||1, al=(bx*rx+bz*rz)/L; if(al>0&&al<L-0.8&&Math.abs(bx*rz-bz*rx)/L<2.2+0.25*rest.hw) sc-=4; } }   /* (between the lens and the place where he lies: 2.2 m for the flag, and the lane's width as he may lie on either side of it) */
      else sc+=sd===(side||1)?0.5:0;   /* on the bike's side (the rider tumbles the other way) */
      if(kind==="out"&&sd===-(side||1)&&ds>=3&&ds<=13) sc-=2.5;   /* never where a crashed-out rider walks off the track */
      cands.push({sc:sc,f:f,lat:lat,x:x,z:z,s:s+ds});
    }
    if(!cands.length){ const f=MX.Course.frame(C,s+8,{}), lat=-(side||1)*(f.hw+1.5); cands.push({sc:0,f:f,lat:lat,x:f.x-Math.sin(f.th)*lat,z:f.z+Math.cos(f.th)*lat,s:s+8}); }
    cands.sort((a,b)=>b.sc-a.sc);
    const c=cands[0], f=c.f, lat=c.lat, x=c.x, z=c.z;
    const edge=MX.Course.ground(C,c.s,Math.sign(lat)*f.hw), y=Math.max(edge+((f.y||0)-(C.kind==="stadium"?0.3:0.55)-edge)*sstep(0,1,(Math.abs(lat)-f.hw)/2.2),CAMS.terrainAt(x,z,-1e9),C.kind==="stadium"?-0.16:-1e9);   /* on the shoulder's slope as the dirt is drawn, or the ground beside it */
    /* facing the riders coming at the crash, turned toward the track */
    const fx=-Math.cos(f.th)*0.6+Math.sin(f.th)*Math.sign(lat)*0.8, fz=-Math.sin(f.th)*0.6-Math.cos(f.th)*Math.sign(lat)*0.8;
    marshal.grp.position.set(x,y-0.03,z); marshal.grp.rotation.y=Math.atan2(fx,fz); marshal.grp.visible=true; marshal.s=s; marshal.at={s:c.s,lat:lat};
  }
  /* the yellow lap's marshal: where the crash really happened (the same spot the crash was moved to), left where he stands if he's there */
  function marshalAt(sy){ if(marshal&&marshal.grp.visible&&marshal.s!=null){ let d=Math.abs(marshal.s-sy); d=Math.min(d,C.L-d); if(d<4) return; } placeMarshalS(sy); }
  V.yellowAt=function(sector){ if(!C) return; marshalAt(crashSpot(MX.Course.wrap(C,sector*C.L))); };
  V.yellowOff=function(){ if(marshal&&!rs.some(r=>r.crash)) marshal.grp.visible=false; };
  const BM=new THREE.Matrix4();
  /* a point on the dirt as it is drawn: race distance D, lateral lat (+ right): {px, py, pz} and the frame (th, hw) in o */
  let CRASH_SURF=true;   /* (view only: the fall rests where the picture's dirt is) */
  function surfY(s,lat,f,x,z){ const a=Math.abs(lat); let y;
    if(a<=f.hw) y=MX.Course.ground(C,s,lat);
    else { const edge=MX.Course.ground(C,s,Math.sign(lat)*f.hw); if(CRASH_SURF) return shoulderY(C,f,s,lat,x,z,edge,world&&world.ctx&&world.ctx.hf); y=edge+((f.y||0)-(C.kind==="stadium"?0.3:0.55)-edge)*sstep(0,1,(a-f.hw)/2.2); }
    return Math.max(y,CAMS.terrainAt(x,z,-1e9),C.kind==="stadium"?-0.16:-1e9); }
  function trackXZ(D,lat,o){ const l=MX.Course.atD(C,Math.max(0,D),o), on=l.onStart, sl=l.s;
    const f=on?MX.Course.startFrame(C,Math.max(0,D),o):MX.Course.frame(C,sl,o);
    if(!on&&D<C.jEnd){ const x=f.x, z=f.z, k=f.k, ct=Math.cos(f.th), sn=Math.sin(f.th); joinOn(C,D,f); o.px=f.x-Math.sin(f.th)*lat; o.pz=f.z+Math.cos(f.th)*lat; const dx=o.px-x, dz=o.pz-z, la=dz*ct-dx*sn; o.py=surfY(MX.Course.wrap(C,sl+(dx*ct+dz*sn)/Math.max(0.35,1-k*la)),la,f,o.px,o.pz); return o; }   /* (off the start road he rode on the line of joinOn: there he falls and there his bike lies, up to 1.4 m beside the lap's own line; the dirt under it is the lap's) */
    o.px=f.x-Math.sin(f.th)*lat; o.pz=f.z+Math.cos(f.th)*lat; o.py=on?(f.y||0)+0.02:surfY(sl,lat,f,o.px,o.pz); return o; }
  /* polish: the bike and the rider part company (the bike slides off to its side, the rider is thrown further and tumbles the other way:
     the old script left the rider lying under his own bike); both follow the track's curve and stand on the dirt as it is drawn (the
     shoulders too) while the rider walks back to the bike or off the track; a rider out of the race turns to watch it */
  /* fix46d (the CEO: "there needs to be variations for when a rider crashes"): the fall is one of r3d-crash.js's seven kinds (lowside, highside, over the bars, case on a jump, whoops,
     collision, tip-over), laid out on the hold's own clock (c.down: the time model's, unchanged): the fall and slide, how long he lies, how he gets up (bounces up / pushes up / holds a
     shoulder), the walk back, the bike lifted, the kick-start, the swing on; or, out of the race, the walk off the track. Every pose keeps the bike and the rider on or above the dirt. */
  /* number 8 (the CEO: "Each crash must have real body physics"): the rider is a falling body (crashsim.js) that starts from the pose and the speed he is drawn with; it is worked out a few ticks a frame ahead of the picture; then he gets up from where and how he lies (r3d-getup.js).
     The fall's own frame: x along the track from where he goes down (c.D), z across it from c.lat; fallIn() gives it the track's dirt, the way into the world, and what lies in the way. */
  const KK={sw:0,ks:0,kf:0,kh:0,kb:0,kfoot:0,kseat:0,kleft:0,kgl:0,gy:0}, tmpW1={}, tmpW2={}, pbM=new Float64Array(16), nearO=[0,1,2,3].map(()=>({x:0,z:0,hx:0,hz:0,th:0,h:0}));
  function dirtAt(c,x,z){ let D=c.wD!=null?c.wD:c.D, la=0; for(let it=0;it<8;it++){ const l=MX.Course.atD(C,Math.max(0,D),tmpW1), on=l.onStart, f=on?MX.Course.startFrame(C,Math.max(0,D),tmpW1):MX.Course.frame(C,l.s,tmpW1); if(!on&&D<C.jEnd) joinOn(C,D,f); const dx=x-f.x, dz=z-f.z, ct=Math.cos(f.th), sn=Math.sin(f.th), al=dx*ct+dz*sn; la=-dx*sn+dz*ct; if(Math.abs(al)<0.01) break; D+=al/Math.max(0.35,1-(f.k||0)*la); }
    c.wD=D; c.wL=la; return trackXZ(D,la,tmpW2).py; }   /* (the dirt under a point of the world near the fall: the point is put back into the track's own distance and side; the last one is where the next search starts, and it goes on until it is there: the bike can lie 15 m from the man) */
  let fallBud=0; const STND={D:0,lat:0,v:0};   /* (fallBud: how many ticks more the falls of this picture may be worked out ahead) */
  function fallIn(i,r,c,hw0,dt){
    const key=raceKey(), lp=c.lap||lapNo, h=k=>CR.hash01(key,r.seat,lp,"fall"+k), out=c.kind==="out", posts=[];
    if(c.J0===undefined){ c.J0=null; if(R.shown[i]&&R.rig[i].mode==="ride"&&T-c.T<0.5){ for(let k=0;k<16;k++) pbM[k]=R.lb[i*16+k]; const J=new Float64Array(56); if(jointsOf(R.bones,i*NB*12,pbM,J)&&Math.abs(J[0]+0.2)<1&&J[1]>0.4&&J[1]<2.1&&Math.abs(J[2])<0.9){ c.J0=J; c.M0=Float64Array.from(pbM); c.dt0=Math.max(0,c.T-(r.tPic!=null&&r.tPic<=T?r.tPic:T-(dt||0))); c.vw=r.pvx!=null?[r.pvx,r.pvz]:null; } }   /* (only a pose that is on the bike; M0: the bike as that picture drew it, dt0 seconds ago: the fall starts from there, r3d-crash.js handOf) */ c.vy=clamp(((r.F.v||0)+(r.Rr.v||0))/2,-6.5,1.5); }
    /* who lies there, or will: the others who are down: their bikes and themselves where they come to rest, from the moment they do (seconds of this fall) */
    const SL=CR.slideInfo(c.v0,c.a).end; for(let q=0;q<rs.length;q++){ const o=rs[q], k=o.crash; if(o===r||!k) continue; const Q=k.P, still=Q&&Q.ready&&T-k.T>Q.rest; for(let e=0;e<2;e++){ let D, l, t0=0;
      if(still){ if(k.bD==null) continue; D=e?k.rD:k.bD; l=e?k.rL:k.bL; } else if(e){ if(!Q) continue; D=k.D+(Q.ready?Q.rdd:Q.S.env.X); l=k.lat+(Q.ready?Q.rll:Q.S.env.Z); t0=k.T+(Q.ready?Q.rest-0.3:2.2)-c.T; }
      else { const si=CR.slideInfo(k.v0,k.a), b=k.kind==="out"?hw0+1.5:hw0-0.6; D=k.D+si.end; l=Q?k.lat+Q.latEnd:clamp(k.lat+k.side*Math.min(si.lm,0.9*si.ts),-b,b); t0=k.T+si.ts-0.2-c.T; }
      let x=apart(D-c.D), z=l-c.lat; if(!e){ const u=RST[q]&&RST[q].crash; if(k.la&&k.la.tx!=null){ x+=0.5*k.la.tx; z+=0.5*k.la.ty; } else if(u&&u.ux!=null){ const m=trackXZ(D,l,tmpW2).th, g=0.46/Math.max(0.46,Math.hypot(u.ux,u.uz)); x+=g*(u.ux*Math.cos(m)+u.uz*Math.sin(m)); z+=g*(u.uz*Math.cos(m)-u.ux*Math.sin(m)); } }   /* (a bike on its side lies half a metre beside the line of its wheels) */
      if(x>-1.5&&x<SL+7&&Math.abs(z)<6&&(t0>0.5||x>0.8)) posts.push([x,z,e?0.34:0.50,trackXZ(c.D+x,c.lat+z,tmpW2).py+(e?0.34:0.50),0,0,Math.max(0,t0)]); } }
    /* and the men who stand before the heap, or will in a moment: he slides against them, not through them */
    for(let q=0;q<rs.length;q++){ const o=rs[q]; if(o===r||o.crash||o.gone||o.ex||!o.init||!(Math.abs(apart(o.D-c.D))<SL+12)) continue; let D1=1e9, l1=0; for(let u=0;u<2.6;u+=0.4){ const k=PIL.will(o,u,STND)?STND:u===0&&(o.v||0)<1.2?{D:o.D,lat:o.lat||0,v:0}:null; if(!k||Math.abs(k.v)>0.9||Math.abs(k.D-D1)+Math.abs(k.lat-l1)<0.4) continue; D1=k.D; l1=k.lat; const x=apart(D1-c.D), z=l1-c.lat; if(x>0.8&&x<SL+7&&Math.abs(z)<6) posts.push([x,z,0.55,trackXZ(c.D+x,c.lat+z,tmpW2).py+1.0,0,0,u>0?u-0.2:0]); } }
    if(VIEW.props&&VIEW.props.near){ const seen=[]; for(let x=0;x<=SL+6;x+=2.5){ for(const sd of [-1,1]){ const p=trackXZ(c.D+x,sd*(hw0+0.6),tmpW2), px=p.px, pz=p.pz, n=VIEW.props.near(px,pz,2.4,nearO)|0; for(let q=0;q<n&&q<4;q++){ const o=nearO[q], id=o.x.toFixed(1)+"|"+o.z.toFixed(1); if(seen.indexOf(id)>=0) continue; seen.push(id); const dx=o.x-px, dz=o.z-pz, ct=Math.cos(p.th), sn=Math.sin(p.th), bx=x+dx*ct+dz*sn, bz=sd*(hw0+0.6)-dx*sn+dz*ct-c.lat, a=(o.th||0)-p.th, l=Math.max(o.hx,o.hz), w=Math.max(0.12,Math.min(o.hx,o.hz)), m=Math.max(1,Math.round(l/w)), lx=o.hx>=o.hz?Math.cos(a):-Math.sin(a), lz=o.hx>=o.hz?Math.sin(a):Math.cos(a);
        for(let e=0;e<m;e++){ const u=m>1?(e/(m-1)*2-1)*(l-w):0; posts.push([bx+lx*u,bz+lz*u,w,p.py+(o.h||0.6),1,0]); } } } } }   /* (the blocks beside the track, when they are there (r3d-props.js): a row of posts as wide as the block) */
    if(c.dm0==null) c.dm0=R.dmg[i];
    let dmc=-1; { const G1=LIVE&&LIVE.G, T1=G1&&G1.tm, Rm1=T1&&T1.dmg&&T1.r?T1.r[r.seat]:null; if(Rm1&&!out){ dmc=0; for(let q=0;q<Rm1.hold.length;q++){ const hq=Rm1.hold[q]; if(Math.floor(hq[2]/1e5)+1===lp){ dmc=hq[6]|0; break; } } } }   /* (number 9: what broke is the model's: its hold says which, and the time it cost is in the hold) */   /* (number 8: what was broken before this fall) */
    const P=CR.build({to:c.to||null,dmc:dmc,D0:c.dm0,ck:c.ck,v0:c.v0,a:c.a,side:c.side,sev:c.sev,kind:c.kind,kc:c.kc,nb:c.nb,hw:Math.max(hw0,Math.abs(c.lat)+0.6),lat0:c.lat,bk:c.bk,kh:CR.hash01(key,r.seat,lp,"kicks"),r:[h(0),h(1),h(2),h(3),h(4),h(5)],J0:c.J0,M0:c.M0||null,dt0:c.dt0||0,vy:c.vy,vd:c.vd||0,vw:c.vw||null,st0:c.st0||null,down:out?null:c.down,posts:posts.length?posts:null,
      gnd:(x,z)=>trackXZ(c.D+x,c.lat+z,tmpW2).py,world:{map:(x,z,o)=>trackXZ(c.D+x,c.lat+z,o),gy:(x,z)=>dirtAt(c,x,z),get lb(){ return R.lb; },rid:q=>rs[q].crash?0:1,near:(x,z,o)=>{ let n=0; for(let q=0;q<rs.length&&n<6;q++){ if(q===i||!R.shown[q]) continue; const k=q*16; if(Math.abs(R.lb[k+12]-x)<3.2&&Math.abs(R.lb[k+14]-z)<3.2) o[n++]=q; } return n; }}});   /* (near: the bikes about him as they are drawn now, r3d-crash.js giveWay) */ return P; }
  /* number 8: a hurt engine smokes (view only): e = the bike's matrix, rate puffs a second, (vx, vz) the wind of its own way; o keeps its count. The bike of a rider who is out smokes on where it lies */
  const SMOKE=[0.46,0.47,0.50], bitM=new Float64Array(16);
  function smokeStep(o,dt,rate,e,vx,vz){ if(!(dt>0)||!FX||!FX.emit) return; o.skA=(o.skA||0)+dt*rate; while(o.skA>=1){ o.skA-=1; const n=o.skN=(o.skN|0)+1, a=(n*0.618034)%1, b=(n*0.754878)%1, lx=0.05+0.2*(a-0.5), ly=0.62+0.22*b, lz=0.16*(b-0.5); FX.emit(e[0]*lx+e[4]*ly+e[8]*lz+e[12],e[1]*lx+e[5]*ly+e[9]*lz+e[13],e[2]*lx+e[6]*ly+e[10]*lz+e[14],vx+0.5*(a-0.5),0.55+0.5*a,vz+0.5*(b-0.5),0.31+0.09*b,1.7+0.9*a,SMOKE); } }
  /* what is broken at t: the bike shows it from the blow on (it rides on with it until the flag), the plate or the fender's end flies and lies where it stopped */
  function breakStep(i,r,c,P,L,t,dt,out){
    R.dmg[i]=CR.breakAt(P,t); if(!P.gripL&&P.ready&&(P.D1&7)) P.gripL=gripAt(P.D1,0,[0,0,0],0);   /* (he lifts it by the grip where the bent bar has it) */
    for(let q=0;q<P.bits.length;q++){ const b=P.bits[q]; if(b.done||t<b.t0) continue; b.done=t>=b.t1; looseAt(R,i,b.k,CR.bitAt(P,b,t,bitM),b.done,q>0); }
    if(P.smk>0&&t>P.smkT){ const u=t-P.smkT; smokeStep(r,dt,out?(u<7?8:u<45?3:0):P.smk*(t<L.t4?7:3),BM.elements,0,0); if(!out){ const k=r.smk||(r.smk={t:0,rate:0}); k.t=T+18; k.rate=P.smk*3.5; } } }
  /* 2026-12-26 (the CEO: "What would happen in real life?"): a rider whose race is over has a story of the minutes after his fall (r3d-after.js, loaded by itself; without it he walks off the track as before): made once when he lies still, a function of the race's time */
  function inPicture(r){ if(!r.pos||cam.position.distanceTo(r.pos)>70) return false; tagP.copy(r.pos).project(cam); if(tagP.z<1&&Math.abs(tagP.x)<1.15&&Math.abs(tagP.y)<1.2) return true; if(!r.bikeP) return false; tagP.copy(r.bikeP).project(cam); return tagP.z<1&&Math.abs(tagP.x)<1.15&&Math.abs(tagP.y)<1.2; }   /* (nobody vanishes while he is looked at) */
  let AFT=null; import("./r3d-after.js").then(m=>{ AFT=m; },()=>{}); V.story=k=>{ const r=rs.find(q=>q.seat===k), S=r&&r.crash&&r.crash.St; return S?{kind:S.kind,tA:S.tA,seg:S.seg.map(q=>+q.t0.toFixed(1)),push:S.push?[S.push.t0,S.push.t1]:null}:null; };   /* (V.story: tests) */

  /* ---------------- number 15: the rider interview (r3d-interview.js): one man, helmet off, in front of the race's wall; the other riders are not drawn ---------------- */
  let ivPos=[]; const ivBack=()=>{ for(const q of ivPos) if(q[1]&&rs[q[0]]&&rs[q[0]].pos) rs[q[0]].pos.copy(q[1]); ivPos=[]; };   /* (the tester: the men an interview borrows get their places back when it ends: the show's next lens was planned round the stage, outside the floor: a black picture) */
  let ivWas=false, reporterObj=null, INTV=null, intLevel=0, intTalk=false, intTone=0, intAsk=0, intKey="", intShot="close", intU=0, intT0=0, intLen=20, intMod=null, ivTok=0;
  const ivQuiet=on=>{ if(world&&world.root) world.root.traverse(o=>{ if(o.name==="camp-smoke"||o.name==="camp-life") o.layers.mask=on?0:1; }); };   /* (the far smoke of the camp and its small moving cards, the children on pit bikes and the dogs, rest while the interview is on: two draws nobody sees, they pay for the mechanic and the manager) */
  const ivOn=()=>!!(INTV&&INTV.on&&!(SHOW&&SHOW.on));   /* (E3: while a clip of the race plays under his words the stage steps aside: the riders are the race's again) */
  function ivRider(k,J,bm,bx,bz,bh,hx,hy,hz){ const st=RST[k], be=BM.elements; for(let j=0;j<16;j++) be[j]=bm[j]; st.visible=true;
    poseRider(R,k,BM,{J:J,mud:st.mud,spinF:0,spinR:0,hands:INTV&&INTV.handsOf?INTV.handsOf(k):null});   /* (r3d-hand.js: his hands on his hips, pointing, a fist: r3d-interview.js handsOfMan) */
    const gb=be[13]; shadowAt(R,k*2,bx,gb,bz,bh,2.0,0.9,1,0,0,LOOK.blobOp(bx,gb,bz)); shadowAt(R,k*2+1,hx,hy,hz,bh,1.0,0.8,1,0,0,LOOK.blobOp(hx,hy,hz));
    const r=rs[k]; if(r){ r.pos=r.pos||new THREE.Vector3(); r.pos.set(hx,hy+0.6,hz); } }
  function intFrame(dt){ const k=INTV.i, ex=INTV.ext; const rp=INTV.rep; for(let i=0;i<N;i++){ if(i===k||(ex[0]&&ex[0].i===i)||(ex[1]&&ex[1].i===i)) continue; hideRider(R,i); RST[i].visible=false; }   /* (E3: the reporter's forearm is a rider-model body drawn in the close shot only) */
    if(LOOK.shade){ INTV.shared=LOOK.shade.mesh.visible; LOOK.shade.guests=INTV.guests; }   /* (who stands on the stage throws a shadow like the riders, in the same draw: r3d-shade.js) */ intU=clamp((T-intT0)/intLen,0,1); INTV.step(dt,T,intLevel,intTalk,intTone,intAsk,intKey);
    ivRider(k,INTV.J,INTV.bikeM,INTV.bx,INTV.bz,INTV.bh,INTV.x,INTV.y,INTV.z);   /* (E3: he stands beside his bike, drawn from his joints: r3d-iv-man.js; the bike on its stand) */
    for(const e of ex) ivRider(e.i,e.J,e.bikeM,e.bx,e.bz,e.bh,e.m.x,gyOf(e.m.x,e.m.z),e.m.z);
    if(rp){ if(INTV.repOn){ ivRider(rp.i,rp.J,rp.bikeM,rp.bx,rp.bz,rp.bh,rp.m.x,gyOf(rp.m.x,rp.m.z),rp.m.z); } else { hideRider(R,rp.i); RST[rp.i].visible=false; } } }
  const gyOf=(x,z)=>{ const GO=world&&world.props&&world.props.ground; return GO&&GO.at?GO.at(x,z).y:0; };
  /* E3: the place is chosen by a test, once for a track and a set-up: a flat floor, nothing higher than 1.6 m within 12 m behind him along the lens (and none at the lens), the sun on his face (or, on every fourth, behind him: a rim); the set-up says where along the lap and how far from the track */
  let stageC=null, stageP={};
  const ivFree=(x,z,m,r)=>{ const F=C&&C.layout&&C.layout.floor, P=world&&world.props; if(F&&C.kind!=="outdoor"&&(x<F[0]+m||x>F[1]-m||z<F[2]+m||z>F[3]-m)) return false; return !(P&&P.near&&P.near(x,z,r,nearO)>0); };   /* (the tester: inside the stadium floor and clear of the coloured blocks: he stood behind the ad boards, the lens saw only the banner) */
  function stagePick(wh,sn,m){ if(stageC!==C){ stageC=C; stageP={}; } const ck=wh[0]+"|"+wh[1].join(",")+"|"+(sn%4===0?1:0); if(stageP[ck]) return stageP[ck];
    const GO=world&&world.props&&world.props.ground, G=GO&&GO.at?(x,z)=>GO.at(x,z).y:null, o={}, sl=Math.hypot(SUN.x,SUN.z)||1, sx=SUN.x/sl, sz=SUN.z/sl, pref=(sn%4===0)?-1:1; let best=null, L=C.L||600;
    if(G){ for(const dd of [0,-9,9,-18,18,-30,30,-45,45]){ const D=clamp(wh[0]*L+dd,4,L-3); for(const sg of [1,-1]) for(const lat of wh[1]){ trackXZ(D,sg*lat,o); const px=o.px, pz=o.pz, y0=o.py; let fl=0; for(let a=0;a<4;a++){ const h=Math.abs(G(px+Math.cos(a*1.571)*1.8,pz+Math.sin(a*1.571)*1.8)-y0); if(h>fl) fl=h; } if(fl>0.35||!ivFree(px,pz,2.0,1.4)) continue;
        for(let ka=0;ka<6;ka++){ const an=ka*1.0472+0.3, cx=Math.cos(an), cz=Math.sin(an); let worst=-9, bad=false;
          for(let r=3;r<=12;r+=3) for(let lt=-2;lt<=2;lt+=4){ const h=G(px-cx*r-cz*lt,pz-cz*r+cx*lt)-y0; if(h>worst) worst=h; }
          for(const r of [2.0,3.0]){ const h=G(px+cx*r,pz+cz*r)-y0; if(h>0.7||h<-1.2) bad=true; }
          for(const r of [1.2,2.4,3.6,5.6]) if(!ivFree(px+cx*r,pz+cz*r,0.8,1.0)) bad=true; if(!ivFree(px+cx*5.4+cz,pz+cz*5.4-cx,0.8,0.6)||!ivFree(px+cx*5.4-cz,pz+cz*5.4+cx,0.8,0.6)) bad=true;
          const fit=m&&m.stageFit?m.stageFit(world,C,px,pz,cx,cz):0;   /* (r3d-interview.js: clear of the dirt; in a stadium on its floor, the stands well behind him) */
          if(bad||worst>1.6||fit<0) continue; let sc=Math.max(0,worst)*0.5+fl*2+0.45*(1-pref*(cx*sx+cz*sz))+Math.abs(dd)*0.012+fit; if(best&&sc>=best.sc) continue; sc+=m&&m.stageLevel?m.stageLevel(world,px,pz,cx,cz):0; if(!best||sc<best.sc) best={sc:sc,x:px,z:pz,y:y0,cx:cx,cz:cz}; } } } }
    if((!best||best.sc>1.6)&&m&&m.stageAny){ trackXZ(clamp(wh[0]*L,4,L-3),wh[1][0],o); const b2=m.stageAny(world,C,G,o.px,o.pz,sx*pref,sz*pref,ivFree); if(b2&&(!best||b2.sc<best.sc)) best=b2; }   /* (its own place is on a slope: a level one near it) */
    if(!best){ trackXZ(C.L-30,0,o); best={x:o.px,z:o.pz,y:o.py,cx:sx,cz:sz}; }
    stageP[ck]=best; return best; }
  /* Victoria, the woman reporter (r3d-lady-b.js: her figure is made in a worker, or on the page in short pieces): made once and kept for the page; V.interviewWoman(true) lends her to the stage (the stage waits for her the first time), false takes her away.
     (From the white flag on, when the interviews are on and her voice is recorded, she is made in the background (V.setFlag), and once made she steps in at the next cut (V.interviewShot)) */
  const LADY={file:"./r3d-lady-b.js",early:true};
  let ladyObj=null, ladyP=null, ladyWant=false, ladyLite=false;
  const ladyVoice=()=>{ try{ return !!(MX.Interviews&&MX.Interviews.ladyOn&&MX.BoothClips&&MX.BoothClips.has&&MX.Interviews.ladyOn({has:MX.BoothClips.has})); }catch(e){ return false; } };   /* (her questions are asked only once her voice is recorded (interviews.js ladyOn): until then she is not made at all) */
  const ladyMake=early=>{ const tn=QUAL.tierName, lite=tn==="firetv"||tn==="lite"||!!(QUAL.tier&&QUAL.tier.rank===0)||LO; if(ladyObj&&ladyLite!==lite&&!(INTV&&INTV.on)){ if(reporterObj===ladyObj) V.interviewReporter(null); try{ ladyObj.dispose(); }catch(e){} ladyObj=null; ladyP=null; }   /* (both Fire TV steps build her light: the guard can step "firetv" down to "lite"; the picture got cheaper or richer: she is made again) */
    if(!ladyP){ ladyLite=lite; ladyP=import(LADY.file).then(m=>m.createLady({THREE:THREE,lite:lite,early:early===true})).then(o=>{ if(!o){ ladyP=null; return ladyWant?ladyMake():null; } if(V.disposed){ o.dispose(); return null; } ladyObj=o; if(ladyWant&&!(INTV&&INTV.on)) V.interviewReporter(o); return o; },e=>{ try{ console.warn("mxwar: the reporter",e); }catch(x){} return null; }); } return ladyP; };
  V.interview=function(sp){ const k=rs.findIndex(r=>r.seat===sp.seat); if(k<0||!C||!R) return false;
    if(!!sp.lady!==ladyWant) V.interviewWoman(!!sp.lady);
    const go=m=>{ if(!m) return false; if(!INTV) INTV=m.createInterview({THREE:THREE,scene:scene,gy:gyOf,lo:LO,lite:LO||!!(QUAL.tier&&QUAL.tier.lo),q:()=>QUAL.options(LO)}); if(reporterObj) INTV.reporterObj=reporterObj; INTV.peopleObj=mateObj; mateMake();
      const su=((sp.setup|0)%m.SETUP_NAMES.length+m.SETUP_NAMES.length)%m.SETUP_NAMES.length, h0=(sp.seed|0)>>>0, pk=stagePick(m.WHERE_OF(su),h0,m), ext=[]; const ord=[]; for(let i=0;i<N;i++) if(i!==k) ord.push(i); ord.sort((a,b)=>((h0*2654435761+a*40503)>>>0)%9973-((h0*2654435761+b*40503)>>>0)%9973); for(let q=0;q<Math.min(2,ord.length);q++) ext.push({i:ord[q]}); const repI=-1;   /* (the CEO, 2026-12-28, with pictures: a rider never interviews a rider: until the woman reporter steps in he stands alone in the picture) */
     
      const spec=Object.assign({i:k,x:pk.x,z:pk.z,y:pk.y,cx:pk.cx,cz:pk.cz,skin:0,seed:1,id:"x",voice:0,setup:su,ext:ext,rep:repI>=0?{i:repI}:null},sp); { const q=list[k]||{}, c=q.color==="#f2f4f8"?q.accent:q.color; if((spec.cap==null||spec.cap===0xd8ff3d)&&/^#[0-9a-f]{6}$/i.test(c||"")) spec.cap=parseInt(c.slice(1),16); }   /* (the kept race has no colours: the tent, the truck and the shirts of his people wear the colour of his bike, no longer lime green for everybody) */
      if(FLY.on) FLY.stop("interview");   /* (the flight over the place hides the riders while it runs: he would be missing beside her) */
      ivBack(); ivPos=[k].concat(ext.map(e=>e.i),repI>=0?[repI]:[]).map(i=>[i,rs[i]&&rs[i].pos?rs[i].pos.clone():null]); intShot=sp.shot||"close"; intT0=T; intLen=sp.len||20; intLevel=0; intTalk=false; intTone=0; intAsk=0; intKey=""; if(marshal) marshal.grp.visible=false; if(world.ctx&&world.ctx.room){ world.ctx.room.add(spec.x-spec.cx*2.5,spec.z-spec.cz*2.5,9.5); world.ctx.room.add(spec.x+spec.cx*4,spec.z+spec.cz*4,6.5); } INTV.at=[spec.x,spec.z]; INTV.start(spec); INTV.camera(intShot,0); return true; };   /* (the race is over: no marshal waves a yellow flag behind her face) */
    const lw=ladyWant&&!ladyObj?ladyP:null; if(intMod&&!lw) return go(intMod); const my=++ivTok; Promise.all([intMod||import("./r3d-interview.js"),lw]).then(a=>{ intMod=a[0]; if(my===ivTok){ if(ladyWant&&ladyObj) V.interviewReporter(ladyObj); go(a[0]); } },()=>{}); return null; };   /* (skipped before the file was there: the stage is not put up afterwards) */
  V.interviewStop=function(){ ivTok++; if(INTV&&INTV.on){ try{ if(SHOW&&SHOW.on) SHOW.stop("stop"); }catch(e){} INTV.stop(); R.force=-1; } ivBack(); };
  V.interviewSay=function(level,talking,tone,ask,key){ intLevel=level||0; intTalk=!!talking; if(tone!=null) intTone=tone|0; intAsk=ask?1:0; if(key!=null) intKey=String(key); };   /* the booth: 0..1 how loud his voice is, whether he is speaking, how he feels (0 plain 1 glad 2 down 3 telling a move 4 shrug), whether the reporter is asking, the key of what he tells (what his hands do) */
  V.interviewMic=function(his){ if(INTV) INTV.to=his?1:0; };   /* whose mouth the microphone goes to now (never called: it follows the voices) */
  V.interviewLips=function(L){ if(INTV) INTV.lips=L||null; };   /* the sentence that is heard now (lips.js): her lips, his pauses */
  V.interviewShot=function(n){ if(ladyWant&&ladyObj&&reporterObj!==ladyObj) V.interviewReporter(ladyObj); if(INTV&&INTV.on&&INTV.people) INTV.people(); intShot=n==="wide"||n==="set"?"wide":n==="react"?"react":n==="two"?"two":n==="lady"?"lady":"close"; };
  /* the woman reporter (from a file, set by the lead): V.interviewReporter(obj) with obj={root,update?,hand?}; V.interviewLady() says whether she stands there (the two-shot and her close shot exist only then) */
  V.interviewReporter=function(o){ reporterObj=o||null; if(INTV) INTV.reporterObj=reporterObj; };
  V.interviewLady=function(){ return !!(INTV&&INTV.on&&INTV.hasLady&&INTV.hasLady()); };
  V.interviewWoman=function(on){ ladyWant=!!on; if(!on){ if(ladyObj){ ladyObj.root.visible=false; if(reporterObj===ladyObj) V.interviewReporter(null); } return false; }
    ladyMake(); if(ladyObj){ V.interviewReporter(ladyObj); return true; } return null; };
  V.ivDebug=function(){ return INTV; };   /* (the test bench only: the stage itself) */
  /* his mechanic and the team's manager, who stand behind him (r3d-iv-people.js, made in a worker as she is): from the white flag on when the interviews are on, else with the first interview; they step in at the next cut */
  let mateObj=null, mateP=null, mateLite=false;
  function mateMake(early){ const lite=LO||!!(QUAL.tier&&QUAL.tier.lo); import("./r3d-iv-fans.js").then(m=>m.prepareFans({lite:lite})).catch(()=>{}); if(V.disposed) return Promise.resolve(null); if(mateP&&(mateLite===lite||(INTV&&INTV.on))) return mateP; if(mateObj){ try{ mateObj.dispose(); }catch(e){} mateObj=null; if(INTV) INTV.peopleObj=null; } mateLite=lite;
    return mateP=import("./r3d-iv-people.js").then(m=>m.createCrew({THREE:THREE,lite:lite,early:early===true})).then(o=>{ if(!o){ mateP=null; return INTV&&INTV.on?mateMake():null; } if(V.disposed){ o.dispose(); return null; } mateObj=o; if(INTV) INTV.peopleObj=o; return o; },e=>{ try{ console.warn("mxwar: the mechanic",e); }catch(x){} if(INTV) INTV.noPeople=true; return null; }); }
  V.interviewState=function(){ return INTV&&INTV.on?{on:true,i:INTV.i,t:T-intT0,kind:INTV.kind,clip:!!(SHOW&&SHOW.on)}:{on:false}; };
  V.interviewDof=function(){ try{ const I=LOOK.post&&LOOK.post.info?LOOK.post.info():null; return !!(I&&I.dof); }catch(e){ return false; } };
  const aftO=[{x:0,z:0,hx:0,hz:0,th:0,h:0}];
  function storyOf(i,r,c,P,hw0){ if(c.St===null||c.St&&c.St.done||!P.ready||!AFT||!world||!world.props||!world.props.ground) return c.St||null;
    if(c.Sg){ try{ do{ const q=c.Sg.next(); if(q.done){ c.St=q.value||null; c.Sg=null; if(c.St&&world.ctx&&world.ctx.room) for(const o of c.St.room) world.ctx.room.add(o[0],o[1],o[2]); } }while(c.Sg&&T-c.T>c.St.tA-0.4); }catch(e){ c.St=null; c.Sg=null; try{ console.warn("mxwar: after the fall",e); }catch(x){} } return c.St; }
    c.St=null; const key=raceKey(), G=world.props.ground, L=list[r.k]||{}, st=RD.styleOf(L.name), a=RD.digit(st,0);
    try{ c.Sg=AFT.storySteps(P,CR,{h:k=>CR.hash01(key,r.seat,c.lap||lapNo,"after"+k),map:(x,z,o)=>trackXZ(c.D+x,c.lat+z,o),gy:(x,z)=>dirtAt(c,x,z),to:(x,z,o)=>{ dirtAt(c,x,z); o.dd=c.wD-c.D; o.lat=c.wL-c.lat; },free:(x,z)=>G.exact(x,z).in,near:(x,z,q)=>!!(world.props.near&&world.props.near(x,z,q,aftO)),folk:(x,z)=>!!(world.crew&&world.crew.people.some(p=>Math.hypot(p.x0-x,p.z0-z)<1.6)),hw:hw0,lat0:c.lat,out:C.kind==="outdoor",agg:a||4+3*CR.hash01(key,r.seat,0,"nature"),force:V.storyForce||(fgI.has(r.seat)?"push":null),inj:V.injOf?V.injOf(r.seat):null}); c.St=c.Sg.next().value||null; }catch(e){ try{ console.warn("mxwar: after the fall",e); }catch(x){} } return c.St; }
  function fightPose(i,r){   /* number 11: the man drawn from the fight scene's joints, his bike down beside him */
    const J=FGT.joints(i), Bm=FGT.bike(i); if(!J||!Bm){ r.fx=false; return; } const be=BM.elements; for(let k=0;k<16;k++) be[k]=Bm[k]; const bx=be[12], bz=be[14], gy=be[13], th=Math.atan2(be[2],be[0]), hx=J[0], hz=J[2], hgy=J[1]-0.955; r.pos=r.pos||new THREE.Vector3(); r.gy=gy; r.bikeP=(r.bikeP||new THREE.Vector3()).set(bx,gy+0.4,bz);
    poseRider(R,i,BM,{J:J,mud:RST[i].mud,spinF:r.spinF,spinR:r.spinR,hands:handsOfFight(i,J,hgy,FGH)}); shadowAt(R,i*2,bx,gy,bz,th,2.0,1.0,1,0,0,LOOK.blobOp(bx,gy,bz)); shadowAt(R,i*2+1,hx,hgy,hz,th,1.0,0.8,1,0,0,LOOK.blobOp(hx,hgy,hz)); r.pos.set(hx,hgy+1.2,hz); r.th=th; RST[i].visible=true; }
  function crashPose(i,r,tw,dt){
    const c=r.crash; if(!c.ck) pickKind(r,c,{hms:c.hms});
    const side=c.side, t=Math.max(0,T-c.T), out=c.kind==="out", hw0=(r.fr&&r.fr.hw)||4;
    const pk=c.v0.toFixed(2)+"|"+(c.a||0).toFixed(2)+"|"+hw0.toFixed(1)+"|"+c.ck+"|"+side+"|"+c.lat.toFixed(2);
    if(!c.P||c.Pk!==pk){ if(c.kfx==null) c.kfx=0; c.P=fallIn(i,r,c,hw0,dt); c.Pk=pk; c.fxT=c.P.fxT; c.wv=Math.max(0,c.v0)/BIKE.WR; }
    const P=c.P; { let n=Math.max(2,Math.min(8,Math.ceil(dt*75))); if(!P.ready&&fallBud>0&&PIL.on){ const e=Math.min(8,fallBud); fallBud-=e; n+=e; } CR.fallRun(P,t,n); }   /* (somebody comes up behind him: he has to know in a quarter of a second where the man and the bike will lie) */ const St=out?storyOf(i,r,c,P,hw0):null, L=St?St.L:CR.layout(P,out?1e9:c.down,out), S=St?AFT.sampleStory(St,t,BM.elements):CR.sample(P,L,t,BM.elements), q=S.r, bn=CR.bikeAtNow, be=BM.elements, pu=BMP.put(i,c,L,S,be,t,dt);   /* (a few ticks more than the picture needs: the fall is known to its end long before it is over) */
    const bx=be[12], bz=be[14], gy=bn.gy+pu.dy, thB=bn.th, slide=S.b.dd+c.oD, latB=c.lat+S.b.lat+c.oL; c.bD=c.D+slide; c.bL=latB; r.bikeP=(r.bikeP||new THREE.Vector3()).set(bx,gy+0.4,bz); r.pos=r.pos||new THREE.Vector3(); r.gy=gy;
    if(dt>0&&c.wv>0.2){ c.wv*=Math.exp(-dt*(t<P.ts?1.1:2.4)); r.spinF+=c.wv*0.7*dt; r.spinR+=c.wv*dt; }   /* (the wheels run down) */
    if(dt>0){ if(c.px!=null&&t<P.ts+0.6&&VIEW.props&&VIEW.props.hit){ const vx=(bx-c.px)/dt, vz=(bz-c.pz)/dt; if(vx*vx+vz*vz>0.6) VIEW.props.hit(bx,bz,vx,vz,104,0.75); } c.px=bx; c.pz=bz; }   /* (the sliding bike pushes what stands beside the track: r3d-props.js, when it is there) */
    breakStep(i,r,c,P,L,t,dt,out);
    if(q.mode==="ride"){   /* back on the bike where it stands: riding pose (he rides on from here: the hand-off in the motion zone) */
      poseRider(R,i,BM,{stand:0.3,dab:0,lean:bn.roll,crouch:0.2,mud:RST[i].mud,spinF:r.spinF,spinR:r.spinR}); shadowAt(R,i*2,bx,gy,bz,thB,2.1,0.9,1,0,0,LOOK.blobOp(bx,gy,bz)); shadowAt(R,i*2+1,0,-999,0,0,0,0,0);
      r.pos.set(bx,gy+1,bz); r.th=thB; c.rD=c.bD; c.rL=latB; crashState(i,c,t,bx,gy,bz,thB,bx,gy+1,bz); return; }
    if(q.mode==="kick"){   /* brief 100: THE KICK-START: astride the leaning bike, the boot on the lever, the hips rise and drop; the lever and its foot bar are drawn from the same stroke (r3d-bike.js kickCode) */
      if(FX.kickPuff&&c.kfx<3){ const pp=Math.max(0.2,(L.post||0.5)-0.03), tn=c.kfx===0?L.tf:L.tf+(c.kfx===1?0.16:0.34)*pp; if(t>=tn){ const e=be, lx=-0.66, ly=0.80, lz=0.15; FX.kickPuff(e[0]*lx+e[4]*ly+e[8]*lz+e[12],e[1]*lx+e[5]*ly+e[9]*lz+e[13],e[2]*lx+e[6]*ly+e[10]*lz+e[14],e[0],e[2],c.kfx); c.kfx++; } }   /* the exhaust's puffs: the bang and the two blips */
      const kk=KK; kk.sw=q.ksw; kk.ks=q.ks; kk.kf=q.kf; kk.kh=q.kh; kk.kb=q.kb; kk.kfoot=q.kfoot; kk.kseat=q.kseat; kk.kleft=q.kleft; kk.kgl=q.kgl; kk.gy=q.kgy!=null?q.kgy:gy;
      poseRider(R,i,BM,{kk:kk,kc:kickCode(q.ks,q.kf),compR:S.b.kdip*1.3,compF:S.b.kdip*0.5,lean:bn.roll,stand:0,dab:0,crouch:0,mud:RST[i].mud,spinF:r.spinF,spinR:r.spinR}); shadowAt(R,i*2,bx,gy,bz,thB,2.1,0.9,1,0,0,LOOK.blobOp(bx,gy,bz)); shadowAt(R,i*2+1,0,-999,0,0,0,0,0);
      r.pos.set(bx,gy+1,bz); r.th=thB; c.rD=c.bD; c.rL=latB; crashState(i,c,t,bx,gy,bz,thB,bx,gy+1,bz,L,q); return; }
    /* falling, lying, getting up, walking, lifting: his drawn joints (S.J) */
    const J=S.J, hx=J[0], hz=J[2], hgy=J[1]-q.hy, hy=q.hy; c.rD=c.D+q.dd+pu.rD; c.rL=c.lat+q.lat+pu.rL; if(t>P.rest){ dirtAt(c,hx,hz); c.rD=c.wD; c.rL=c.wL; }   /* where the bike and the rider are (the others steer round them; on foot: his place in the world put back onto the road, which may bend between the place where he lay and his bike) */
    if(VIEW.props&&VIEW.props.hit&&P.S.log.length>(c.hitN|0)){ const G8=P.S.log; for(;(c.hitN=c.hitN|0)<G8.length&&G8[c.hitN].t<=t;c.hitN++){ const e=G8[c.hitN]; if(e.part!=="block") continue; const m=trackXZ(c.D+e.x,c.lat+e.z,tmpW2), ct=Math.cos(m.th), sn=Math.sin(m.th); VIEW.props.hit(m.px,m.pz,e.vx*ct-e.vz*sn,e.vx*sn+e.vz*ct,60,0.35); } }   /* (he strikes a block: it is pushed in the moment the picture shows it) */
    // [hook:fx]
    FX.crashStep(c,t,dt,hx,hgy,hz,bx,gy,bz,thB,P.ts);   /* dust where the rider hits the dirt, a trail behind the sliding bike (r3d-fx.js) */
    // [/hook:fx]
    poseRider(R,i,BM,{J:J,mud:RST[i].mud,spinF:r.spinF,spinR:r.spinR,compF:S.b.cmp||0,compR:S.b.cmp||0});   /* (cmp: the springs let out as he goes down, r3d-crash.js sample) */
    shadowAt(R,i*2,bx,gy,bz,thB+S.b.yaw,2.0,1.0,1,0,0,LOOK.blobOp(bx,gy,bz)); shadowAt(R,i*2+1,hx,hgy,hz,thB,1.0,0.8,clamp(1-hy/2,0.3,1),0,0,LOOK.blobOp(hx,hgy,hz));
    r.pos.set(hx,hgy+hy+0.4,hz); r.th=thB; crashState(i,c,t,bx,gy,bz,thB,hx,hgy+hy,hz);
    if(St&&world.crew&&world.crew.aid){ St.now=J; St.hd=Math.atan2(2*(J[3]*J[5]-J[6]*J[4]),1-2*(J[4]*J[4]+J[5]*J[5])); AFT.menOf(St,t,world.crew.aid); }   /* (the marshals and medics who are with him) */
  }

  /* number tags over riders that are small on screen (always the person's and the red plate), at most 7, a constant size on screen */
  const tagV=new THREE.Vector3(), tagP=new THREE.Vector3();
  function tags(){
    if(!R) return;
    cam.updateMatrixWorld();
    const show2=[], camP=cam.position, th=Math.tan(cam.fov*PI/360)*2, px=tv()?clamp(Math.round((GL.innerHeight||1080)/36),15,30):24;   /* TV tags scale with the screen like its text */
    const rpl=CAMS.replaying()||FLY.on||ivOn();   /* (nor in the flight before the race, nor in an interview: the tester saw a "67" over a head behind him) brief 72: no number tags in a replay (they would sit over the live riders, not the replayed ones) */
    rs.forEach((r,i)=>{ if(rpl||(r.gone&&!r.crash)||!r.pos){ tagAt(R,i,null,0); return; } show2.push([camP.distanceTo(r.pos),i]); });
    const max=3, mine=new Set(meSeats.concat(redSeat>=0?[redSeat]:[]));
    show2.sort((a,b)=>(mine.has(b[1])-mine.has(a[1]))||a[0]-b[0]);   /* the person's and the red plate first, then the nearest */
    let k=0; const placed=[], pw=px*1.6*0.9, ph=px*1.05;   /* tags never touch (no stacks of plates over a pack) */
    show2.forEach(([d,i])=>{
      const r=rs[i], view=d*th, riderPx=2.0/view*H, small=riderPx<95;
      const vis=k<max&&small&&d>6&&!(mode==="gate"&&!mine.has(i));
      if(vis){ const size=view*(px*(mine.has(i)?1.12:1))/H; tagV.copy(r.pos); tagV.y+=0.9+size*0.55;
        /* never a pile of tags: one that would overlap a tag already shown is left out */
        tagP.copy(tagV).project(cam); const sx=(tagP.x*0.5+0.5)*W, sy=(0.5-tagP.y*0.5)*H;
        if(tagP.z>1||sx<pw*0.55||sx>W-pw*0.55||sy<ph*0.6||sy>H-ph*0.6||placed.some(p=>Math.abs(p[0]-sx)<pw&&Math.abs(p[1]-sy)<ph)){ tagAt(R,i,null,0); return; }   /* never cut by the screen's edge, never a pile */
        placed.push([sx,sy]); tagAt(R,i,tagV,size*1.6); k++; } else tagAt(R,i,null,0);
    });
    R.M.tag.instanceMatrix.needsUpdate=true;
  }
  V.screenPts=function(){ const o=[]; if(!R||!cam) return o; cam.updateMatrixWorld(); rs.forEach(r=>{ if(r.gone||!r.pos) return; tagP.copy(r.pos); tagP.y+=0.8; tagP.project(cam); if(tagP.z<1) o.push([r.seat,tagP.x*0.5+0.5,0.5-tagP.y*0.5]); }); return o; };   /* package 14: where the riders are on the screen (0..1), for the boxes that must not cover them */

  /* ---------------- tests and tools ---------------- */
  V.state=function(){ const shot=CAMS.shot, shotLog=CAMS.shotLog; return {mode:mode,lap:lapNo,len:lenLaps,T:+T.toFixed(2),lapT:C?+(T-lapStartT(lapNo)).toFixed(1):0,finished:finished,shot:shot?{type:shot.type,t:+shot.t.toFixed(2),subj:shot.subj,why:shot.why||""}:null,shots:shotLog.slice(),
    yellow:yellow?{lap:yellow.lap,s:+yellow.s.toFixed(0)}:null,riders:rs.map(r=>({s:r.seat,D:+r.D.toFixed(1),ls:+(r.s||0).toFixed(1),g:+r.g.toFixed(2),v:+(r.v||0).toFixed(1),lat:+r.lat.toFixed(2),air:!!r.air,stand:+r.stand.toFixed(2),crash:r.crash?r.crash.kind:null,ct:r.crash?+(T-r.crash.T).toFixed(2):null,plan:r.crashPlan?r.crashPlan.kind:null,gone:r.gone})),
    course:V.courseInfo,running:running,flag:flag,lo:LO}; };
  V.posAll=function(){ const a=[+T.toFixed(3)]; rs.forEach(r=>{ const p=r.pos; a.push(p?+p.x.toFixed(3):null,p?+p.y.toFixed(3):null,p?+p.z.toFixed(3):null); }); return a; };   /* (brief 72, the tests: every rider's position at the view's clock) */
  V.order=function(){ return rs.filter(r=>!r.gone).slice().sort((a,b)=>b.D-a.D).map(r=>r.seat); };
  V.stats=function(){ const ft=stats.ft.slice().sort((a,b)=>a-b); return {calls:stats.calls,tris:stats.tris,jsMs:+stats.ms.toFixed(2),jsMsMax:+stats.msMax.toFixed(2),fps:+stats.fps.toFixed(1),frameMs50:ft.length?+ft[Math.floor(ft.length/2)].toFixed(1):0,frameMs90:ft.length?+ft[Math.floor(ft.length*0.9)].toFixed(1):0,pr:+QUAL.pr.toFixed(2),prCap:+QUAL.prCap.toFixed(2),prDrops:QUAL.stats.prDrops,W:W,H:H,geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures,frames:stats.frames}; };
  /* brief 99 (tests): V.probe(true, px) starts counting, per drawn frame, the riders in view taller than px (a thin rider, 1.8 m with the bike) and the far bikes taller than px (1.3 m); V.probe() reads it, V.probe(false) stops */
  V.probe=function(on,px){ if(!R) return null; if(on===true) R.probe={px:px||110,frames:0,thinN:0,farN:0,bigN:0,thinF:0,farF:0,anyF:0,hist:new Array(13).fill(0),fd:[]}; else if(on===false) R.probe=null; return R.probe?JSON.parse(JSON.stringify(R.probe)):null; };
  V.lapTime=function(){ return C?C.Tlap:0; };
  /* tests: move the clock (T) to where the subject meets a section, and hold a named shot there */
  V.shot=function(name,o){
    o=o||{}; if(!C) return null;
    const j=o.subj!=null?o.subj:leaderIdx(); if(j<0) return null;
    const n=Math.max(2,o.lap||lapNo); mode="race";
    const r=rs[j];
    let s, type=name, cam=null;
    if(name==="whoops"||name==="jump"||name==="rhythm"||name==="sand"){ const feat=C.feats.filter(f=>f.k===(name==="jump"?"jump":name)).sort((a,b)=>(b.big?1:0)-(a.big?1:0))[0]; if(!feat) return null; s=(feat.lip!=null?feat.lip:feat.from)-(o.ahead!=null?o.ahead:8); cam=CAMS.featCam(feat); if(name!=="whoops"&&name!=="jump") type="track"; }
    else if(name==="line"){ s=C.L-(o.ahead!=null?o.ahead:14); cam=CAMS.lineCam(); }
    else { s=o.s!=null?o.s:C.L*0.3; if(name==="track") cam=CAMS.trackCam(s+12,2.6); }
    const D=MX.Course.lapStartD(C,n)+s; T=MX.Course.tOfD(C,D)+r.g; lapNo=n; rs.forEach(x=>x.init=false);
    CAMS.setShot({type:type,subj:j,pri:99,min:1e9,max:1e9,cam:cam,why:"test"});
    renderOnce(); return {type:type,T:+T.toFixed(1),subj:j};
  };
  V.release=function(){ const shot=CAMS.shot; if(shot){ shot.pri=1; shot.min=0.5; shot.max=1; } };
  /* tests: move the race on by sec seconds in 1/60 s steps (the director and the camera run as in the game), then draw one frame */
  V.advance=function(sec,noDraw){ if(!C) return null; const n=Math.max(1,Math.round(sec*60)); for(let k=0;k<n;k++) step(sec/n); if(!noDraw) render(); return V.state(); };
  /* tests: run the race for sec seconds without drawing and report the lowest the camera came to the dirt (and where) */
  V.sweep=function(sec){ const shotLog=CAMS.shotLog, dirtTop=CAMS.dirtTop; if(!C) return null; let lo=1e9, at=null; const n=Math.max(1,Math.round(sec*30)); for(let k=0;k<n;k++){ step(sec/n); const p=cam.position, a=p.y-Math.max(dirtTop(p.x,p.z),-50); if(a<lo){ lo=a; at={shot:CAMS.shot?CAMS.shot.type+(CAMS.shot.why?":"+CAMS.shot.why:""):"",x:+p.x.toFixed(1),z:+p.z.toFixed(1),T:+T.toFixed(1)}; } } return {lowest:+lo.toFixed(2),at:at,shots:shotLog.slice()}; };
  /* test hook: where seat k is on screen (NDC -1..1; in = inside the frame) and how far from the camera; the marshal too */
  V.proj=function(k){ const i=rs.findIndex(r=>r.seat===k); if(i<0||!rs[i].pos) return null; cam.updateMatrixWorld(); const d=cam.position.distanceTo(rs[i].pos), p=rs[i].pos.clone().project(cam);
    let m=null; if(marshal&&marshal.grp.visible){ const q=marshal.grp.position.clone(); q.y+=1.4; const mp=q.project(cam); m={x:+mp.x.toFixed(2),y:+mp.y.toFixed(2),in:Math.abs(mp.x)<1&&Math.abs(mp.y)<1&&mp.z<1}; }
    return {x:+p.x.toFixed(2),y:+p.y.toFixed(2),in:Math.abs(p.x)<1&&Math.abs(p.y)<1&&p.z<1,d:+d.toFixed(1),marshal:m}; };
  V.renderNow=renderOnce;
  /* tests: where the camera is, how far above the dirt under it, the shadows */
  V.camInfo=function(){ const p=cam.position, shot=CAMS.shot, dirtTop=CAMS.dirtTop; return {x:+p.x.toFixed(1),y:+p.y.toFixed(2),z:+p.z.toFixed(1),aboveDirt:+(p.y-Math.max(dirtTop(p.x,p.z),-50)).toFixed(2),fov:+cam.fov.toFixed(1),shot:shot?shot.type+(shot.why?":"+shot.why:""):"",shadows:LOOK.shadows,shHalf:LOOK.shHalf,weakGPU:QUAL.weakGPU}; };
  V.setShadows=function(on){ LOOK.setShadows(on); };
  V.hold30=on=>{ QUAL.hold30=!!on; }; V.nudge=(d,why)=>QUAL.nudge(d,why); V.phoneDraw=(on,o)=>{ const r=QUAL.phoneDraw(on,o); driveLook(); return r; };   /* number 33: this view draws for a TV: the phone's cuts, a picture of a fixed width */ V.fixPR=function(p){ QUAL.fix(p,W,H); };
  // [hook:perf]
  /* THE QUALITY TIERS (r3d-quality.js, CONTRACT.md section 3 and 9.4): V.qualityNames() -> ["firetv","balanced","high","ultra"]; V.setQuality(name) (also "auto", and the old names stick / low / medium) applies the
     run-time flags at once (render scale, shadows, the ladder) and rebuilds the world when the tier's build flags differ and no race is running; V.quality() = what was chosen and why;
     V.bench({seconds}) / V.benchResult(): the in-game benchmark (?bench=1 starts it by itself). The capture harness (demo.js, perf.js, shots.js) calls V.setQuality(name) right after V.setRace. */
  V.qualityNames=()=>QUAL.names();
  V.qualityLabel=name=>QUAL.label(name);
  V.quality=()=>{ const q=QUAL.summary(); try{ const f=LOOK.flags||{}; q.dof=!!f.dof; q.motionBlur=(f.motionBlur||0)>0; q.grain=(f.grain||0)>0; q.upStatus=QUAL.up&&QUAL.up.ok?QUAL.up.status():{up:"off",upMs:0,why:q.upWhy}; }catch(e){} return q; };   /* (N3: what the audit and the tests read: the sharp pass (on | light | off), its cost, whether depth of field, motion blur and grain are on) */
  V.setQuality=function(name){
    const was=QUAL.tierName, r=QUAL.set(name);
    let rebuilt=false;
    if(lastRace&&QUAL.buildKey(LO)!==builtTier&&(mode==="gate"||mode==="idle")){ V.setRace(lastRace); rebuilt=true; }   /* the build flags changed and nothing is racing: build the new world now (a race in progress keeps its world until the next setRace) */
    return {tier:QUAL.tierName,label:QUAL.label(QUAL.tierName),was:was,changed:r.changed,rebuilt:rebuilt,pendingRebuild:QUAL.buildKey(LO)!==builtTier};
  };
  /* THE WARM-UP (r3d-perf-warm.js, milestone 2): every program the tier's ladder can reach (real shadows on / off, the frame into the post chain or to the screen, the crowd's animation on / off,
     the post chain's depth of field and bloom on / off, the shadow pass, the hidden objects) is compiled while the gate shows, and the post chain's pass programs are kept alive so a ladder step
     compiles nothing. V.warm() -> Promise of the report (one slice per task: game.js calls it right after setRace), V.warmSync() -> the report (tools; the capture page warms inside setRace). */
  function warmCtx(){
    const P=QUAL.warmPlan(), base=(LOOK.tiers&&LOOK.tiers[LOOK.tier])||null, g=raceGen, u=a=>a.filter((x,i)=>a.indexOf(x)===i);
    const lookSet=lv=>Object.assign({post:(lv.post.on&&base)?base.post:"off",dof:!!(base&&lv.post.dof&&base.dof),bloom:(lv.post.bloom&&base)?base.bloom*(lv.post.bloomScale<1?0.6:1):0},QUAL.phone&&lv.pieces&&base?{phone:true,motionBlur:lv.pieces.mb?base.motionBlur:0,haze:lv.pieces.shafts?base.haze:0,ao:lv.pieces.ao?base.ao:0,bloomDiv:lv.post.bloomScale<1?Math.max(4,base.bloomDiv||4):(base.bloomDiv||2)}:null);   /* (number 33: the phone's pieces change the post chain: every state its ladder can reach is compiled at the gate) */   /* = driveLive() */
    const sets=[], keys=[]; P.lives.forEach(lv=>{ const f=lookSet(lv), k=JSON.stringify(f); if(f.post!=="off"&&keys.indexOf(k)<0){ keys.push(k); sets.push(f); } });
    const wf=world&&world.frame;
    return {scene:scene,cam:cam,look:LOOK,setShadows:on=>LOOK.setShadows(on),shadowsOn:()=>LOOK.shadows,shadowStates:u(P.shadows.map(x=>!!x&&!LO)),
      targetStates:u(P.lives.map(lv=>lookSet(lv).post!=="off")),
      crowd:(wf&&P.crowd.length>1)?(on=>{ QUAL.live.crowdAnim=on; wf(0,now()/1000,cam,null,null,null,null); }):null, crowdNow:QUAL.live.crowdAnim, crowdStates:P.crowd,
      postSets:sets, applyFlags:f=>{ if(LOOK.setFlags) LOOK.setFlags(f); }, restoreFlags:()=>driveLive(), alive:()=>g===raceGen&&!V.lost};
  }
  V.warm=()=>{ try{ if(!R||!C||V.lost){ if(drawHold) releaseHold(); return Promise.resolve(false); } warmPending=false;
      const g=raceGen, p=QUAL.warm(warmCtx(),true).then(r=>{ try{ upTest(g); }catch(e){} return r; });
      if(drawHold){ warmHold=p; const done=()=>{ if(warmHold===p) warmHold=null; if(g===raceGen&&drawHold) releaseHold(); }; p.then(done,done); setTimeout(done,20000); }   /* (the warm hold ends with the warm; 20 s at most) */
      return p; }catch(e){ if(drawHold) releaseHold(); return Promise.resolve(false); } };
  /* THE PASS'S SELF-TEST (r3d-upscale.js): once per GPU and version, behind the loading screen, when a race is at its gate (never in one that goes on) */
  function upTest(g){ const u=QUAL.up; if(!u||!u.ok||u.forced||u.fromStore||u.tested||!u.tierOK||g!==raceGen||V.lost||mode!=="gate"||!(W>0)) return; u.selfTest(scene,cam); }
  V.warming=()=>!!(drawHold&&warmHold);   /* the game: true while the new race waits for its shaders (show "lining up", the drop waits by itself) */
  V.warmSync=()=>{ if(!R||!C||V.lost) return null; warmPending=false; return QUAL.warm(warmCtx(),false); };
  V.bench=o=>QUAL.bench.start(o);
  V.benchResult=()=>QUAL.bench.result;
  V.perfRaces=()=>QUAL.bench.races();   /* how the last races really ran on this device (the passive record in r3d-perf-bench.js: no page to open, nothing on screen) */
  /* (milestone 2 merge) the 2D track as the automatic fallback for a device too slow for 3D: V.tooSlow() -> null | {why, ms, w, h, pr} once the FIRE TV tier has sat at its floor with frames
     still too long for 10 s (r3d-quality.js); hooks.slow(info) is called once then (after the frame). The game decides (the next race in 2D); this view keeps drawing the race it is in. */
  V.tooSlow=()=>QUAL.tooSlow||null;
  QUAL.onChange((what,info)=>{ if(what==="slow"&&hooks.slow) setTimeout(()=>{ try{ hooks.slow(info); }catch(e){} },0); });
  /* The look (r3d-look.js) may have its own tier table (high / medium / low / stick): our tier drives it, and the ladder's cuts (post chain, bloom, depth of field) are forwarded as flags it understands.
     Guarded: a look without setTier / setFlags is left alone (the base look). The post flags of a tier are the MOST it may draw; the ladder only switches them off. */
  const LOOKTIER={lite:()=>QUAL.dev.tv?"stick":"low",firetv:()=>QUAL.dev.tv?"stick":"low",balanced:()=>"medium",high:()=>((QUAL.dev.mobile||QUAL.dev.tv)&&!QUAL.phone)?"medium":"high",ultra:()=>"ultra"};
  /* number 33: the phone's pieces: made for the world that is on screen, switched by the ladder's live flags, the crumbs follow the lens */
  let PG=null, PGw=null;
  function phonePieces(){ const p=QUAL.live.pieces, T=QUAL.tier; if(LO||!T.pieces||!(p.crumbs>0||p.casters)||!world||!C){ if(PG){ PG.dispose(); PG=null; PGw=null; } return; }
    if(PGw!==world){ if(PG) PG.dispose(); try{ PG=createPhoneGfx({scene:scene,world:world,C:C,Course:MX.Course,look:look}); PGw=world; PG.apply(p); }catch(e){ PG=null; PGw=world; } } if(PG) PG.frame(cam); }
  V.pieces=()=>({live:QUAL.live.pieces,cost:PG?PG.cost():null});
  function driveLook(){ if(LOOK.setTier&&LOOK.tiers){ try{ const nm=LOOKTIER[LO?"firetv":QUAL.tierName](); LOOK.setTier(nm); driveLive(); }catch(e){} } }
  function driveLive(){
    if(!LOOK.setFlags||!LOOK.tiers) return;
    try{ const base=LOOK.tiers[LOOK.tier], lv=QUAL.live; if(!base) return;
      LOOK.setFlags(Object.assign({post:lv.post.on?base.post:"off",dof:!!(lv.post.dof&&base.dof),bloom:lv.post.bloom?base.bloom*(lv.post.bloomScale<1?0.6:1):0},
        QUAL.phone&&lv.pieces?{phone:true,softShadow:!!QUAL.tier.pieces,half:true,bloomDiv:lv.post.bloomScale<1?Math.max(4,base.bloomDiv||4):(base.bloomDiv||2),motionBlur:lv.pieces.mb?base.motionBlur:0,ao:lv.pieces.ao?base.ao:0,haze:lv.pieces.shafts?base.haze:0,shadowRes:lv.pieces.shsize||base.shadowRes}:null)); if(PG) PG.apply(lv.pieces); }catch(e){}
  }
  QUAL.onChange((what)=>{ if(what==="tier") driveLook(); else if(what==="rung") driveLive(); else if(what==="owed") setTimeout(softStep,0); });
  /* (release 144) A STEP DOWN TO ANOTHER LOOK, BESIDE THE RUNNING PICTURE (r3d-quality.js Q.stepDown): the lower look is set, every program it needs is asked for (the driver compiles them in parallel)
     and the old look is back before anything is drawn; the picture goes on in it until all of them are ready, then it changes over in one ordinary frame. Not ready in 90 s, or a new race
     meanwhile: the next race pays the step with its new world. */
  QUAL.keepsLook=id=>LO||LOOKTIER[id]()===LOOKTIER[QUAL.tierName]()&&!!QUAL.TIERS[id].shadow.real===!!QUAL.TIERS[QUAL.tierName].shadow.real;
  V.softStep=null;
  function softStep(){
    const o=QUAL.owed, g=raceGen; if(!o||V.lost||V.disposed||!C||!world) return;
    const t0=now(), sh0=LOOK.shadows, inf=V.softStep={to:o.to,ms:0,programs:0,done:false};
    try{ const n0=renderer.info.programs.length; if(sh0&&!QUAL.TIERS[o.to].shadow.real) LOOK.setShadows(false); LOOK.setTier(LOOKTIER[o.to]());
      const rt=renderer.getRenderTarget(); renderer.setRenderTarget(null); try{ renderer.compile(scene,cam); } finally { renderer.setRenderTarget(rt); } inf.programs=renderer.info.programs.length-n0; }catch(e){ inf.error=String(e&&e.message||e); }
    try{ if(LOOK.shadows!==sh0) LOOK.setShadows(sh0); driveLook(); }catch(e){}
    inf.askMs=Math.round(now()-t0);
    const poll=()=>{ if(QUAL.owed!==o||g!==raceGen||V.lost||V.disposed) return; inf.ms=Math.round(now()-t0);
      let left=0; const ps=renderer.info.programs||[]; for(let i=0;i<ps.length;i++){ try{ if(ps[i].isReady&&!ps[i].isReady()) left++; }catch(e){} } inf.left=left;
      if(left){ if(inf.ms<90000) setTimeout(poll,120); return; }
      inf.done=true; QUAL.payOwed(); };
    setTimeout(poll,120);
  }
  QUAL.bindLook(LOOK); driveLook();
  QUAL.attach({V:V,cam:cam,mode:()=>mode,T:()=>T,W:()=>W,H:()=>H,count:()=>N,lodList:()=>RST});
  // [/hook:perf]
  // [hook:live]
  /* THE LIVE GAME'S RACE ENTRY (mxlive 2026-10-19; measured on the real game page: BG_audit/sprint/mxlive/fix). What still blocked the page after the warm hold, and the fix:
     1. THE WORLD IN STEPS. V.prepareWorld(o) -> Promise: the world of the race o (the course, the surroundings, the stadium, the track's dirt and meshes: 1.5-3 s of work here)
        is built over several tasks (soilWarmSteps, buildWorldSteps / addTrackSteps / trackMeshSteps: generators, one step a task) while the old world stays whole and nothing draws; the
        last step puts it in place. The game calls it before V.setRace(o), which then finds the world built (the same key) and makes the riders only. It mirrors setRace's
        world block (the key, Course.build with the round's lap time, buildWorld, the grid, LOOK.apply, the flaggers): KEEP THEM IN STEP when that block changes upstream.
     2. FIRST USE WHILE NOTHING DRAWS. three.js asks the driver about a program (its info log, its uniform and attribute tables: synchronous round trips to the GPU process)
        the first time it DRAWS with it. Inside a frame each call waits behind every draw already queued: the first frames of a race first-used about 47 programs and blocked
        the page 3-5 s (ANGLE / D3D11 here), and a ladder step (real shadows off, a new size) that first-uses programs the warm had only compiled stalled 1-2 s. Once the
        warm's parallel compiles are ready, every program is first-used NOW, a few per task, while the warm hold draws nothing (QUAL.warm is wrapped: the hold ends after it).
     3. AN ENVIRONMENT MAP TO PREFILTER (the bike's painted night stadium, an equirectangular canvas, on the BALANCED tier) is converted the first time a material using it is
        compiled, with a program compiled and drawn on the spot: inside the warm's compile it waited 1.6-1.8 s for the GPU process (busy with the parallel compiles just
        sent). Those objects are compiled first, in a task of their own.
     4. 2D CANVASES READ BACK. The view paints its once-a-page atlases (the crowd, the liveries, the mud) on 2D canvases and reads them back (getImageData): a GPU canvas reads
        back through the GPU process, 0.4-0.6 s each here. Until the first race is built, a 2D canvas made while the view builds is a CPU canvas (willReadFrequently). */
  {
    const HC=GL.HTMLCanvasElement&&GL.HTMLCanvasElement.prototype;
    MEM.patchGetContext(GL);   /* (r3d-mem.js: made at module level; made in here, the patch kept this very view alive for the page's life) */
    const building=fn=>{ GL.__mxWRF=(GL.__mxWRF|0)+1; try{ return fn(); } finally { GL.__mxWRF=Math.max(0,(GL.__mxWRF|0)-1); } };
    let prepTok=0, gap=false, BWS=null, SWS=null, PM=null, WB=null, inflight=null, sizeOK=0;
    try{ import("./r3d-world.js").then(m=>{ BWS=m&&m.buildWorldSteps||null; },()=>{}); import("./r3d-track.js").then(m=>{ SWS=m&&m.soilWarmSteps||null; PM=m&&m.padMaps||null; },()=>{}); import("./r3d-bike.js").then(m=>{ WB=m&&m.warmBike||null; },()=>{}); }catch(e){}
    const setRace0=V.setRace, resize0=V.resize;
    V.setRace=function(){ prepTok++; inflight=null; gap=false; const r=building(()=>setRace0.apply(V,arguments)); GL.__mxWRFdone=true; return r; };   /* (a setRace cancels a world still being prepared) */
    /* V.resize: between the world's last step and setRace the old riders are gone (setRace resizes); and the SAME size re-allocates nothing: the game lays its page out
       after every lap (layoutArena), and a canvas given its own size again re-allocates its drawing buffer, which waits for the GPU (0.9-1.2 s here while the warm compiles) */
    V.resize=function(){
      if(gap) return;
      const w=Math.max(1,Math.round(host.clientWidth)), h=Math.max(1,Math.round(host.clientHeight));
      if(w===W&&h===H&&!warmPending&&C&&!V.lost){ CAMS.snap(); renderOnce(); return; }
      sizeOK++; try{ return resize0.apply(V,arguments); } finally { sizeOK--; }   /* (the view's own resize sets its size at once: 6 below) */
    };
    /* V.worldKey(o): the key of the world race o needs (setRace's key); V.prepareWorld(o) for a world already built or being built is that build (no new one) */
    const keyOf=o=>{ const lo=motion()!=="full", pick=pickOf(o,1); return {lo:lo,pick:pick,key:pick.layout.id+"|"+(pick.look.around)+(pick.look.vk||"")+moodKey(pick.look)+"|"+(lo?"lo":"hi")+"|"+QUAL.buildKey(lo)+rutKey(o)+eraKey(o)}; };   /* (= setRace's key) */
    V.worldKey=o=>{ try{ return keyOf(o).key; }catch(e){ return null; } };
    V.worldReady=o=>{ try{ return !QUAL.owed&&keyOf(o).key===worldKey; }catch(e){ return false; } };   /* (a step down is owed: that world is to be built for the lower tier) */
    /* the canvas at the race's size AHEAD, in a task of its own (V.prepareWorld's last step): a new drawing buffer took 0.8 s inside setRace's V.resize on the TV here (setRace's
       own resize then finds the size made: nothing to re-allocate). As V.resize does it (the ladder's ratio for this size); a hidden page (the season screen: no size) waits for setRace */
    const sizeAhead=()=>{ const w=Math.max(1,Math.round(host.clientWidth)), h=Math.max(1,Math.round(host.clientHeight)); if(w<8||h<8||V.lost) return false;
      const pr=QUAL.resize(w,h,W,H,LO); if(w===W&&h===H&&Math.abs(renderer.getPixelRatio()-pr)<1e-4) return false;
      W=w; H=h; sizeOK++; try{ renderer.setPixelRatio(pr); renderer.setSize(W,H,false); } finally { sizeOK--; } cv.style.width=W+"px"; cv.style.height=H+"px"; LOOK.resize(W,H,pr); cam.aspect=W/H; cam.updateProjectionMatrix(); return true; };
    V.prepareWorld=function(o){
      try{ if(o&&inflight&&inflight.key===keyOf(o).key) return inflight.p; }catch(e){}
      const tok=++prepTok; let me=null;
      const p=new Promise(res0=>{
        const res=v=>{ if(inflight===me) inflight=null; res0(v); };
        try{
          if(!o||V.lost){ res(false); return; }
          const lo=motion()!=="full"; if(lo!==LO){ LO=lo; worldKey=""; LOOK.setShadows(QUAL.shadowsWanted(LO)); if(typeof driveLook==="function") driveLook(); }   /* (as setRace) */
          QUAL.payOwed();   /* (the step down that waited: this world is built for the lower tier; nothing is drawn until it stands) */
          const K=keyOf(o), pick=K.pick, key=K.key;
          if(key===worldKey){ setTimeout(()=>{ try{ if(tok===prepTok) sizeAhead(); }catch(e){} res(true); },0); return; }   /* (the world is there: the canvas size only, in a task of its own) */
          me={key:key,p:null}; inflight=me;
          castStop("world"); raceGen++; drawHold=holdWanted(); warmHold=null;   /* nothing draws while the world is replaced (a warm in flight for the old race stops) */
          if(!running||!want) letGo();   /* (2026-12-27) the old race goes BEFORE the new one is built, not after: two worlds at once were the page's highest point */
          const q=QUAL.options(LO), alive=()=>tok===prepTok&&!V.lost&&!V.disposed;
          crispBegin(q,renderer);   /* (r3d-crisp.js: the lettering pictures are drawn for this tier) */
          let C2=null, it=null, w2=null, n=0, sit=SWS?SWS(q):null, wb=false, wp=false;   /* (first the soil tiles the world needs: once a page, in steps) */
          const fail=e=>{ try{ console.warn("mxwar 3D: prepareWorld",e); }catch(x){} res(false); };   /* (setRace then builds it the old way) */
          const commit=()=>{
            if(R){ disposeTree(R.grp,true); scene.remove(R.grp); R=null; }   /* the old race's riders, particles and gate go with the old world (setRace makes new ones) */
            if(FX){ if(FX.dispose) FX.dispose(); disposeTree(FX.group,true); scene.remove(FX.group); FX=null; }
            if(world){ disposeTree(world.root,true); scene.remove(world.root); } gate=null;   /* (the new world is built already and uses the same picture files: they stay) */
            C=C2; look=pick.look; world=w2; worldKey=key; gap=true;
            scene.add(world.root); builtTier=QUAL.buildKey(LO); QUAL.fitTextures(world.root);
            CAMS.buildGrid();
            LOOK.apply(C,look,world,{lo:LO,tv:tv(),deferEnv:drawHold});
            const flo=!!QUAL.options(LO).lo;
            flagger=flaggerBuild(flagT("white"),{lo:flo}); flagger.grp.position.copy(world.fin.flagAt).add(v3.set(0,-0.02,0)); flagger.grp.rotation.y=-world.fin.th+(world.fin.side>0?PI:0); world.root.add(flagger.grp);
            marshal=flaggerBuild(flagT("yellow"),{marshal:true,lo:flo}); marshal.grp.visible=false; world.root.add(marshal.grp);
          };
          const step=()=>{
            if(!alive()){ res(false); return; }
            let done=false;
            try{
              building(()=>{
                if(sit){ const r=sit.next(); if(r.done) sit=null; return; }
                if(!wb){ wb=true; if(WB) WB(q.lo); return; }   /* the bike's once-a-page textures (r3d-bike.js warmBike: setRace's riders then skip them) */
                if(!wp){ wp=true; if(PM) PM(pick.look.soil||"stadium-dirt"); return; }   /* the gate pad's maps for this soil (r3d-track.js padMaps, once a soil: as gateBuild) */
                if(!C2){ C2=courseOf(pick.layout,o.lapT); if(o.lapT>0&&Math.abs(C2.Tlap/o.lapT-1)>0.04){ const want=clamp(o.lapT,C2.Tlap*FIT_LO,C2.Tlap*FIT_HI); C2=courseOf(Object.assign({},pick.layout,{vavg:C2.L/want}),o.lapT); } return; }
                if(!w2){ if(!it&&BWS) it=BWS(C2,pick.look,q); if(it){ const r=it.next(); if(r.done) w2=r.value; } else w2=buildWorld(C2,pick.look,q); return; }
                commit(); done=true;
              });
            }catch(e){ fail(e); return; }
            n++;
            if(done){ V.prepared={key:key,steps:n}; setTimeout(()=>{ try{ if(alive()) sizeAhead(); }catch(e){} res(true); },0); return; }   /* (then the canvas size, in a task of its own) */
            setTimeout(step,0);
          };
          setTimeout(step,0);
        }catch(e){ try{ console.warn("mxwar 3D: prepareWorld",e); }catch(x){} res(false); }
      });
      if(me) me.p=p;
      return p;
    };
    const used=new WeakSet();
    /* first-use every ready program until `until` (ms of now()): 0 = all done, 1 = out of time (more ready ones left), 2 = only programs still compiling left */
    const firstUse=until=>{ const ps=(renderer.info&&renderer.info.programs)||[], gl=renderer.getContext(); let wait=false;
      for(const p of ps){ if(!p||used.has(p)) continue; let ok=true; try{ ok=!p.isReady||p.isReady(); }catch(e){ ok=true; } if(!ok){ wait=true; continue; }
        if(now()>until) return 1;
        /* a program that did not link is left alone: the warm compiles some variants no frame ever draws (renderer.compile() takes every object, the shadow
           proxies' colour programs too); three.js reports one only if a frame really draws with it, as before */
        let linked=true; try{ linked=gl.getProgramParameter(p.program,gl.LINK_STATUS)!==false; }catch(e){ linked=true; }
        if(linked) try{ p.getUniforms(); p.getAttributes(); }catch(e){}
        used.add(p); }
      return wait?2:0; };
    const preEnv=(ctx)=>{ const sc=ctx&&ctx.scene, cm=ctx&&ctx.cam; if(!sc||!cm) return 0; const objs=[];
      sc.traverse(o=>{ const ms=o.material?(Array.isArray(o.material)?o.material:[o.material]):[]; if(ms.some(m=>m&&m.isMeshStandardMaterial&&m.envMap&&m.envMap.isTexture&&m.envMap.mapping!==THREE.CubeUVReflectionMapping)) objs.push(o); });
      objs.forEach(o=>{ try{ renderer.compile(o,cm,sc); }catch(e){} }); return objs.length; };
    /* 5. EVERY PROGRAM READY BEFORE ANY DRAW. The warm (r3d-perf-warm.js) compiles in parallel and waits at most 15 s, then DRAWS (one shadow draw, the post chain's passes):
       on a GPU still compiling (a slow one, or one shared with other work) those draws waited synchronously for every program still in the queue (a 10-51 s task here).
       So every state the ladder can reach is compiled first (the current one, then the rest: as the warm's compileStates) and the warm starts once they are all ready
       (polled, the page live): it then finds them compiled and ready, and its draws are quick. The hold waits for them up to WARM_MAX (V.warm below, as the view's
       own with a longer cap than its 20 s: on a GPU shared with other work the compiles took 18-50 s here, and a hold ended early made the first frame wait for
       them synchronously: one 5.6 s task). Past WARM_MAX the hold goes on only while programs are still compiling (polled; the page stays live: on a GPU shared
       with other work here the compiles took over 60 s once, and a hold ended at 30 s made the first frame wait 31.7 s for them), WARM_HARD at the most. */
    let tgt=null;
    const uniq=a=>a.filter((x,i)=>a.indexOf(x)===i);
    const compileAs=(sc,cm,into)=>{ const prev=renderer.getRenderTarget(); if(into&&!tgt) tgt=new THREE.WebGLRenderTarget(16,16,{type:THREE.HalfFloatType,depthBuffer:true,stencilBuffer:false,generateMipmaps:false}); renderer.setRenderTarget(into?tgt:null); try{ renderer.compile(sc,cm); } finally { renderer.setRenderTarget(prev); } };
    const compileNow=ctx=>{ const tg0=!!(ctx.look&&ctx.look.post); compileAs(ctx.scene,ctx.cam,tg0); };
    const compileRest=ctx=>{ const sh0=ctx.shadowsOn(), tg0=!!(ctx.look&&ctx.look.post), shs=uniq([sh0].concat(ctx.shadowStates||[])), tgs=uniq([tg0].concat(ctx.targetStates||[])), crs=ctx.crowd?uniq([ctx.crowdNow].concat(ctx.crowdStates||[])):[null];
      try{ for(const sh of shs){ if(sh!==ctx.shadowsOn()) ctx.setShadows(sh); for(const tg of tgs) for(const cr of crs){ if(sh===sh0&&tg===tg0&&(cr==null||cr===ctx.crowdNow)) continue; if(cr!=null) ctx.crowd(cr); compileAs(ctx.scene,ctx.cam,tg); } } }
      finally{ if(ctx.shadowsOn()!==sh0) ctx.setShadows(sh0); if(ctx.crowd&&ctx.crowdNow!=null) ctx.crowd(ctx.crowdNow); } };
    const WARM_MAX=30000, WARM_HARD=75000;
    /* = the view's V.warm (the warm hold), with the cap WARM_MAX instead of 20 s (WARM_HARD while programs still compile) */
    V.warm=()=>{ try{ if(!R||!C||V.lost){ if(drawHold) releaseHold(); return Promise.resolve(false); } warmPending=false;
        const g=raceGen, t0=now(), p=QUAL.warm(warmCtx(),true).then(r=>{ try{ upTest(g); }catch(e){ try{ if(QUAL.up) QUAL.up.why="self-test: "+(e&&e.message||e); }catch(e2){} } return r; });   /* (N3: the sharp pass's self-test, once the shaders are ready and before the gate drops) */
        if(drawHold){ warmHold=p; const done=()=>{ if(warmHold===p) warmHold=null; if(g===raceGen&&drawHold) releaseHold(); };
          const cap=()=>{ if(g!==raceGen||warmHold!==p) return; if(notReady()>0&&now()-t0<WARM_HARD){ setTimeout(cap,500); return; } done(); };
          p.then(done,done); setTimeout(cap,WARM_MAX); }
        return p; }catch(e){ if(drawHold) releaseHold(); return Promise.resolve(false); } };
    const notReady=()=>{ const ps=(renderer.info&&renderer.info.programs)||[]; let n=0; for(const p of ps){ try{ if(p&&p.isReady&&!p.isReady()) n++; }catch(e){} } return n; };
    const warm0=QUAL.warm;
    QUAL.warm=function(ctx,async){
      if(!async){ preEnv(ctx); const rep=warm0.call(QUAL,ctx,false); firstUse(Infinity); return rep; }
      const tick=()=>new Promise(r=>setTimeout(r,0)), live=()=>!V.lost&&!(ctx&&ctx.alive&&!ctx.alive()), t00=now(), pre={};
      const ready=()=>new Promise(r=>{ const t0=now(); const poll=()=>{ if(!live()){ r(); return; } const n=notReady(); pre.notReady=n; if(n===0||now()-t00>WARM_HARD-4000){ pre.readyMs=+(now()-t0).toFixed(0); r(); return; } setTimeout(poll,50); }; poll(); });
      return tick().then(()=>{ if(live()) preEnv(ctx); }).then(tick).then(()=>{ if(live()) try{ compileNow(ctx); }catch(e){} }).then(tick).then(()=>{ if(live()) try{ compileRest(ctx); }catch(e){} }).then(ready)
        .then(()=>warm0.call(QUAL,ctx,true)).then(rep=>new Promise(res=>{ const t0=now(); let n=0; if(rep&&typeof rep==="object") rep.pre=pre;
        const step=()=>{ if(V.lost||(ctx&&ctx.alive&&!ctx.alive())){ res(rep); return; } const r=firstUse(now()+12); n++;
          if(r&&now()-t0<6000) setTimeout(step,r===2?30:0); else { if(rep&&typeof rep==="object"){ rep.firstUseMs=+(now()-t0).toFixed(1); rep.firstUseSlices=n; } res(rep); } };
        step(); }));
    };
    /* 6. A NEW SIZE NEVER STALLS THE RACE. A resolution step of the ladder (r3d-quality.js applyPR: renderer.setPixelRatio, at a camera cut) gives the canvas a new drawing
       buffer, and that call waits until the GPU process has done every frame already queued: 0.6-2.5 s mid-race here (the BALANCED phone race, the TV), the review's
       mid-race stalls; with nothing queued it takes about 10 ms. So the new ratio is applied when nothing is queued: at the ladder's request a fence goes into the
       queue and the next frames are not DRAWN (the picture holds still; the race, its riders, the director and the moments for the announcers go on step by step, as
       do the page, the clock and the tower; the ladder does not measure meanwhile) while the fence is polled once a frame (never waited for); once the GPU has done the
       frames before it, the canvas takes its new size and that frame is drawn at it. A GPU still busy after a try (3 frames, 0.4 s at least; longer at each try, 2 s
       at most: one shared with other work): the picture draws on at the size it has and tries again 2 s later (then every 4 s; the next race's own resize applies it
       at the latest). Only with the ladder at its floor does the third try take the size even then (a stall: there the old size would make the ladder demote the
       tier, or call the device too slow for 3D, after 10 s of long frames; elsewhere a busy GPU stalled 1.6-5.3 s here on a forced size). The view's own resize (a new layout, a new race: it applies the
       ladder's current ratio) and V.fixPR (tests) set the size at once, as before. V.sizeLog: the last tries (fence wait, apply ms, ok). */
    {
      const gl=renderer.getContext(), sPR=renderer.setPixelRatio, sSZ=renderer.setSize;
      let want=0, tries=0, fence=null, fT=0, tryMs=0, nextT=0;
      const unfence=()=>{ if(fence){ try{ gl.deleteSync(fence); }catch(e){} fence=null; } };
      const drop=()=>{ want=0; tries=0; nextT=0; unfence(); };
      const frameMs=()=>{ const a=stats.ft.slice(-12).sort((x,y)=>x-y); return a.length?a[a.length>>1]:16.7; };
      const log=o=>{ V.sizeLog.push(o); if(V.sizeLog.length>24) V.sizeLog.shift(); };
      const apply=()=>{ const p=want, n=tries, t0=now(); drop(); sizeOK++;
        try{ sPR.call(renderer,p); sSZ.call(renderer,W,H,false); }catch(e){} finally { sizeOK--; }
        log({t:Math.round(t0),wait:Math.round(t0-fT),ms:+(now()-t0).toFixed(1),ok:true,tries:n+1,pr:+p.toFixed(3)}); };
      V.sizeLog=[];
      renderer.setPixelRatio=function(p){
        if(sizeOK||V.lost||!gl.fenceSync){ drop(); return sPR.call(renderer,p); }
        if(Math.abs(p-renderer.getPixelRatio())<1e-4){ drop(); return; }   /* (a step back to the size it has: nothing to do) */
        want=p; nextT=0; unfence();   /* (the ladder's own state says p already: QUAL.summary().pr; the tries so far still count) */
      };
      renderer.setSize=function(w,h,u){ if(want&&!sizeOK) return; return sSZ.call(renderer,w,h,u); };   /* (the ladder's setSize after its ratio: the same size, nothing to do) */
      const fix0=QUAL.fix; QUAL.fix=function(){ sizeOK++; try{ return fix0.apply(QUAL,arguments); } finally { sizeOK--; } };
      const lr0=LOOK.render; LOOK.render=function(){ if(fence) return; return lr0.apply(LOOK,arguments); };   /* (waiting for the fence: nothing drawn) */
      /* brief 91: NOTHING HOLDS THE PICTURE STILL AT THE DROP. The gate and the launch are one long shot without a cut, so a step the ladder asked for came due in the middle of it (2 s later at the latest) and the picture stood
         still while the GPU caught up: on the drop itself in one of the tests. From the first rev until 4 s after the drop a new size waits (a wait that has begun before is finished), and the ladder does not judge the
         device by the frames it wanted smaller */
      const atStart=()=>mode==="gate"?revOn:mode==="race"&&dropWall>0&&now()-dropWall<4000;
      const ad0=QUAL.adapt; QUAL.adapt=function(){ if(fence||(want&&atStart())) return; return ad0.apply(QUAL,arguments); };   /* (nor measured: no frame was drawn) */
      const skip0=QUAL.skipFrame;
      QUAL.skipFrame=function(t){
        if(skip0.call(QUAL,t)) return true;   /* (brief 91: the 30 pictures a second first: a new size wipes the canvas, so it is only taken in a refresh that is drawn; every second step used to show one black refresh on the TV) */
        if(want&&!V.lost&&now()>=nextT&&(fence||!atStart())){
          if(!fence){ try{ fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0); gl.flush(); }catch(e){ fence=null; } fT=now(); tryMs=Math.min(2000,Math.max(400,3*frameMs())*(1<<Math.min(tries,2))); if(!fence) apply(); }
          else {
            let s=true; try{ s=gl.getSyncParameter(fence,gl.SYNC_STATUS)===gl.SIGNALED; }catch(e){ s=true; }
            if(s) apply();
            else if(now()-fT>=tryMs){
              let floor=false; if(tries>=2) try{ const q=QUAL.summary(); floor=!!q&&q.rungs>0&&q.rung>=q.rungs-1; }catch(e){ floor=false; }
              if(!floor){ unfence(); tries=Math.min(tries+1,9); nextT=now()+(tries<3?2000:4000); log({t:Math.round(fT),wait:Math.round(now()-fT),ok:false,tries:tries,pr:+want.toFixed(3)}); } else apply(); }
          }
        }
        return false;
      };
    }
  }
  // [/hook:live]
  V.guard=()=>GUARD.info();
    MEM.viewUp();
  V.dispose=function(){   /* the whole view given back (r3d-mem.js freeView): the loop, the listener, the GPU, and what the closure would keep (a phone that begins and ends drawing used to cost the TV a dead view every time) */
    if(V.disposed) return; V.disposed=true; MEM.viewDown(); FLY.stop("dispose");
    MEM.freeView({stop:()=>V.stop(), off:[()=>document.removeEventListener("visibilitychange",onVis)],
      trees:[gate&&gate.grp,world&&world.root,R&&R.grp,FX&&FX.group,CAST&&CAST.R&&CAST.R.grp,HOMES&&HOMES.R&&HOMES.R.grp],
      post:[()=>{ if(FX&&FX.dispose) FX.dispose(); }, ()=>{ if(CAMS.recFree) CAMS.recFree(); }, ()=>{ if(CAMS.pgEnd) CAMS.pgEnd(); }, ()=>PIL.free(), ()=>{ if(ladyObj&&ladyObj.dispose) ladyObj.dispose(); if(mateObj) mateObj.dispose(); ladyObj=ladyP=mateObj=mateP=reporterObj=INTV=null; }, ()=>{ if(QUAL.warmer&&QUAL.warmer.dispose) QUAL.warmer.dispose(); }, ()=>LOOK.dispose()],
      scene:scene, renderer:renderer, canvas:cv});
    world=R=FX=gate=flagger=marshal=null; CAST=HOMES=null; if(castT) clearTimeout(castT); rs=[]; RST=[]; list=[]; lastRace=null; hooks={};
  };
  V.renderer=renderer; V.scene=scene; V.camera=cam;
  V._dbg={fcOn:x=>{ FC.on=!!x; FC.e=0; FC.n=0; FC.debt=0; if(LIVE) LIVE.fc=null; },frame:(t)=>{ const raw=lastT?Math.min(0.5,(t-lastT)/1000):1/60; lastT=t; FC.dtR=raw; const d=Math.min(1.0,frameDt(raw)); return d; },step:dt=>{ step(dt); FC.dtR=0; },fcState:()=>({e:FC.e,debt:FC.debt}),fgState:()=>({A:+fgA.toFixed(1),T0:+fgT0.toFixed(1),done:fgDone,exOn:!!(EXIT&&EXIT.on),fin:finished,live:!!LIVE,fx:rs.filter(r=>r.fx).length,arm:fgArm?+fgArm.w.toFixed(1):null,rp:CAMS.replaying(),due:!!(CAMS.replayDue&&CAMS.replayDue()),show:!!VIEW.show}),fight:()=>FGT,lines:LN,lay:LAY,bump:BMP,pile:PIL,fat:FAT,zip:ZP,exitP:()=>VIEW.exit.place,exit:()=>EXIT,kickForce:n=>CR.kickForce(n),b76all:x=>{B76ALL=!!x;},forceCk:k=>{FORCE_CK=k||null;},course:()=>C,rigs:()=>rs,crashOf:k=>{ const r=rs.find(x=>x.seat===k); const c=r&&r.crash; return c?{ck:c.ck,sev:+(c.sev||0).toFixed(2),pack:c.pack,kind:c.kind,side:c.side,v0:+c.v0.toFixed(2),down:c.down>1e8?null:+c.down.toFixed(2),t:+(T-c.T).toFixed(2),lay:c.P&&c.P._l?{rest:+c.P._l.rest.toFixed(2),t1:+c.P._l.t1.toFixed(2),t2:+c.P._l.t2.toFixed(2),t3:+c.P._l.t3.toFixed(2),t4:+c.P._l.t4.toFixed(2),t5:+c.P._l.t5.toFixed(2),t6:+c.P._l.t6.toFixed(2),style:c.P._l.name,tS:+(c.P._l.tS<1e8?c.P._l.tS:0).toFixed(3),n:c.P._l.n,tf:+(c.P._l.tf<1e8?c.P._l.tf:0).toFixed(3),kBt:c.P._l.kBt.slice(0,c.P._l.n),kDn:c.P._l.kDn.slice(0,c.P._l.n),kSt:c.P._l.kSt.slice(0,c.P._l.n),post:+(c.P._l.post||0).toFixed(3)}:null}:null; },crashMod:()=>CR,riders:()=>R,fx:()=>FX,look:()=>LOOK,quality:()=>QUAL,cams:()=>CAMS,state:()=>RST,gate:()=>gate,world:()=>world,marshal:()=>marshal,target:()=>CAMS.target.clone(),sees:(a,b)=>CAMS.sees(a,b),dirt:(x,z)=>CAMS.dirtTop(x,z),hf:(x,z)=>world.ctx.hf?world.ctx.hf(x,z):null,yellow:()=>yellow,shot:()=>CAMS.shot,pos:k=>{ const r=rs.find(x=>x.seat===k); return r&&r.pos?{x:+r.pos.x.toFixed(2),y:+r.pos.y.toFixed(2),z:+r.pos.z.toFixed(2),crash:r.crash?r.crash.kind:null,gy:r.gy!=null?+r.gy.toFixed(2):null,bike:r.bikeP?{x:+r.bikeP.x.toFixed(2),y:+r.bikeP.y.toFixed(2),z:+r.bikeP.z.toFixed(2)}:null}:null; },
    clearance:(k,full)=>{ const r=rs.find(x=>x.seat===k); if(!r||!r.crash||!r.pos) return null; const P=[r.pos,r.bikeP].filter(Boolean); let m=1e9, who=null;
      rs.forEach(o=>{ if(o===r||o.crash||o.gone||!o.pos) return; P.forEach((p,pi)=>{ const d=Math.hypot(o.pos.x-p.x,o.pos.z-p.z); if(d<m){ m=d; who={seat:o.seat,D:+o.D.toFixed(1),lat:+o.lat.toFixed(2),latT:+o.latT.toFixed(2),what:pi?"bike":"rider"}; } }); });
      if(!full) return +m.toFixed(2); const c=r.crash; return {m:+m.toFixed(2),who:who,crash:{D:+c.D.toFixed(1),bD:c.bD!=null?+c.bD.toFixed(1):null,bL:c.bL!=null?+c.bL.toFixed(2):null,rD:c.rD!=null?+c.rD.toFixed(1):null,rL:c.rL!=null?+c.rL.toFixed(2):null,t:+(T-c.T).toFixed(2)},hw:r.fr?+r.fr.hw.toFixed(2):null}; }};   /* tests only */
  return V;
}
