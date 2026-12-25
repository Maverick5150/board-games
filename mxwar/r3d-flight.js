/* MOTOCROSS WAR 3D - THE FLIGHT BEFORE THE RACE (brief 118, the CEO 2026-12-24: "For Unadilla, the cameras should, before the race, they should point to everybody who's camping out"). At the first race of a
   round at a REAL place (r3d-outdoor.js ctx.fly) the page asks for it at the gate (race3d.js V.flight): one unbroken shot, no cut.
   - Unadilla and RedBud: low and slow along the camp road (r3d-camp.js), everybody turned to the lens and waving, then up over the camp's edge and down behind the gate, exactly into the gate's own picture.
   - every other real place: 6 seconds from outside, over the track, to the gate.
   - Reduce effects: a still picture for 4 seconds.
   It is only a camera: it never touches the race clock, the model, the riders' places or Math.random. The path keeps its height over the ground, and what it would touch is hidden before it starts.
   createFlight({view, target, riders, motion}) -> {on, start({done(why)}) -> {ms, kind, site} | null, step(dt, cam, target), stop(why), state()}. Nothing is allocated per frame. */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;
import {clamp,sstep} from "./r3d-util.js";
const PI=Math.PI;
/* the camps: where on the road it starts (m), the height over the grass along the road (m), the points between the road and the gate [x, z, height over the ground], metres a second on the road, seconds from there to the gate */
const CAMPS={ unadilla:{from:20,to:112,h:[8.0,6.2,5.7,6.0,7.4],rise:[[-232,-163,14]],v:10.6,end:5.2}, redbud:{from:58,to:0,h:[8.0,6.2,5.8,6.8,12.5],rise:[[-118,-137,25]],v:10.8,end:4.9} };   /* (to: where the lens leaves the road, 0 = its end) */
const STILL=4, OVER=6;

