/* MOTOCROSS WAR 3D - THE MINUTES BEFORE THE RACE, OUTDOORS (brief 118, the CEO 2026-12-24: "For Unadilla, the cameras should, before the race, they should point to everybody who's camping out"; the audit of 2026-12-27:
   "make each place its own": the owner's list was the camps of Unadilla and RedBud, Southwick's sand, Washougal's firs, Budds Creek's hill). At the first race of a round at a REAL place (r3d-outdoor.js ctx.fly) the page asks for it
   at the gate (race3d.js V.flight): one show of four to six shots of three to four seconds, every one a hard cut, the last one flying into the gate's own picture:
     walk  - at head height down the camp road, the lens glancing from side to side        fly   - low and fast over the camp road
     fire  - along the road past one front pitch's fire ring, its people turning to the lens   kids  - behind a child on a pit bike (or a dog) on the camp road
     fans  - from the track's edge over to the people on the bank, a long lens              land  - a slow rise toward what the place is known for (its hill, its firs, its sand, its mountains)
     gate  - the way into the gate's picture (from outside, over the track, when the place has no camp).
   Which of them, and in which order, comes from the place (data/culture-places.js), its year and how many times the show has run in this session: the first shot is always the camp; no two shows have the same order. Every place with
   a car park has a camp (r3d-camp.js flyPlan); the caption over the picture says what the shot shows (the place's own words). Reduce effects: one still picture for 4 seconds.
   It is only a camera: it never touches the race clock, the model, the riders' places or Math.random (rngf, seeded by the year, the place and the count). A press ends it (race3d.js V.flightStop). Nothing is allocated per frame.
   createFlight({view, target, riders, motion}) -> {on, start({done(why)}) -> {ms, kind, site, shots} | null, step(dt, cam, target), stop(why), state()} */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;
import {clamp,sstep,rngf} from "./r3d-util.js";
import {pitchFire} from "./r3d-camp.js";
import {markShot} from "./r3d-marks.js";   /* (2026-12-27) a look at what the place has that no other place has: its hill's board, its food, its state's flag */
const PI=Math.PI, STILL=4, OVER=5.6;
let COUNT=0;
const ease=k=>k*k*(3-2*k), lerp=(a,b,k)=>a+(b-a)*k;
const hashS=s=>{ let h=2166136261; s=String(s); for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); } return h>>>0; };
/* the words over the picture: one per kind of shot (the place's own, data/culture-places.js) */
const CAPKEY={walk:"camp",fly:"camp",fire:"fire",kids:"kids",fans:"fans",land:"land",gate:"gate",over:"gate"};

