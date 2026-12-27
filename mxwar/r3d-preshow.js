/* MOTOCROSS WAR 3D - THE PRE-RACE SHOW IN PICTURES (number 14, helper "14-pre"; the CEO, 2026-12-26: "we really should work on the post-game show and the pre-game show").
   Before the gate drops the show (show.js / show-ui.js) used to be words over a dark card. V.pre(spec) puts the show's pictures behind the words: the venue from the air or the stands, the line of riders
   from a low lens in front of the gate, one rider's goggles and hands and bike (the points leader's red plate, the fastest in qualifying, the person at home), a pair of rivals on the line.
   Lenses are PLANTED or drift slowly (a TV crane, a dolly of a metre), they cut between takes and never follow anybody. VIEW ONLY: the riders stand at the gate as they do (nothing of the model, the race
   clock, the results or a save is touched), when the show is over the picture goes back to the gate shot the race starts from.
     spec = {k: "venue" | "rider" | "pair" | "gate", seats: [seat, ...] (the riders of the race's own seats), ms: how long the show keeps this segment, name}
     V.pre(spec) -> Promise(true when the segment's time has run, false when it could not be shown: no world, not at the gate, reduced motion). V.preStop() ends it at once (the gate shot returns).
     V.preInfo() -> {k, take, of, t} while one is on (show-ui.js reads it to know that the pictures are there and lays its words out as a lower third).
   createPreshow({view, cams, motion, now}) -> {pre(spec), stop(), info(), on}.  No allocation per frame: the takes are planned when the segment starts. */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;
import {clamp} from "./r3d-util.js";
const PI=Math.PI, R2D=180/PI;

