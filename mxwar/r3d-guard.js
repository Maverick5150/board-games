/* MOTOCROSS WAR 3D — THE GUARD (the CEO, 2026-12-26: "The entire app just shut off on the Fire Stick"). A Fire TV Stick that is about to run out of room, or that cannot keep up, steps DOWN
   quietly (the smaller picture and fewer spectators of FIRE TV LITE: r3d-quality.js tier "lite") instead of being ended by the system with no word.
   Three things make it step down, once each, never back up in the same visit:
     1. frames slower than 60 ms for five seconds in a row (the real time between two drawn frames, not the cost of one);
     2. the page's JS heap near its limit (performance.memory: used / limit from 0.80; Chrome and every Android WebView have it; a browser without it never trips this one);
     3. the graphics context lost (race3d.js asks for restore(): the view is made again by its owner at the lower tier, game.js / the Party TV).
   Nothing allocated per frame: frame() is a few additions. The view calls frame(dt) from its loop and step() through the owner; tests read info() and may set window.__mxGuardOff=1.
   Plain module. */
const GL=typeof window!=="undefined"?window:globalThis;
export const GUARD_SLOW_MS=60, GUARD_SLOW_SEC=5, GUARD_HEAP=0.80;

/* env: { tier() -> the tier name now, step(name) -> applies it (V.setQuality), say(info) -> told once per step, atFloor() -> optional: true when the quality ladder has nothing cheaper left }. Returns the guard. */
export function createGuard(env){
  let slow=0, memT=0, stepped=0, why="", at=0, last=null;
  const G={off:false};
  function off(){ return G.off||!!GL.__mxGuardOff; }
  function heap(){ try{ const m=GL.performance&&performance.memory; return m&&m.jsHeapSizeLimit>0?m.usedJSHeapSize/m.jsHeapSizeLimit:0; }catch(e){ return 0; } }
  G.heap=heap;
  function down(reason){
    if(stepped) return false;   /* (one step: the floor of the tiers is LITE) */
    const was=env.tier(); if(was==="lite") { stepped=-1; why=reason+" (already at the lowest tier)"; return false; }
    stepped=1; why=reason; at=Date.now();
    try{ env.step("lite"); }catch(e){ return false; }
    last={from:was,to:"lite",why:reason,heap:+heap().toFixed(3)};
    try{ if(env.say) env.say(last); }catch(e){}
    return true;
  }
  /* dt: seconds between this frame and the last one (the view's own dt, capped at 0.5 there) */
  G.frame=function(dt){
    if(off()||stepped) return;
    if(dt*1000>GUARD_SLOW_MS) slow+=dt; else slow=Math.max(0,slow-dt*2);
    if(slow>=GUARD_SLOW_SEC){ if(env.passOff&&env.passOff()){ slow=0; return; }   /* (N3: the sharp pass goes first, for this visit; five more seconds before LITE) */
      if(env.atFloor&&!env.atFloor()){ slow=GUARD_SLOW_SEC*0.5; return; } slow=0; down("frames slower than "+GUARD_SLOW_MS+" ms for "+GUARD_SLOW_SEC+" s"); return; }   /* (N3, 2026-12-27: slow frames alone no longer end the picture at LITE while the quality ladder still has a cheaper step to take: the ladder acts first, the guard is the last resort and the memory rule is unchanged) */
    memT+=dt; if(memT>=2){ memT=0; const h=heap(); if(h>=GUARD_HEAP) down("memory near its limit ("+Math.round(h*100)+" %)"); }
  };
  G.info=function(){ return {stepped:stepped,why:why,at:at,last:last,slowSec:+slow.toFixed(2),heap:+heap().toFixed(3),off:off()}; };
  G.reset=function(){ slow=0; memT=0; };
  /* the owner reports a lost context here: true = the quality was lowered for the new view it is about to make (it asks lowered() for the tier) */
  G.lostContext=function(){ stepped=stepped||1; why="the graphics context was lost"; at=Date.now(); last={from:env.tier(),to:"lite",why:why,heap:+heap().toFixed(3)}; return true; };
  G.lowered=function(){ return stepped===1; };
  return G;
}