export function createFlight(o){
  let F=null; const dir=new THREE.Vector3(), a=new THREE.Vector3(), b=new THREE.Vector3(), V=o.view, S1=new THREE.Vector3(), S2=new THREE.Vector3(), o5=[0,0,0,0,0], fo={};
  /* the path into the gate: a smooth line through the points, one row every half metre, its height kept over the ground */
  function table(pts,W,minH){ const cv=new THREE.CatmullRomCurve3(pts,false,"centripetal"), n=Math.max(8,Math.round(cv.getLength()*2)), sp=cv.getSpacedPoints(n), X=new Float32Array(n+1), Y=new Float32Array(n+1), Z=new Float32Array(n+1), e=pts[pts.length-1];
    for(let i=0;i<=n;i++){ X[i]=sp[i].x; Z[i]=sp[i].z; Y[i]=Math.max(sp[i].y,W.hf(X[i],Z[i])+minH); } const T=new Float32Array(n+1); for(let r=0;r<4;r++){ T.set(Y); for(let i=0;i<=n;i++){ let s=0; for(let k=-7;k<=7;k++) s+=T[clamp(i+k,0,n)]; Y[i]=s/15; } } const d=e.y-Y[n]; for(let i=0;i<=n;i++) Y[i]+=d*sstep(0.55,1,i/n);
    return {n,X,Y,Z,L:n/2}; }
  const at=(P,s,out)=>{ const f=clamp(s*2,0,P.n), i=Math.min(P.n-1,f|0), u=f-i; return out.set(P.X[i]+(P.X[i+1]-P.X[i])*u,P.Y[i]+(P.Y[i+1]-P.Y[i])*u,P.Z[i]+(P.Z[i+1]-P.Z[i])*u); };
  const run=(u,T,v,S)=>(u*u*u-2*u*u+u)*T*v+(3*u*u-2*u*u*u)*S;   /* from speed v to a standstill, S metres in T seconds */

  /* ---------------- the shots. Each: {k: kind, dur, fov, wave (1 = the people look at the lens), eye(u, out), aim(u, out), init()} (u: 0..1 through the shot; eye and aim write a Vector3) ---------------- */
  /* (2026-12-28, the CEO: "going through the campground ... it's really choppy": the road is a table with one row per metre and its at() gives the nearest row: the lens stood still and then jumped a whole metre, six to eleven times
     a second. Now the place between two rows; and the ground under the lens and under what it looks at is the mean of the ground round it, so no tussock and no rut lifts the picture) */
  const rowAt=(R,s)=>{ s=clamp(s,0,R.L); const i=Math.min(R.L-1,Math.floor(s)), u=s-i, p=R.at(i), q=R.at(i+1); for(let k=0;k<4;k++) p[k]+=(q[k]-p[k])*u; return p; };
  const soft=(W,x,z,r)=>{ let h=W.hf(x,z)*2; for(let k=0;k<8;k++){ const c=Math.cos(k*PI/4), s=Math.sin(k*PI/4); h+=W.hf(x+c*r,z+s*r)+W.hf(x+c*r*0.5,z+s*r*0.5); } return h/18; };
  function roadAt(R,s,off,out){ const r=rowAt(R,s); return out.set(r[0]-r[3]*off,0,r[1]+r[2]*off); }
  function shotWalk(c,rnd,fast){ const R=c.R, W=c.W, v=fast?11:6.5, dur=fast?3.8:3.6, len=Math.min(v*dur,R.L-10), dn=rnd()<0.5?1:-1, s0=3+rnd()*Math.max(1,R.L-len-8), side=rnd()<0.5?1:-1, gl=rnd()<0.5?1:-1, ph=rnd()*6, h0=fast?6.4:1.75, h1=fast?5.0:1.8, sa=u=>dn>0?s0+len*u:s0+len-len*u;
    return {k:fast?"fly":"walk",dur,fov:fast?57:54,wave:1,
      eye(u,out){ roadAt(R,sa(u),side*(fast?0.4:1.3),out); out.y=soft(W,out.x,out.z,2.5)+lerp(h0,h1,u)+(fast?0:Math.sin(u*dur*5.2)*0.035); return out; },
      aim(u,out){ const la=fast?26:15, g=fast?6*Math.sin(u*2.2+ph):gl*lerp(-9,9,ease(u)); roadAt(R,sa(u)+dn*la,g,out); out.y=soft(W,out.x,out.z,4)+(fast?1.4:1.55); return out; }}; }
  function shotFire(c,rnd){ const R=c.R, W=c.W, fr=c.plan.list.filter(p=>p.row===0&&p.s>6&&p.s<R.L-6); if(!fr.length) return null; const p=fr[(rnd()*fr.length)|0], fp=pitchFire(p), dn=rnd()<0.5?1:-1, sg=p.side, dur=3.6, sw=9, bob=rnd()*6;
    return {k:"fire",dur,fov:44,wave:1,
      eye(u,out){ roadAt(R,p.s-dn*sw+dn*2*sw*u,sg*1.7,out); out.y=soft(W,out.x,out.z,2.5)+lerp(1.7,2.15,u); return out; },
      aim(u,out){ out.set(fp[0],0,fp[1]); out.y=W.hf(fp[0],fp[1])+1.0+Math.sin(u*2+bob)*0.12; return out; }}; }
  function shotKids(c,rnd){ const M=c.W.life; if(!M||!M.list.some(m=>m.sp>0&&m.k<2)) return null; const W=c.W; let mi=-1, side=rnd()<0.5?1:-1;
    return {k:"kids",dur:3.4,fov:46,wave:0,
      init(){ let best=-1e9, bi=-1, T=W.uT.value; M.list.forEach((m,i)=>{ if(!m.sp||m.k>1) return; const q=m.ph+T*m.sp/(2*m.len), f=q-Math.floor(q), rem=((f<0.5?0.5:1)-f)*2*m.len/m.sp-(m.k===0?0:1.5); if(rem>best){ best=rem; bi=i; } }); mi=bi; },
      eye(u,out){ M.at(mi,W.uT.value,o5); const hx=o5[2], hz=o5[3]; const bk=M.list[mi].k===0?2.6:2.0, lt=M.list[mi].k===0?4.4:3.6; out.set(o5[0]-hx*bk-hz*side*lt,0,o5[1]-hz*bk+hx*side*lt);   /* (from the side, a little behind: the card is seen side-on) */ out.y=soft(W,out.x,out.z,2)+lerp(1.25,1.6,u); return out; },
      aim(u,out){ M.at(mi,W.uT.value,o5); out.set(o5[0]+o5[2]*1.5,0,o5[1]+o5[3]*1.5); out.y=soft(W,out.x,out.z,1.5)+0.65; return out; }}; }
  function shotFans(c,rnd){ const W=c.W, SI=W.site0, cr=SI&&SI.crowd||[]; if(!cr.length||!W.frame||!W.Lm) return null; const g=c.g; let list=cr.map(q=>{ const P=q.p, cx=P.reduce((s,t)=>s+t[0],0)/P.length, cz=P.reduce((s,t)=>s+t[1],0)/P.length; return {cx,cz,d:Math.hypot(cx-g.x,cz-g.z)}; }).sort((p,q)=>p.d-q.d); list=list.slice(0,Math.min(3,list.length)); const T=list[(rnd()*list.length)|0], F0=W.frame, tmp={};
    /* the place on the track from which the people can be seen over the dirt: near them, the lens a little up, nothing of the ground standing in the line */
    const seen=(x,z)=>{ const y0=W.hf(x,z)+1.9, y1=W.hf(T.cx,T.cz)+1.5, n=18; for(let k=1;k<n;k++){ const q=k/n, px=x+(T.cx-x)*q, pz=z+(T.cz-z)*q; if(y0+(y1-y0)*q<W.hf(px,pz)+0.25) return false; } return true; };
    const cand=[]; for(let s=0;s<W.Lm;s+=6){ const f=F0(s,tmp), d=Math.hypot(f.x-T.cx,f.z-T.cz); if(d>8&&d<95) cand.push([d,s]); } cand.sort((p,q)=>p[0]-q[0]); let bs=-1; for(const q of cand){ const s0=q[1]; let ok=true; for(let k=-2;k<=2;k++){ const f=F0(s0+k*6,tmp); if(!seen(f.x,f.z)){ ok=false; break; } } if(ok){ bs=s0; break; } } if(bs<0) return null;
    const dn=rnd()<0.5?1:-1, v=4.2, dur=3.6, sa=u=>bs+dn*(-v*dur/2+v*dur*u); let top=-1e9; for(let k=-2;k<=10;k++){ const s=sa(k/8), f=F0(s,tmp); top=Math.max(top,W.hf(f.x,f.z),W.dirt?W.dirt(s):-1e9); }   /* (the highest dirt under the lens' way: it stood inside a jump, a black picture) */
    return {k:"fans",dur,fov:34,wave:1,
      eye(u,out){ const f=F0(sa(u),tmp); out.set(f.x,0,f.z); out.y=top+1.75; return out; },
      aim(u,out){ out.set(T.cx,0,T.cz); out.y=W.hf(T.cx,T.cz)+1.55; return out; }}; }
  /* a slow rise toward the feature the place is known for: its highest ground (a hill, a ridge, mountains), else its woods, else the middle of the track */
  function shotLand(c,rnd){ const W=c.W, SI=W.site0, view=(c.cul&&c.cul.view)||"farm", cx=W.cx, cz=W.cz; let fx=cx, fz=cz, hb=W.hf(cx,cz)+12, hm=W.hf(cx,cz);
    if(view==="firs"||view==="oaks"){ const w=SI&&SI.woods||[]; let bd=1e9; for(const q of w){ if(q.t&&/scrub/.test(q.t)) continue; const P=q.p, px=P.reduce((s,t)=>s+t[0],0)/P.length, pz=P.reduce((s,t)=>s+t[1],0)/P.length, d=Math.hypot(px-cx,pz-cz); if(d>60&&d<bd){ bd=d; fx=px; fz=pz; } } }
    else { for(let z=W.z0;z<=W.z1;z+=24) for(let x=W.x0;x<=W.x1;x+=24){ const h=W.hf(x,z), d=Math.hypot(x-cx,z-cz); if(d>70&&d<330&&h>hb){ hb=h; fx=x; fz=z; } } }
    let dx=fx-cx, dz=fz-cz, dl=Math.hypot(dx,dz); if(dl<20){ const g=c.g; dx=g.x-cx+1; dz=g.z-cz; dl=Math.hypot(dx,dz)||1; } dx/=dl; dz/=dl; const sd=rnd()<0.5?1:-1, back=Math.min(110,dl*0.5+60), dur=3.9, up=view==="peaks"?18:view==="sand"?14:22;
    return {k:"land",dur,fov:view==="peaks"?46:50,wave:1,
      eye(u,out){ const px=cx-dx*back-dz*sd*(30-60*u*0.5), pz=cz-dz*back+dx*sd*(30-60*u*0.5); out.set(px+dx*60*u,0,pz+dz*60*u); out.y=soft(W,out.x,out.z,9)+lerp(4,up,ease(u)); return out; },
      aim(u,out){ out.set(lerp(cx,fx,0.55+0.35*u),0,lerp(cz,fz,0.55+0.35*u)); out.y=Math.max(soft(W,out.x,out.z,12),hm)+lerp(2,view==="peaks"?36:12,ease(u)); return out; }}; }
  /* the last shot: down on the gate's own picture from behind it (the way over the track for a place with no camp) */
  function shotGate(c,over){ const W=c.W, e=c.e, g=c.g, th=g.th||0, fx=Math.cos(th), fz=Math.sin(th), back=over?150:74, v3=(x,z,h)=>new THREE.Vector3(x,W.hf(x,z)+h,z);
    const hx=c.t.x-e.x, hz=c.t.z-e.z, hl=Math.hypot(hx,hz)||1, bx=-hx/hl, bz=-hz/hl, side=c.side;
    const A=v3(e.x+bx*back-bz*side*(over?60:14),e.z+bz*back+bx*side*(over?60:14),0); A.y=Math.max(A.y+(over?60:11),e.y+(over?30:9)); const M=v3((A.x+e.x)/2,(A.z+e.z)/2,0); M.y=Math.max(M.y+(over?26:5),e.y+(over?14:5));
    const P=table([A,M,e.clone()],W,over?9:4), dur=over?OVER:4.2;
    return {k:over?"over":"gate",dur,fov:50,wave:over?0:1,P,fin:true,v:over?1.25*P.L/dur:1.0*P.L/dur,
      eye(u,out){ const s=run(u,dur,this.v,P.L); at(P,s,out); return out; }, aim(u,out){ return out; }}; }

  function start(p){
    stop("again"); const w=V.world, W=w&&w.ctx&&w.ctx.fly, g=V.gate; if(!W||!W.real||V.mode!=="gate"||!g) return null;
    const MXG=(typeof window!=="undefined"?window:globalThis).MXWar||{}, CP=MXG.CulturePlaces, cul=CP&&CP.out[W.site]||null, still=o.motion()!=="full";
    const e=V.cam.position.clone(), t=o.target().clone(), n=++COUNT, rnd=rngf(hashS((W.year||0)+"|"+W.site+"|"+(W.key||"")+"|"+n)), R=W.lane, camp=!!(R&&W.plan&&W.plan.list.length>=10&&R.L>=30);
    const c={W,g,e,t,R,plan:W.plan,cul,side:((e.x-W.cx)*-Math.sin(g.th||0)+(e.z-W.cz)*Math.cos(g.th||0))>0?-1:1}, shots=[];
    if(!camp){ /* no camp road: what the place has: its land, its fans, then over the track to the gate */
      const L=shotLand(c,rnd), Fa=shotFans(c,rnd), Mk=markShot(c,rnd), A=[L,Mk,Fa].filter(Boolean); if(A.length>2) A.shift(); for(const s of A) shots.push(s); shots.push(shotGate(c,true)); }   /* (the place's mark takes the land's turn: never more cuts than before) */
    else {
      const first=rnd()<0.5?shotWalk(c,rnd,false):shotWalk(c,rnd,true); shots.push(first); { const m=markShot(c,rnd); if(m) shots.push(m); }
      const pool=[()=>shotFire(c,rnd),()=>shotKids(c,rnd),()=>shotFans(c,rnd),()=>shotLand(c,rnd),()=>shotWalk(c,rnd,rnd()<0.5),()=>shotFire(c,rnd),()=>shotKids(c,rnd)];
      for(let i=pool.length-1;i>0;i--){ const j=(rnd()*(i+1))|0, q=pool[i]; pool[i]=pool[j]; pool[j]=q; }   /* (shuffled: the order is the year's and the count's) */
      const want=3+(rnd()<0.45?1:0), kinds={}; kinds[first.k]=1; for(const f of pool){ if(shots.length>=want+1) break; const s=f(); if(!s||(kinds[s.k]&&s.k!=="walk"&&s.k!=="fly")) continue; kinds[s.k]=(kinds[s.k]||0)+1; if(kinds[s.k]>1&&shots.length>1&&shots[shots.length-1].k===s.k) continue; shots.push(s); }
      shots.push(shotGate(c,false)); }
    if(still){ const s=shots[Math.min(shots.length-2,0)]||shots[0]; shots.length=0; if(s&&!s.fin) shots.push(s); else shots.push(shotGate(c,true)); }
    let ms=0; shots.forEach(s=>{ s.t0=ms; ms+=(still?STILL:s.dur)*1000; if(still) s.dur=STILL; });
    /* the path the culling must keep clear: every shot's eye, a few points each */
    const path=[]; shots.forEach(s=>{ if(s.init) s.init(); for(let i=0;i<=8;i++){ s.eye(i/8,S1); path.push(S1.x,S1.y,S1.z); } if(s.clear) s.clear(path); });
    if(W.life&&W.life.list&&shots.some(s=>s.k==="kids")){ const R2=W.lane; for(let q=0;q<R2.L;q+=10){ const r=R2.at(q); path.push(r[0],W.hf(r[0],r[1])+1.4,r[1]); } }
    W.open(e,t,path);
    F={W,w,shots,si:-1,ms,t:0,still,done:p&&p.done||null,e,g,cul,kind:camp?"camp":"over",site:W.site,n:0,pick:n,hid:false,cap:"",base:null,date:p&&p.date||""}; if(W.life) W.life.tick(W.uT.value);
    return {ms:Math.round(ms),kind:F.kind,site:F.site,still,shots:shots.map(s=>s.k)}; }

  function caption(k,key){ const el=(typeof document!=="undefined")&&(document.getElementById("flyCap")||document.getElementById("mxpFly")); if(!el) return false; const sp=el.querySelector("span"); if(!sp) return false; if(F.base==null) F.base=sp.textContent.replace(/\s*\u00b7\s*The campground\s*$/,"");
    const CP=(typeof window!=="undefined"?window:globalThis).MXWar&&MXWar.CulturePlaces, txt=CP&&F.cul?CP.line(F.cul,key,F.date,F.pick):null; sp.textContent=F.base+(txt?" \u00b7 "+txt:(F.kind==="camp"?" \u00b7 The campground":"")); return true; }
  function step(dt,cam,tgt){
    if(!F) return; if(V.world!==F.w||V.mode!=="gate"){ stop("race"); return; } F.t+=F.n++<3?Math.min(dt,0.035):dt; const W=F.W; if(F.t*1000>=F.ms){ stop("end"); return; }   /* (the director's own gate picture is in cam and tgt already; the first frames send the camp to the GPU: their time does not count) */
    const tm=F.t*1000; let i=F.shots.length-1; while(i>0&&F.shots[i].t0>tm) i--; const sh=F.shots[i], u=F.still?0.5:clamp((tm-sh.t0)/(sh.dur*1000),0,1), asp=V.W/Math.max(1,V.H);
    if(i!==F.si){ F.si=i; if(sh.init) sh.init(); F.capK=sh.k; F.capOK=false; }
    if(!F.capOK) F.capOK=caption(F.capK,sh.cap||CAPKEY[F.capK]||"camp");   /* (the page puts its line up just after the first frame: asked again until it is there) */
    if(W.life) W.life.tick(W.uT.value);
    let w=0, fv=sh.fov; const fE=cam.fov;
    if(sh.fin){ const P=sh.P, S=run(u,sh.dur,sh.v,P.L); at(P,S,a); w=sstep(P.L*0.3,P.L*0.92,S); const k=sstep(0.7,1,S/P.L); a.x+=(cam.position.x-F.e.x)*k; a.y+=(cam.position.y-F.e.y)*k; a.z+=(cam.position.z-F.e.z)*k;
      b.set(W.cx-a.x,W.hf(W.cx,W.cz)+3-a.y,W.cz-a.z); b.normalize(); dir.set(tgt.x-a.x,tgt.y-a.y,tgt.z-a.z); const D=dir.length()||1; dir.multiplyScalar(1/D); dir.lerp(b,1-w).normalize(); }
    else { sh.eye(u,a); sh.aim(u,b); a.y=Math.max(a.y,W.hf(a.x,a.z)+1.3); b.sub(a); b.normalize(); dir.copy(b); }
    const fA=asp<1?clamp(2*Math.atan(Math.tan(sh.fov*PI/360)/Math.max(0.78,Math.pow(asp,0.55)))*180/PI,30,82):sh.fov; fv=fA+(fE-fA)*w;
    cam.position.copy(a); tgt.set(a.x+dir.x*30,a.y+dir.y*30,a.z+dir.z*30); cam.lookAt(tgt); if(Math.abs(cam.fov-fv)>1e-3) cam.fov=fv;
    /* (brief 91) the gate's own picture has its lens shifted, so that the row stands beside the panels (r3d-cams.js: the projection's elements 8 and 9, set just before this). The shift comes in as the lens turns to the gate, none
       on the way, all of it at the end */
    const pe=cam.projectionMatrix.elements, sx=pe[8]*w, sy=pe[9]*w; cam.updateProjectionMatrix(); if(sx||sy){ pe[8]=sx; pe[9]=sy; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); }
    if(sh.wave){ const l=Math.hypot(dir.x,dir.z)||1; W.wave(a.x,a.z,dir.x/l,dir.z/l,sh.fin?1-0.8*sstep(0.3,0.95,u):1); }
    /* the riders are drawn only while the gate can be in the picture and near enough to make them out (8 pixels tall at 130 m) */
    const R=o.riders(), g=F.g; if(R&&R.grp){ const gx=g.x-a.x, gy=g.y-a.y, gz=g.z-a.z, d=Math.sqrt(gx*gx+gy*gy+gz*gz), hf=Math.atan(Math.tan(fv*PI/360)*Math.sqrt(1+asp*asp)), off=Math.acos(clamp((gx*dir.x+gy*dir.y+gz*dir.z)/Math.max(1,d),-1,1)), hide=d>130||d>45&&off>hf+Math.asin(Math.min(1,34/d))+0.05; if(hide!==F.hid){ F.hid=hide; R.grp.visible=!hide; } } }
  function stop(why){ if(!F) return false; const f=F; F=null; const R=o.riders(); if(f.hid&&R&&R.grp) R.grp.visible=true; if(f.done){ const d=f.done; setTimeout(()=>{ try{ d(why||"stop"); }catch(e){} },0); } return true; }
  return {get on(){ return !!F; },start,step,stop,state:()=>F?{t:+F.t.toFixed(2),ms:Math.round(F.ms),kind:F.kind,shot:F.si,k:F.si>=0?F.shots[F.si].k:"",shots:F.shots.map(s=>s.k+":"+(s.dur).toFixed(1)).join(","),s:0,L:0,hid:F.hid}:null,path:()=>null};
}