export function createFlight(o){
  let F=null; const dir=new THREE.Vector3(), a=new THREE.Vector3(), b=new THREE.Vector3(), V=o.view;
  /* the path: a smooth line through the points, one row every half metre, its height kept over the ground */
  function table(pts,W,minH){ const cv=new THREE.CatmullRomCurve3(pts,false,"centripetal"), n=Math.max(8,Math.round(cv.getLength()*2)), sp=cv.getSpacedPoints(n), X=new Float32Array(n+1), Y=new Float32Array(n+1), Z=new Float32Array(n+1), e=pts[pts.length-1];
    for(let i=0;i<=n;i++){ X[i]=sp[i].x; Z[i]=sp[i].z; Y[i]=Math.max(sp[i].y,W.hf(X[i],Z[i])+minH); } const T=new Float32Array(n+1); for(let r=0;r<4;r++){ T.set(Y); for(let i=0;i<=n;i++){ let s=0; for(let k=-7;k<=7;k++) s+=T[clamp(i+k,0,n)]; Y[i]=s/15; } } const d=e.y-Y[n]; for(let i=0;i<=n;i++) Y[i]+=d*sstep(0.55,1,i/n);
    return {n,X,Y,Z,L:n/2}; }
  const at=(P,s,out)=>{ const f=clamp(s*2,0,P.n), i=Math.min(P.n-1,f|0), u=f-i; return out.set(P.X[i]+(P.X[i+1]-P.X[i])*u,P.Y[i]+(P.Y[i+1]-P.Y[i])*u,P.Z[i]+(P.Z[i+1]-P.Z[i])*u); };
  const run=(u,T,v,S)=>(u*u*u-2*u*u+u)*T*v+(3*u*u-2*u*u*u)*S;   /* from speed v to a standstill, S metres in T seconds */
  function start(p){
    stop("again"); const w=V.world, W=w&&w.ctx&&w.ctx.fly, g=V.gate; if(!W||!W.real||V.mode!=="gate"||!g) return null;
    const e=V.cam.position.clone(), t=o.target().clone(), K=W.lane?CAMPS[W.site]:null, still=o.motion()!=="full", v3=(x,z,h)=>new THREE.Vector3(x,W.hf(x,z)+h,z); let P, Sc=0, sEnd=0, ms;
    if(K){ const R=W.lane, pts=[], n=K.h.length; for(let i=0;i<n;i++){ const r=R.at(K.from+((K.to||R.L)-K.from)*i/(n-1)); pts.push(v3(r[0],r[1],K.h[i])); } K.rise.forEach(q=>pts.push(v3(q[0],q[1],q[2]))); pts.push(e); P=table(pts,W,5); let bd=1e9; const q=pts[n-1]; for(let i=0;i<=P.n;i++){ const d=Math.hypot(P.X[i]-q.x,P.Z[i]-q.z); if(d<bd){ bd=d; Sc=i/2; } } sEnd=P.L-Sc; ms=(Sc/K.v+K.end)*1000; }
    else { /* from outside, behind the gate's back, over the near part of the track */ const th=g.th||0, fx=Math.cos(th), fz=Math.sin(th), r=Math.max(W.x1-W.x0,W.z1-W.z0)/2, side=((e.x-W.cx)*-fz+(e.z-W.cz)*fx)>0?-1:1, k=0.62*side, dx=-(fx*Math.cos(k)-fz*Math.sin(k)), dz=-(fz*Math.cos(k)+fx*Math.sin(k)), R=r+78, back=(x,z,m)=>{ const q=(x-e.x)*fx+(z-e.z)*fz+m; return q>0?q:0; };   /* (back: how far a point must go back so that it lies m metres behind the gate's own camera: the lens never flies past the gate and has to turn round) */
      let ax=W.cx+dx*R, az=W.cz+dz*R, q=back(ax,az,96); ax-=fx*q; az-=fz*q; const A=v3(ax,az,0), top=Math.max(A.y,W.hf(W.cx,W.cz),e.y-16); A.y=top+66;
      let mx=(A.x+e.x)/2, mz=(A.z+e.z)/2; mx+=(W.cx-mx)*0.42; mz+=(W.cz-mz)*0.42; q=back(mx,mz,38); mx-=fx*q; mz-=fz*q; const M=v3(mx,mz,0); M.y=Math.max(M.y+34,e.y+16); P=table([A,M,e],W,9); ms=OVER*1000; }
    const path=[]; for(let i=0;i<=P.n;i+=5) path.push(P.X[i],P.Y[i],P.Z[i]); W.open(e,t,path);
    F={W,w,K,P,Sc,sEnd,ms:still?STILL*1000:ms,t:0,still,done:p&&p.done||null,e,g,kind:K?"camp":"over",site:W.site,s:0,n:0,cx:W.cx,cz:W.cz,cy:W.hf(W.cx,W.cz)+3,hid:false}; if(K&&still) F.sS=30;
    return {ms:Math.round(F.ms),kind:F.kind,site:F.site,still}; }
  function step(dt,cam,tgt){
    if(!F) return; if(V.world!==F.w||V.mode!=="gate"){ stop("race"); return; } F.t+=F.n++<3?Math.min(dt,0.035):dt; const K=F.K, P=F.P, t=F.still?0:F.t; if(F.t*1000>=F.ms){ stop("end"); return; }   /* (the director's own gate picture is in cam and tgt already; the first frames send the camp to the GPU: their time does not count) */
    let s, w; if(K){ const tc=F.Sc/K.v; s=F.still?F.sS:t<tc?t*K.v:F.Sc+run((t-tc)/K.end,K.end,K.v,F.sEnd); w=sstep(F.Sc-16,F.Sc+F.sEnd*0.6,s); } else { s=run(t/OVER,OVER,1.25*P.L/OVER,P.L); w=sstep(P.L*0.3,P.L*0.92,s); }
    F.s=s; const fE=cam.fov, u=s/P.L, k=sstep(0.7,1,u), asp=V.W/Math.max(1,V.H); at(P,s,a); a.x+=(cam.position.x-F.e.x)*k; a.y+=(cam.position.y-F.e.y)*k; a.z+=(cam.position.z-F.e.z)*k;
    if(F.still&&K) a.y+=2.6;
    /* where it looks: along the camp road with a slow glance to either side (or at the middle of the track), then at the gate */
    if(K){ const R=F.W.lane, sr=K.from+((K.to||R.L)-K.from)*Math.min(1.4,s/Math.max(1,F.Sc))+25, i=clamp(Math.round(sr),0,R.L), ov=Math.max(0,sr-R.L), x=R.x[i]+R.tx[i]*ov, z=R.z[i]+R.tz[i]*ov; b.set(x-a.x,F.W.hf(x,z)+(F.still?1.2:1.7)-a.y,z-a.z); const y=0.27*Math.sin(t*0.98+0.5)*(1-w), c=Math.cos(y), n=Math.sin(y), bx=b.x*c-b.z*n; b.z=b.x*n+b.z*c; b.x=bx; }
    else b.set(F.cx-a.x,F.cy-a.y,F.cz-a.z);
    b.normalize(); dir.set(tgt.x-a.x,tgt.y-a.y,tgt.z-a.z); const D=dir.length()||1; dir.multiplyScalar(1/D); dir.lerp(b,1-w).normalize();
    const f0=K?(F.still?52:57):50, fA=asp<1?clamp(2*Math.atan(Math.tan(f0*PI/360)/Math.max(0.78,Math.pow(asp,0.55)))*180/PI,30,82):f0, fv=fA+(fE-fA)*w; cam.position.copy(a); tgt.set(a.x+dir.x*30,a.y+dir.y*30,a.z+dir.z*30); cam.lookAt(tgt); if(Math.abs(cam.fov-fv)>1e-3) cam.fov=fv;
    /* (brief 91) the gate's own picture has its lens shifted, so that the row stands beside the panels (r3d-cams.js: the projection's elements 8 and 9, set just before this). The shift comes in as the lens turns to the gate, none
       on the way, all of it at the end: it was lost with every change of the lens and came back in one frame when that ended, and the whole picture hopped 184 pixels aside */
    const pe=cam.projectionMatrix.elements, sx=pe[8]*w, sy=pe[9]*w; cam.updateProjectionMatrix(); if(sx||sy){ pe[8]=sx; pe[9]=sy; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); }
    if(K){ const l=Math.hypot(dir.x,dir.z)||1; F.W.wave(a.x,a.z,dir.x/l,dir.z/l,1-0.8*sstep(F.Sc+F.sEnd*0.35,F.Sc+F.sEnd*0.9,s)); }
    /* the riders are drawn only while the gate can be in the picture and near enough to make them out (8 pixels tall at 130 m) */
    const R=o.riders(), g=F.g; if(R&&R.grp){ const gx=g.x-a.x, gy=g.y-a.y, gz=g.z-a.z, d=Math.sqrt(gx*gx+gy*gy+gz*gz), hf=Math.atan(Math.tan(fv*PI/360)*Math.sqrt(1+asp*asp)), off=Math.acos(clamp((gx*dir.x+gy*dir.y+gz*dir.z)/Math.max(1,d),-1,1)), hide=d>130||d>45&&off>hf+Math.asin(Math.min(1,34/d))+0.05; if(hide!==F.hid){ F.hid=hide; R.grp.visible=!hide; } } }
  function stop(why){ if(!F) return false; const f=F; F=null; const R=o.riders(); if(f.hid&&R&&R.grp) R.grp.visible=true; if(f.done){ const d=f.done; setTimeout(()=>{ try{ d(why||"stop"); }catch(e){} },0); } return true; }
  return {get on(){ return !!F; },start,step,stop,state:()=>F?{t:+F.t.toFixed(2),ms:Math.round(F.ms),kind:F.kind,s:+F.s.toFixed(1),L:F.P.L,hid:F.hid}:null,path:()=>F?F.P:null};
}
