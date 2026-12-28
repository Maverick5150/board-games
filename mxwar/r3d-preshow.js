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
import {setView} from "./r3d-pits.js";   /* (the programme's pits set needs the view: handed over here, once) */
const PI=Math.PI, R2D=180/PI;

export function createPreshow(o){
  const V=o.view, CAMS=o.cams, V3=THREE.Vector3, GL=typeof window!=="undefined"?window:globalThis, LOGP=[]; setView(V);
  let CL=null;   /* the segment on: {spec, res, takes, ti, t, T (s), end} */
  /* 2026-12-28: the hard spots of the course for the long shows' lap from the air (race-show.js reads them when it plans the pre-game): the features in lap order and the tightest turn */
  try{ const M=GL.MXWar=GL.MXWar||{}; M.PreShowView={ feats:()=>{ const C=V.C; if(!C||!C.feats||!(C.L>100)) return null; let bk=-1, bs=null; if(C.k&&C.N) for(let i=0;i<C.N;i+=4){ const a=Math.abs(C.k[i]); if(a>bk){ bk=a; bs=i*(C.ds||C.L/C.N); } } return { L:C.L, kind:C.kind||"", list:C.feats.map(f=>({k:f.k,from:f.from,to:f.to,name:f.name||"",table:!!f.table,big:!!f.big})), berm:bs }; }, ph:s=>{ const C=V.C, K=GL.MXWar&&GL.MXWar.Course; if(!C||!K||!(C.Tlap>0)) return null; return K.tAt(C,K.wrap(C,s))/C.Tlap; } }; }catch(e){}   /* (ph: the share of a lap at which the leader's pace reaches loop metre s: a man's ride through a hard spot is found by it) */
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
  /* E2: THE SCENES OF "WHERE WE ARE" (sp.scene): air (a crane over the gate), high (the upper deck of a stadium / the hillside of a track), lap (a flight along the real course, its jumps and whoops, at the part of the lap the memory has used least),
     crowd (the people), crew (the teams behind the row), line (the row from the front). The show's memory (MXWar.Show) keeps which was used and the page picks the one least used. */
  const S_=()=>{ const S=GL.MXWar&&GL.MXWar.Show; return S&&S.memPen?S:null; };
  function planHigh(sp){
    const g=V.gate, F=fwdOf(), G={x:g.x,y:g.y||0,z:g.z}, stad=V.C&&V.C.kind==="stadium", sd=(sp.v|0)%2?-1:1;
    const e0=stad?at(G,F,-10,sd*27,12.5):at(G,F,-50,sd*42,22), e1=stad?at(G,F,4,sd*25,13.5):at(G,F,-42,sd*36,23);
    return [ take(1,ground(e0,1.5),ground(e1,1.5),at(G,F,14,0,0.5),at(G,F,28,-sd*3,0.5),stad?48:40,stad?42:34,"high") ]; }
  function planCrew(sp){
    const g=V.gate, F=fwdOf(), G={x:g.x,y:g.y||0,z:g.z}, gw=g.gw||14, sd=(sp.v|0)%2?-1:1;
    return [ take(0.55,ground(at(G,F,-6.5,sd*gw*0.30,1.7),0.5),ground(at(G,F,-6.2,-sd*gw*0.05,1.65),0.5),at(G,F,0,-sd*gw*0.12,1.0),at(G,F,0,sd*gw*0.12,1.0),42,36,"crewA"),
             take(0.45,ground(at(G,F,-4.2,-sd*gw*0.34,1.2),0.5),ground(at(G,F,-4.6,-sd*gw*0.10,1.25),0.5),at(G,F,0,sd*gw*0.20,1.05),at(G,F,0,sd*gw*0.04,1.05),34,30,"crewB") ]; }
  /* THE LAP: eye and aim move along the real course (the frame of the road at s), 5.6 m over the dirt, the aim 22 m ahead; the part of the lap is the one the memory has used least */
  function planLap(sp){
    const C=V.C, K=GL.MXWar&&GL.MXWar.Course; if(!C||!K||!(C.L>100)) return null; const SM=S_(), seed=(sp.seed||"")+"|lap"; let b=0, bv=-1e9;
    for(let i=0;i<12;i++){ let h=2166136261; const k=seed+i; for(let q=0;q<k.length;q++){ h^=k.charCodeAt(q); h=Math.imul(h,16777619)>>>0; } const v=(h%1000)/1000*1.2-(SM?SM.memPen("pre:lap",i,"pre"):0); if(v>bv){ bv=v; b=i; } }
    if(sp.s0!=null&&isFinite(+sp.s0)) b=clamp(Math.floor((((+sp.s0)%C.L+C.L)%C.L)/C.L*12),0,11);   /* (2026-12-28: the long shows' lap from the air flies over a hard spot it names: race-show.js) */
    const len=clamp(((+sp.ms||4200)/1000)*24,70,150), s0=sp.s0!=null&&isFinite(+sp.s0)?(((+sp.s0)%C.L)+C.L)%C.L:(((b+0.1)*C.L/12)%C.L+C.L)%C.L;
    return [ {share:1,e0:null,e1:null,t0:null,t1:null,f0:58,f1:54,name:"lap",path:{s0:s0,len:len,h:5.6,ahead:22,b:b}} ]; }
  const tmpA={}, tmpB={};
  function pathAt(k,u,E,T){ const C=V.C, K=GL.MXWar.Course, p=k.path, s=p.s0+p.len*u, f=K.frame(C,K.wrap(C,s),tmpA); E.set(f.x,K.ground(C,K.wrap(C,s),0)+p.h,f.z); const f2=K.frame(C,K.wrap(C,s+p.ahead),tmpB); T.set(f2.x,K.ground(C,K.wrap(C,s+p.ahead),0)+1.0,f2.z); try{ CAMS.safeCam(E,0.8); }catch(e){} }
  function planVenue(sp){
    if(sp.scene==="high") return planHigh(sp); if(sp.scene==="crew") return planCrew(sp); if(sp.scene==="lap") return planLap(sp); if(sp.scene==="crowd") return planCrowd(sp);
    if(sp.scene==="line"){ const g=V.gate, F=fwdOf(), G={x:g.x,y:g.y||0,z:g.z}, gw=g.gw||14, sd=(sp.v|0)%2?-1:1;
      return [ take(1,ground(at(G,F,8.5,-sd*(gw*0.5+2.5),1.15),0.5),ground(at(G,F,8.5,-sd*(gw*0.5+1.2),1.3),0.5),at(G,F,0,sd*gw*0.12,1.0),at(G,F,0,sd*gw*0.06,1.1),38,34,"line") ]; }
    return planAir(sp); }
  function planAir(sp){
    const g=V.gate, F=fwdOf(), G={x:g.x,y:g.y||0,z:g.z}, gw=g.gw||14, stad=V.C&&V.C.kind==="stadium", T=[];
    /* the air: a crane high behind and beside the gate looks down the start straight, rising and drifting; in a stadium it is nearer, over the stands' front */
    const back=stad?22:34, side=stad?15:26, hh=stad?15:24;
    T.push(take(0.58,ground(at(G,F,-back,side,hh),1.5),ground(at(G,F,-back+14,side-12,hh+7),1.5),at(G,F,26,0,0.5),at(G,F,48,-2,0.5),40,34,"air"));
    /* the line from the front: low beside the lane, the whole row of riders on the diagonal */
    T.push(take(0.42,ground(at(G,F,8.5,-(gw*0.5+2.5),1.15),0.5),ground(at(G,F,8.5,-(gw*0.5+1.2),1.3),0.5),at(G,F,0,gw*0.12,1.0),at(G,F,0,gw*0.06,1.1),38,34,"line"));
    return T; }
  /* the people: from the floor in front of the gate, a lens looks sideways and up into the stands, then across to the other side */
  function planCrowd(sp){
    const g=V.gate, F=fwdOf(), G={x:g.x,y:g.y||0,z:g.z}, gw=g.gw||14, stad=V.C&&V.C.kind==="stadium", d=stad?20:24;
    /* the lens stands at the lane's edge and looks sideways into the lower tier, 15 to 25 m away, at the people's faces, and pans slowly along them */
    return [ take(0.55,ground(at(G,F,4,-(gw*0.5+2),1.5),0.5),ground(at(G,F,8,-(gw*0.5+2),1.5),0.5),at(G,F,-4,-d,3.2),at(G,F,12,-d,3.4),40,36,"crowdL"),
             take(0.45,ground(at(G,F,8,(gw*0.5+2),1.5),0.5),ground(at(G,F,4,(gw*0.5+2),1.5),0.5),at(G,F,12,d,3.2),at(G,F,-4,d,3.4),40,36,"crowdR") ]; }
  function planGate(sp){
    const g=V.gate, F=fwdOf(), G={x:g.x,y:g.y||0,z:g.z}, gw=g.gw||14;
    if((sp.v|0)===1) return [ take(1,ground(at(G,F,6.5,gw*0.45,0.75),0.5),ground(at(G,F,6.0,-gw*0.1,0.85),0.5),at(G,F,0,gw*0.2,1.0),at(G,F,0,-gw*0.2,1.0),44,38,"low") ];   /* (the second gate shot: from the right, low and close) */
    if((sp.v|0)===2) return [ take(1,ground(at(G,F,13,-gw*0.2,2.6),0.5),ground(at(G,F,11,gw*0.2,2.2),0.5),at(G,F,0,-gw*0.3,1.0),at(G,F,0,gw*0.3,1.0),30,26,"high") ];   /* (the third: higher and further, the long lens) */
    return [ take(1,ground(at(G,F,8.5,-gw*0.42,1.1),0.5),ground(at(G,F,8.5,gw*0.42,1.1),0.5),at(G,F,0,-gw*0.18,1.0),at(G,F,0,gw*0.18,1.0),36,32,"sweep") ]; }
  function riderPts(i){ const r=V.rs[i]; if(!r||!r.pos) return null; const F=fwdOf(); return {P:{x:r.pos.x,y:r.pos.y,z:r.pos.z},F:F}; }
  function planRider(sp){
    const i=idxOf(sp.seats&&sp.seats[0]); if(i<0) return null; const q=riderPts(i); if(!q) return null; const P=q.P, F=q.F, T=[], gy=-1.0;   /* (r.pos is the rider's middle: 1 m over the ground) */
    /* 1 from the front and a little to his right: head and shoulders to the waist, the plate on the front of the bike, the lens pushes in */
    T.push(take(0.38,ground(at(P,F,2.9,0.95,gy+1.5),0.12),ground(at(P,F,2.3,0.7,gy+1.5),0.12),at(P,F,0,0,gy+1.35),at(P,F,0,0,gy+1.4),34,27,"front"));
    /* 2 from the front and low on his left: the bike and the man over it, the number plate and the goggles */
    T.push(take(0.32,ground(at(P,F,2.7,-1.25,gy+0.95),0.12),ground(at(P,F,2.2,-1.05,gy+1.05),0.12),at(P,F,0,0,gy+1.05),at(P,F,0,0,gy+1.15),36,31,"low"));
    /* 3 from behind and a little above: his back, the name on it, the bars in front of him */
    T.push(take(0.30,ground(at(P,F,-3.1,0.55,gy+1.65),0.12),ground(at(P,F,-2.7,0.35,gy+1.6),0.12),at(P,F,0,0,gy+1.35),at(P,F,0.2,0,gy+1.35),32,28,"back"));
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
    const c=CL; if(!c||!c.takes) return; if(V.mode!=="gate"){ stopQuiet(); return; }   /* (the gate dropped while a segment was on: the director has the race) */
    const k=c.takes[c.ti];
    if(dt>0){ c.t+=dt; c.T+=dt; }
    let u=clamp(c.t/Math.max(0.05,k.len),0,1);
    if(k.path) pathAt(k,clamp(c.T/Math.max(0.05,c.len),0,1),E,T); else { E.set(lerp(k.e0.x,k.e1.x,u),lerp(k.e0.y,k.e1.y,u),lerp(k.e0.z,k.e1.z,u)); T.set(lerp(k.t0.x,k.t1.x,u),lerp(k.t0.y,k.t1.y,u),lerp(k.t0.z,k.t1.z,u)); }
    RG.fov=lerp(k.f0,k.f1,u); RG.roll=0; RG.near=0.12; RG.clr=0.5; RG.follow=true;
    if(c.t>=k.len&&c.ti+1<c.takes.length) cut(c.ti+1);
    if(!c.done&&c.T>=c.len){ c.done=true; try{ c.res(true); }catch(e){} }   /* (the segment's time has run: the lens stays on its last frame until the show asks for the next or stops) */
    else if(c.T>c.len+2.5) stop("late"); }
  function cut(i){ const c=CL; c.ti=i; c.t=0; CAMS.setShot({type:"show",subj:-1,pri:99,min:1e9,max:1e9,own:()=>!!CL,why:"preshow",reason:"the pre-race show",free:true,rig:rig,cam:null}); }

  function pre(sp){
    sp=sp||{}; stopQuiet();
    if(V.mode!=="gate"||!V.C||!V.world||!V.gate||!(V.rs&&V.rs.length)||o.motion()==="off") return Promise.resolve(false);
    let T=null; try{ T=sp.k==="rider"?planRider(sp):sp.k==="pair"?planPair(sp):sp.k==="gate"?planGate(sp):sp.k==="crowd"?planCrowd(sp):planVenue(sp); }catch(e){ if(typeof console!=="undefined") console.warn("mxwar: the pre-race show's lens",e); T=null; }
    if(!T||!T.length) return Promise.resolve(false);
    { const v=(sp.v|0)%3; if(sp.k==="rider"&&v&&T.length>1) T=T.slice(v).concat(T.slice(0,v)); if(sp.k==="crowd"&&v%2&&T.length>1) T=T.slice().reverse();   /* (E2: the order of the takes changes from show to show) */
      const SM=S_(), cam="pre:"+(sp.k==="venue"?(sp.scene||"air"):sp.k==="gate"?"gate"+v:sp.k==="rider"?"rider"+v:sp.k), bk=T[0].path?T[0].path.b:0; try{ if(SM&&SM.memUse) SM.memUse(cam,bk,"pre"); }catch(e){} LOGP.push({k:sp.k,scene:sp.scene||"",v:v,cam:cam,bucket:bk,ms:sp.ms|0,seats:sp.seats||null}); if(LOGP.length>200) LOGP.shift(); }
    const len=clamp((+sp.ms||4000)/1000,1,12); let sh=0; for(const k of T) sh+=k.share; for(const k of T) k.len=len*k.share/sh;
    return new Promise(res=>{ CL={spec:sp,res:res,takes:T,ti:0,t:0,T:0,len:len,done:false}; cut(0); }); }
  function stopQuiet(){ if(!CL) return false; const c=CL; CL=null; try{ if(!c.done) c.res(false); }catch(e){} return true; }
  function stop(why){ if(!CL) return false; stopQuiet(); if(V.mode==="gate") CAMS.setShot({type:"gate",subj:-1,pri:0,min:1e9,max:1e9}); return true; }
  const info=()=>CL?{k:CL.spec.k||"",take:CL.ti,of:CL.takes.length,name:CL.takes[CL.ti].name,t:+CL.T.toFixed(2)}:null;
  const dbgBox=()=>{ try{ const sp=CL&&CL.spec, i=sp&&sp.seats?idxOf(sp.seats[0]):-1, cam=V.camera; if(i<0||!cam) return null; cam.updateMatrixWorld(); const r=V.rs[i], h=r.pos.clone(), f=r.pos.clone(); h.y+=0.75; f.y-=0.9; const a=h.project(cam), b=f.project(cam); return {eye:[+cam.position.x.toFixed(1),+cam.position.y.toFixed(1),+cam.position.z.toFixed(1)],head:[+a.x.toFixed(2),+a.y.toFixed(2)],foot:[+b.x.toFixed(2),+b.y.toFixed(2)],boxH:+(Math.abs(a.y-b.y)/2).toFixed(2),fov:cam.fov}; }catch(e){ return String(e); } };
  const dbg=()=>({box:dbgBox(),mode:V.mode,C:!!V.C,world:!!V.world,gate:!!V.gate,rs:V.rs&&V.rs.length,motion:o.motion(),gate:V.gate?[V.gate.x,V.gate.y,V.gate.z,V.gate.th]:null,tk:CL?(function(k){ const f=v=>[+v.x.toFixed(1),+v.y.toFixed(1),+v.z.toFixed(1)]; return k.e0?{n:k.name,e0:f(k.e0),t0:f(k.t0),f0:k.f0}:{n:k.name,path:k.path?k.path.b:null,f0:k.f0}; })(CL.takes[CL.ti]):null,r0:(V.rs&&V.rs[0]&&V.rs[0].pos)?[V.rs[0].pos.x,V.rs[0].pos.y,V.rs[0].pos.z]:null});
  return {get on(){ return !!CL; },pre,stop,info,dbg,log:clr=>{ const r=LOGP.slice(); if(clr) LOGP.length=0; return r; }};
}