export function createPreshow(o){
  const V=o.view, CAMS=o.cams, V3=THREE.Vector3;
  let CL=null;   /* the segment on: {spec, res, takes, ti, t, T (s), end} */
  const asp=()=>V.W/Math.max(1,V.H);
  const idxOf=seat=>seat==null||seat<0?-1:V.rs.findIndex(r=>r.seat===seat);
  const vfov=(hfov)=>2*Math.atan(Math.tan(hfov/2)/asp());   /* a horizontal field (radians) -> the vertical one three.js wants */

  /* a take: eye and aim move in a straight line from a to b, the lens opens from f0 to f1 (degrees, vertical) */
  function take(share,e0,e1,t0,t1,f0,f1,name){ return {share:share,e0:e0,e1:e1,t0:t0,t1:t1,f0:f0,f1:f1,name:name||""}; }
  const P3=(x,y,z)=>new V3(x,y,z);
  /* a point: base + forward * f + right * r, height h above the base's ground */
  function at(B,F,f,r,h){ return P3(B.x+F.x*f-F.z*r, B.y+h, B.z+F.z*f+F.x*r); }   /* right = (-fz, fx) */
  const fwdOf=()=>{ const th=V.gate&&V.gate.th!=null?V.gate.th:0; return {x:Math.cos(th),z:Math.sin(th)}; };
  const ground=(p,clr)=>{ try{ const g=CAMS.terrainAt(p.x,p.z,p.y); if(g!=null&&isFinite(g)&&p.y<g+0.9) p.y=g+0.9; }catch(e){} try{ CAMS.safeCam(p,clr||0.6); }catch(e){} return p; };

  /* ---------------- the plans ---------------- */
  function planVenue(sp){
    const g=V.gate, F=fwdOf(), G={x:g.x,y:g.y||0,z:g.z}, gw=g.gw||14, stad=V.C&&V.C.kind==="stadium", T=[];
    /* the air: a crane high behind and beside the gate looks down the start straight, rising and drifting; in a stadium it is nearer, over the stands' front */
    const back=stad?22:34, side=stad?15:26, hh=stad?15:24;
    T.push(take(0.58,ground(at(G,F,-back,side,hh),1.5),ground(at(G,F,-back+14,side-12,hh+7),1.5),at(G,F,26,0,0.5),at(G,F,48,-2,0.5),40,34,"air"));
    /* the line from the front: low beside the lane, the whole row of riders on the diagonal */
    T.push(take(0.42,ground(at(G,F,8.5,-(gw*0.5+2.5),1.15),0.5),ground(at(G,F,8.5,-(gw*0.5+1.2),1.3),0.5),at(G,F,0,gw*0.12,1.0),at(G,F,0,gw*0.06,1.1),38,34,"line"));
    return T; }
  function planGate(sp){
    const g=V.gate, F=fwdOf(), G={x:g.x,y:g.y||0,z:g.z}, gw=g.gw||14;
    return [ take(1,ground(at(G,F,8.5,-gw*0.42,1.1),0.5),ground(at(G,F,8.5,gw*0.42,1.1),0.5),at(G,F,0,-gw*0.18,1.0),at(G,F,0,gw*0.18,1.0),36,32,"sweep") ]; }
  function riderPts(i){ const r=V.rs[i]; if(!r||!r.pos) return null; const F=fwdOf(); return {P:{x:r.pos.x,y:r.pos.y,z:r.pos.z},F:F}; }
  function planRider(sp){
    const i=idxOf(sp.seats&&sp.seats[0]); if(i<0) return null; const q=riderPts(i); if(!q) return null; const P=q.P, F=q.F, T=[];
    /* 1 his face: goggles and helmet, a little to one side, the lens opens up and pushes in a metre */
    T.push(take(0.40,ground(at(P,F,2.7,0.55,1.48),1.2),ground(at(P,F,2.05,0.38,1.5),1.2),at(P,F,0.05,0,1.42),at(P,F,0.05,0,1.42),22,17,"face"));
    /* 2 his hands: the grips and the throttle, from the side of the bars */
    T.push(take(0.27,ground(at(P,F,1.8,-0.85,1.05),1.2),ground(at(P,F,1.6,-0.7,1.08),1.2),at(P,F,0.45,0.15,1.0),at(P,F,0.45,0.12,1.02),24,21,"hands"));
    /* 3 the bike and the plate from low in front */
    T.push(take(0.33,ground(at(P,F,3.5,-1.8,0.7),1.2),ground(at(P,F,3.0,-1.4,0.8),1.2),at(P,F,0,0,0.95),at(P,F,0,0,0.98),31,28,"bike"));
    return T; }
  function planPair(sp){
    const a=idxOf(sp.seats&&sp.seats[0]), b=idxOf(sp.seats&&sp.seats[1]); if(a<0||b<0) return planRider(sp);
    const qa=riderPts(a), qb=riderPts(b); if(!qa||!qb) return null; const F=qa.F, M={x:(qa.P.x+qb.P.x)/2,y:(qa.P.y+qb.P.y)/2,z:(qa.P.z+qb.P.z)/2}, d=Math.hypot(qa.P.x-qb.P.x,qa.P.z-qb.P.z), T=[];
    const dist=clamp(d*1.5+5,6,26), hf=2*Math.atan((d/2+1.6)/dist), vf=clamp(vfov(hf)*R2D,14,48);
    T.push(take(0.55,ground(at(M,F,dist,0.9,1.5),1.2),ground(at(M,F,dist-1.2,0.5,1.5),1.2),at(M,F,0,0,1.2),at(M,F,0,0,1.2),vf,vf*0.9,"pair"));
    /* then each man alone, the second look */
    const ia=sp.seats[0]; const sub=planRider({seats:[sp.seats[1]]}); if(sub){ sub.length=1; sub[0].share=0.45; sub[0].name="second"; T.push(sub[0]); }
    return T; }

  /* ---------------- the lens ---------------- */
  const lerp=(a,b,t)=>a+(b-a)*t;
  function rig(dt,snap,E,T,RG,sh){
    const c=CL; if(!c||!c.takes) return; const k=c.takes[c.ti];
    if(dt>0){ c.t+=dt; c.T+=dt; }
    let u=clamp(c.t/Math.max(0.05,k.len),0,1);
    E.set(lerp(k.e0.x,k.e1.x,u),lerp(k.e0.y,k.e1.y,u),lerp(k.e0.z,k.e1.z,u)); T.set(lerp(k.t0.x,k.t1.x,u),lerp(k.t0.y,k.t1.y,u),lerp(k.t0.z,k.t1.z,u));
    RG.fov=lerp(k.f0,k.f1,u); RG.roll=0; RG.near=0.12; RG.clr=0.5; RG.follow=true;
    if(c.t>=k.len&&c.ti+1<c.takes.length) cut(c.ti+1);
    if(!c.done&&c.T>=c.len){ c.done=true; try{ c.res(true); }catch(e){} }   /* (the segment's time has run: the lens stays on its last frame until the show asks for the next or stops) */
    else if(c.T>c.len+2.5) stop("late"); }
  function cut(i){ const c=CL; c.ti=i; c.t=0; CAMS.setShot({type:"show",subj:-1,pri:99,min:1e9,max:1e9,own:()=>!!CL,why:"preshow",reason:"the pre-race show",free:true,rig:rig,cam:null}); }

  function pre(sp){
    sp=sp||{}; stopQuiet();
    if(V.mode!=="gate"||!V.C||!V.world||!V.gate||!(V.rs&&V.rs.length)||o.motion()==="off") return Promise.resolve(false);
    let T=null; try{ T=sp.k==="rider"?planRider(sp):sp.k==="pair"?planPair(sp):sp.k==="gate"?planGate(sp):planVenue(sp); }catch(e){ if(typeof console!=="undefined") console.warn("mxwar: the pre-race show's lens",e); T=null; }
    if(!T||!T.length) return Promise.resolve(false);
    const len=clamp((+sp.ms||4000)/1000,1,12); let sh=0; for(const k of T) sh+=k.share; for(const k of T) k.len=len*k.share/sh;
    return new Promise(res=>{ CL={spec:sp,res:res,takes:T,ti:0,t:0,T:0,len:len,done:false}; cut(0); }); }
  function stopQuiet(){ if(!CL) return false; const c=CL; CL=null; try{ if(!c.done) c.res(false); }catch(e){} return true; }
  function stop(why){ if(!CL) return false; stopQuiet(); if(V.mode==="gate") CAMS.setShot({type:"gate",subj:-1,pri:0,min:1e9,max:1e9}); return true; }
  const info=()=>CL?{k:CL.spec.k||"",take:CL.ti,of:CL.takes.length,name:CL.takes[CL.ti].name,t:+CL.T.toFixed(2)}:null;
  const dbg=()=>({mode:V.mode,C:!!V.C,world:!!V.world,gate:!!V.gate,rs:V.rs&&V.rs.length,motion:o.motion(),gate:V.gate?[V.gate.x,V.gate.y,V.gate.z,V.gate.th]:null,tk:CL?(function(k){ const f=v=>[+v.x.toFixed(1),+v.y.toFixed(1),+v.z.toFixed(1)]; return {n:k.name,e0:f(k.e0),t0:f(k.t0),f0:k.f0}; })(CL.takes[CL.ti]):null,r0:(V.rs&&V.rs[0]&&V.rs[0].pos)?[V.rs[0].pos.x,V.rs[0].pos.y,V.rs[0].pos.z]:null});
  return {get on(){ return !!CL; },pre,stop,info,dbg};
}
