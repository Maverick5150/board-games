/* MOTOCROSS WAR 3D - BEFORE THE DROP (the audit of the start, 2026-12-27: "the same still picture from behind for 23 seconds: no walk along the gate, no faces, no crowd").
   The gate's own cameras of the wait: the director's start shot (r3d-cams.js rigStart: behind the field, all of it in the picture) is kept for the first seconds and for the last ones; between them a broadcast:
   the place (the stands or the fence people over the line), a slow walk along the front of the row, one face behind goggles, the row seen from its end, the front wheels at the bar.
   Pure placing: eye and aim from where the riders really stand, no random (the picks come from the number of riders), nothing allocated in a frame. Nothing of the race changes.
   createPreGate(env) -> {rig(dt) -> true when it placed the camera, back() -> true once on the frame the plain start shot takes over again, reset()}
   env: {view, E, T, RG, shot(), cut(), terrainAt(x,z,y), safeCam(p,clr), free()} (E, T the camera's eye and aim, RG its lens request; free() = the rectangle the page leaves free)
   ES module; no three.js needed (E and T are vectors with set()). */
const PI=Math.PI, clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,k)=>a+(b-a)*k, ss=k=>k*k*(3-2*k);
/* the plan, seconds into the wait: [from, to, kind] (kind: 0 the plain shot, 1 the place, 2 the walk, 3 a face, 4 the row from its end, 5 the front wheels, 6 the walk back, high) */
const PLAN=[[0,3.2,0],[3.2,8,1],[8,15,2],[15,19.5,3],[19.5,24,4],[24,28,5],[28,34,6],[34,1e9,0]];
export function createPreGate(env){
  const V=env.view, E=env.E, T=env.T, RG=env.RG, ord=[], PX=[], PZ=[];
  let kind=-1, key=null, lastOn=false, back=false, fc=0, dirn=1, side=1;
  function sortRow(){ const rs=V.rs; ord.length=0; for(let i=0;i<rs.length;i++){ const q=rs[i]; if(q&&q.pos&&!(q.gone&&!q.crash)) ord.push(i); } ord.sort((a,b)=>rs[a].lat-rs[b].lat); }
  function rowAt(f,o){ const rs=V.rs, n=ord.length, g=clamp(f,0,n-1), i=Math.floor(g), j=Math.min(n-1,i+1), k=g-i, a=rs[ord[i]].pos, b=rs[ord[j]].pos; o[0]=lerp(a.x,b.x,k); o[1]=lerp(a.y,b.y,k)-1.0; o[2]=lerp(a.z,b.z,k); return o; }
  const P=[0,0,0], Q=[0,0,0];
  /* the lens shift that puts the subject in the middle of the free part of the picture (the timing table on the left of the solo page) */
  function frame(fov,sub){ const f=env.free(), asp=Math.max(0.2,V.W/Math.max(1,V.H)); RG.fov=fov; RG.roll=0; RG.near=0.4; RG.clr=1.0; RG.follow=false; RG.sx=sub?(f.l+f.r-1):0; RG.sy=sub?(1-f.t-f.b):0; }
  function place(ex,ey,ez,tx,ty,tz){ E.set(ex,ey,ez); T.set(tx,ty,tz); }
  return {
    reset(){ kind=-1; key=null; lastOn=false; back=false; },
    back(){ if(back){ back=false; return true; } return false; },
    rig(dt){
      const sh=env.shot(), t=sh.t||0;
      if(V.mode!=="gate"||V.rev||!V.gate||V.rs.length<3||t<0){ if(lastOn){ lastOn=false; back=true; } return false; }
      let k=0; for(let i=0;i<PLAN.length;i++) if(t>=PLAN[i][0]&&t<PLAN[i][1]){ k=i; break; }
      const pl=PLAN[k], kd=pl[2], u=clamp((t-pl[0])/(pl[1]-pl[0]),0,1);
      if(kd===0){ if(lastOn){ lastOn=false; back=true; } kind=0; return false; }
      if(key!==sh||k!==fc){ if(key!==sh){ key=sh; } fc=k; kind=kd; sortRow(); const n=ord.length; dirn=(n*7+k)%2?1:-1; side=n%2?1:-1; env.cut(); }
      lastOn=true;
      const g=V.gate, th=g.th, fx=Math.cos(th), fz=Math.sin(th), rx=-fz, rz=fx, n=ord.length, rs=V.rs, aspP=V.W/Math.max(1,V.H)<1;
      if(kd===2||kd===6){   /* the slow walk: a man with a camera on his shoulder, a few metres in front of the row, about a metre a second */
        const span=Math.min(n-1,kd===6?9:7), f0=kd===6?(dirn>0?n-1-span-1:span+1):(dirn>0?1:n-2), f=f0+dirn*span*ss(u*0.5+0.5*u*u);
        rowAt(f,P); rowAt(f+dirn*0.9,Q); const hh=kd===6?2.5:1.5, d=kd===6?4.8:3.3;
        place(P[0]+fx*d+rx*dirn*0.4,P[1]+hh,P[2]+fz*d+rz*dirn*0.4, Q[0]+fx*0.5,Q[1]+(kd===6?1.2:1.5),Q[2]+fz*0.5); frame(kd===6?40:(aspP?44:37),true); }
      else if(kd===3){   /* a face behind goggles: head and shoulders, a slow push in */
        const q=Math.max(1,Math.min(n-2,Math.round(n*0.37)+((n&1)?1:0))); rowAt(q,P); const d=lerp(3.4,2.7,ss(u));
        place(P[0]+fx*d+rx*0.25,P[1]+1.62,P[2]+fz*d+rz*0.25, P[0]+fx*0.15,P[1]+1.6,P[2]+fz*0.15); frame(aspP?24:15.5,true); }
      else if(kd===4){   /* the row from its end, low, telephoto: everybody leans forward, the front wheels on the bar */
        const e=side>0?n-1:0, o=side>0?1:-1; rowAt(e,P); rowAt(side>0?n*0.35:n*0.65,Q); const m=lerp(5.4,4.6,ss(u));
        place(P[0]+fx*4.5+rx*o*m,P[1]+1.0,P[2]+fz*4.5+rz*o*m, Q[0]+fx*0.5,Q[1]+1.0,Q[2]+fz*0.5); frame(aspP?36:26,true); }
      else if(kd===5){   /* the front wheels against the bar, very low, a rider's hands on the bars above them */
        const q=Math.max(1,Math.min(n-2,Math.round(n*0.62))); rowAt(q,P); const d=lerp(3.4,2.9,ss(u));
        place(P[0]+fx*d+rx*0.7,P[1]+0.4,P[2]+fz*d+rz*0.7, P[0]+fx*0.8,P[1]+0.8,P[2]+fz*0.8); frame(aspP?36:24,true); }
      else if(kd===1){   /* the place: from the floor beside the row, past the helmets, over the track to the people (a slow pan) */
        rowAt(side>0?n-1:0,P); const o=side>0?1:-1, a=lerp(-0.2,0.2,ss(u));
        place(P[0]+fx*2.2+rx*o*2.6,P[1]+1.7,P[2]+fz*2.2+rz*o*2.6, P[0]+fx*(1.2+a*22)+rx*o*40,P[1]+7,P[2]+fz*(1.2+a*22)+rz*o*40); frame(aspP?58:46,false); }
      env.safeCam(E,1.2);
      return true; }
  };
}
