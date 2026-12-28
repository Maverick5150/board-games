/* MOTOCROSS WAR 3D - THE POST-RACE SHOW'S CLIPS (number 14, helper A; the CEO, 2026-12-26: "we really should work on the post-game show ... This way they can show the close finishes that weren't captured").
   V.clip(spec) plays any piece of the race AGAIN, from the model's own clock, from a NEW camera that suits its kind (the live picture and the instant replay ring are not used: the race is a function of the clock, so any moment of the whole
   race can be shown, also the one the live picture missed). VIEW ONLY: nothing the model has, no result, no saved race, no announcer line is touched; when the clip ends every rider is placed where the game's clock has him, as for a race picked up again.
     spec = {k:"finish"|"pass"|"lead"|"fall"|"holeshot"|"win"|..., tm (ms of the race clock: the moment itself), t0, t1 (ms: the outer limits the show wants), a, d (seats, -1 none), slow (the slow-motion rate, 0.3 default; 1 = none), why}
     -> promise(true when it was played, false when it could not: no model, reduced motion, a clip already on, no camera found). V.clipStop() ends it at once. V.clipInfo() -> {k, pass, of, ct (race ms), t (s of the clip), rate}.
   A CLIP IS A LIST OF PASSES: each pass has its own lens and its own span of the race clock (a close finish: the action lens beyond the line, then the high side lens at the line and again the last second in slow motion, "who was ahead");
   a pass begins with a jump of the clock (every rider is placed at once, the pack settles in the first second: a pass begins 3 s before its moment).
   THE LENS IS FOUND BEFORE THE CLOCK MOVES (a search of a few ms a frame, never more than 5 ms: the live picture goes on meanwhile), so a clip begins without a stall.
   V.seen() = WHAT THE LIVE PICTURE SHOWED, for Show.moments (r3d-show.js sampled at 10 Hz, small, nothing allocated per frame): seen.share(seatA, seatB, t0ms, t1ms) -> 0..1, the share of that time in which the riders were in the frame (at least a
   twelfth of its height tall); seatB < 0 = one rider; seen.n = samples kept; seen.hz. No sample = not seen.
   createShow({view, cams, tm, seek, motion, now, where, fin}) -> {on, ct, pre(dt), sample(cam), clip(spec), stop(why), info(), seen}. */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;
import {clamp,sstep,clearDist} from "./r3d-util.js";
import {pitsOf,setView} from "./r3d-pits.js";   /* (the programme's pits set: built in slices once the show after the race begins) */
import {inTheWay} from "./r3d-props.js";   /* (the programme: what stands between a clip's lens and its riders is left out of that shot, as the live cameras do) */
const GL=typeof window!=="undefined"?window:globalThis;
const PI=Math.PI, R2D=180/PI, lerp=(a,b,t)=>a+(b-a)*t;
const HZ=10, NMAX=24000, BUDGET=5;   /* the seen ring: 24,000 tenths of a second = 40 minutes of race; ms of lens search a frame */
const fol=(x,to,tau,dt)=>x+(to-x)*(1-Math.exp(-dt/Math.max(1e-3,tau)));
const wr=a=>a>PI?a-2*PI:a<-PI?a+2*PI:a;

export function createShow(o){
  const V=o.view, CAMS=o.cams, Co=()=>GL.MXWar.Course, V3=THREE.Vector3; setView(V);
  let CL=null;   /* the clip that is on or being prepared */
  const talking=()=>{ try{ const T=GL.MXWar&&GL.MXWar.ShowTalk; return T&&T.talking?(+T.talking()||0):0; }catch(e){ return 0; } };   /* (a line of the play on the screen is being said, or comes within a moment: booth.js) */

  /* ---------------- WHAT THE LIVE PICTURE SHOWED: bit i of word 2k / 2k+1 = rider i (the view's own order) was in the frame in the tenth of a second k ---------------- */
  const SB=new Uint32Array(NMAX*2); let sK=-1, sTm=null, sN=0, sLo=1e9;
  const seen={hz:HZ,get n(){ return sN; },
    share(a,b,t0,t1){ const rs=V.rs, ia=rs.findIndex(r=>r.seat===a), ib=b==null||b<0?-1:rs.findIndex(r=>r.seat===b); if(ia<0||t1<=t0) return 0;
      const k0=Math.max(0,Math.floor(t0/1000*HZ)), k1=Math.min(NMAX-1,Math.floor(t1/1000*HZ)); if(k1<k0) return 0; let n=0, h=0;
      for(let k=k0;k<=k1;k++){ n++; const lo=SB[k*2], hi=SB[k*2+1], A=ia<32?(lo>>>ia)&1:(hi>>>(ia-32))&1, B=ib<0?1:ib<32?(lo>>>ib)&1:(hi>>>(ib-32))&1; if(A&&B) h++; }
      return n?h/n:0; } };
  function sample(cam){
    if(CL&&CL.seeked&&CL.sp.G) return;   /* (a clip of another race: the live race's record of what was shown stays as it is) */
    const tm=o.tm(); if(tm!==sTm){ sTm=tm; SB.fill(0); sK=-1; sN=0; sLo=1e9; }
    const T=+V.T||0, k=Math.floor(T*HZ); if(k<0||k>=NMAX||k===sK||CAMS.replaying()||V.mode!=="race") return; sK=k;
    cam.updateMatrixWorld(); const m=cam.matrixWorldInverse.elements, tn=Math.tan(cam.fov*PI/360), as=cam.aspect||1.78, rs=V.rs; let lo=0, hi=0;
    for(let i=0;i<rs.length&&i<64;i++){ const r=rs[i], p=r.pos; if(!p||r.gone&&!r.crash) continue; const z=-(m[2]*p.x+m[6]*p.y+m[10]*p.z+m[14]); if(z<0.8) continue;
      const x=(m[0]*p.x+m[4]*p.y+m[8]*p.z+m[12])/(z*tn*as), y=(m[1]*p.x+m[5]*p.y+m[9]*p.z+m[13])/(z*tn); if(Math.abs(x)>0.96||Math.abs(y)>0.96||1.85/(2*z*tn)<0.083) continue; if(i<32) lo|=1<<i; else hi|=1<<(i-32); }
    SB[k*2]=lo>>>0; SB[k*2+1]=hi>>>0; sN++; }

  /* ---------------- the places a lens may stand ---------------- */
  const tA={}, tB={}, q1=new V3();
  const minH=cd=>cd>=0.95?0:cd>=0.35?1.8:4.2, tight=cd=>cd>=0.95?0:cd>=0.35?0.5:1.6;   /* (as r3d-finish.js: beside a lane a lens looks over the riders, over a lane it hangs well above them) */
  const roadPt=(s,lat,h,out)=>{ const C=V.C, K=Co(), w=K.wrap(C,s), l=K.frame(C,w,tB), g=K.ground(C,w,lat); return out.set(l.x-Math.sin(l.th)*lat,g+h,l.z+Math.cos(l.th)*lat); };
  const flagStand=(q,p)=>{ const f=V.world&&V.world.fin&&V.world.fin.flagAt; if(!f) return false; const dx=p.x-q.x, dz=p.z-q.z, L2=dx*dx+dz*dz||1, t=clamp(((f.x-q.x)*dx+(f.z-q.z)*dz)/L2,0,1); return t<0.97&&Math.hypot(q.x+dx*t-f.x,q.z+dz*t-f.z)<1.35&&q.y+(p.y-q.y)*t<f.y+1.9; };   /* (the flagger's stand in the line of sight) */
  /* the finish arch's two legs (r3d-cams.js keeps them on the finish: found by the first look it takes): a leg across the sight line, or a post filling a band of the frame close to the lens, spoils the picture */
  const legsOf=()=>{ const f=V.world&&V.world.fin; return f&&f.__legs||null; };
  const legPen=(q,P)=>{ const lg=legsOf(); if(!lg||!P.length) return 0; let n=0; for(let i=0;i<P.length;i++){ const p=P[i], dx=p.x-q.x, dz=p.z-q.z, L2=dx*dx+dz*dz||1, L=Math.sqrt(L2); for(let j=0;j<lg.length;j++){ const g=lg[j], t=clamp(((g.x-q.x)*dx+(g.z-q.z)*dz)/L2,0,1), vx=g.x-q.x, vz=g.z-q.z, d=Math.hypot(vx,vz);
      if(t>0.02&&Math.hypot(q.x+dx*t-g.x,q.z+dz*t-g.z)<1.1||d<9&&d>0.05&&(vx*dx+vz*dz)/(d*L)>0.9){ n++; break; } } } return n/P.length*6; };
  /* WHAT STANDS IN FRONT OF THE LENS (round 2: blocks and berms across the bottom of the picture): the solids near the spot (blocks, bales, signs: the cams' list, filtered once), and a few steps along the way to the riders: a block or a berm higher than the sight line less 0.15 m, or a dirt face at the lens, costs. */
  let nS=null, nSk="";
  const solidsAround=(x,z)=>{ const L=CAMS.solidList&&CAMS.solidList(), k=Math.round(x/6)+","+Math.round(z/6); if(!L) return null; if(nS&&nSk===k) return nS; nS=[]; nSk=k; for(let i=0;i<L.length;i+=4){ if(L[i+3]>0.5&&Math.hypot(L[i]-x,L[i+1]-z)<34) nS.push(L[i],L[i+1],L[i+2],L[i+3]); } return nS; };
  const fore=(q,P)=>{ if(!P.length) return 0; const S=solidsAround(q.x,q.z); let pen=0; const n=Math.min(3,P.length), st=Math.max(1,P.length/n|0);
    for(let u=0;u<n;u++){ const p=P[Math.min(P.length-1,u*st)], dx=p.x-q.x, dz=p.z-q.z, d=Math.hypot(dx,dz)||1, ux=dx/d, uz=dz/d;
      for(let t=1.2;t<d-2.5&&t<16;t+=1.4){ const x=q.x+ux*t, z=q.z+uz*t, y=q.y+(p.y-q.y)*t/d;
        if(S) for(let i=0;i<S.length;i+=4){ if(S[i+3]>y-0.15&&Math.abs(S[i]-x)<S[i+2]+0.15&&Math.abs(S[i+1]-z)<S[i+2]+0.15){ pen+=1; break; } }
        if(t<7&&CAMS.dirtTop(x,z)>y-0.9) pen+=1; } }
    return Math.min(4,pen*0.35); };
  /* A POLE IN THE MIDDLE OF THE PICTURE (the lead: "a pole stands in the middle of the picture and the rider is tiny"): tall thin things (sign posts, banner poles, the arch's legs, the flagman's stand) that fall in the middle
     of the frame, as the lens looks at tg, cost; the middle third costs most. */
  const poleCost=(q,tg)=>{ const S=solidsAround(q.x,q.z), ax=tg.x-q.x, az=tg.z-q.z, d=Math.hypot(ax,az)||1, ux=ax/d, uz=az/d, hf=2*Math.atan(Math.tan(clamp(2.15/Math.max(3,d)/0.38,0.14,0.7)/2)*1.78); let c=0;
    const one=(x,z,r,top)=>{ const dx=x-q.x, dz=z-q.z, u=dx*ux+dz*uz; if(u<1.2||u>d+14) return; const lat=Math.abs(dx*uz-dz*ux), a=Math.atan2(Math.max(0,lat-r),u); if(a<0.2*hf) c+=2.2; else if(a<0.36*hf) c+=0.7; };
    if(S) for(let i=0;i<S.length;i+=4){ const r=S[i+2]; if(r>1.1) continue; const top=S[i+3]-CAMS.terrainAt(S[i],S[i+1],0); if(top>2.4) one(S[i],S[i+1],r+0.1,top); }
    const lg=legsOf(); if(lg) for(let j=0;j<lg.length;j++) one(lg[j].x,lg[j].z,0.5,8);
    const fa=V.world&&V.world.fin&&V.world.fin.flagAt; if(fa) one(fa.x,fa.z,1.6,6);
    return Math.min(7,c); };
  const near=(q,P)=>{ let d=0; for(let i=0;i<P.length;i++) d+=Math.hypot(P[i].x-q.x,P[i].z-q.z); return d/Math.max(1,P.length); };   /* (the mean distance to the riders' places) */
  let sa1=1;   /* (the share of the FIRST man's points seen: set by seesW) */
  const seesW=(q,P,W,PA)=>{ let s=0, a=0, an=0; for(let i=0;i<P.length;i++){ const ok=!flagStand(q,P[i])&&CAMS.sees(q,P[i],0.12); if(ok) s+=W[i]; if(PA&&PA[i]){ an+=W[i]; if(ok) a+=W[i]; } } sa1=an>0?a/an:1; return s; };   /* (the first call sets the legs) */

  /* the lens for a pass: candidates {al: metres along the road from the spot, sd: the side, off: metres beyond the lane's edge, h: heights}; best by what it sees of P (weights W) and by taste (bias(q, al, off, h)).
     A generator: it yields after every place, the show's frame loop gives it a few ms at a time. The result goes to out.best */
  function* findLens(frameAt,al,off,hs,P,W,bias,out,PA,tg,side){
    const C=V.C; let bs=-1e9, best=null, all=0; for(let i=0;i<W.length;i++) all+=W[i];
    for(const a of al) for(const sd of (side?[side]:[-1,1])) for(const ofs of off){ const fa=frameAt(a), l=sd*((fa.hw||5)+ofs), p=CAMS.inFloor({x:fa.x-Math.sin(fa.th)*l,z:fa.z+Math.cos(fa.th)*l}), cd=clearDist(C,p.x,p.z)-0.1, g0=CAMS.terrainAt(p.x,p.z,fa.y);
      for(const h of hs){ if(h<minH(cd)) continue; const q=CAMS.safeCam(q1.set(p.x,g0+h,p.z),0.7), s=seesW(q,P,W,PA)/all, v=9*s-16*Math.max(0,0.93-sa1)-tight(cd)-legPen(q,P)-fore(q,P)-(tg?poleCost(q,tg):0)+bias(q,a,ofs,h,sd); if(v>bs){ bs=v; best={x:q.x,y:q.y,z:q.z,s,sa:sa1,sd,a,of:ofs,h,v}; } if(s>0.985) break; }
      yield; }
    out.best=best; return best; }

  /* A MOMENT SHOWN TWICE DOES NOT LOOK THE SAME (the post-race show, then the pre-race's look back at the same race): the lenses this record's moments were filmed from are remembered (the record, the kind, the time, the place); the next time the
     same moment is asked for (the same kind, within 4 s), a lens within 9 m of an earlier one costs 3: the other side, another height, another distance */
  const tm0=()=>o.tm0?o.tm0():o.tm(), tmOf=sp=>sp&&sp.G&&sp.G.tm||tm0();   /* (tm0: the race the page is in, also while a clip shows the men of another one: race3d.js THE CAST) */
  const USED=[]; let usedR=0; const RNO=new WeakMap(), raceNo=sp=>{ const t=tmOf(sp); if(!t) return 0; let n=RNO.get(t); if(!n){ n=++usedR; RNO.set(t,n); } return n; };
  const taboo=(sp,q)=>{ for(let i=0;i<USED.length;i++){ const u=USED[i]; if(u.g===raceNo(sp)&&u.k===sp.k&&Math.abs(u.tm-sp.tm)<4000&&Math.hypot(u.x-q.x,u.z-q.z)<9&&Math.abs(u.y-q.y)<4) return 5; } return 0; };
  const remember=(sp,P)=>{ for(const p of P) if(p.eye&&p.eye.x!=null){ USED.push({g:raceNo(sp),k:sp.k,tm:sp.tm,x:p.eye.x,y:p.eye.y,z:p.eye.z}); if(USED.length>80) USED.shift(); } };
  /* ---------------- the clip's clock: slow motion round the moment (the race is the model's, only the time it is shown in changes) ---------------- */
  const rateOf=(P,ct)=>{ if(!(P.slow<1)) return 1; const t=ct/1000, a=P.sa, b=P.sb; return 1-(1-P.slow)*sstep(a-0.45,a,t)*(1-sstep(b,b+0.45,t)); };

  /* ---------------- the rigs: a fixed lens that frames the riders ---------------- */
  const FR={az:0,ep:0,f:0,on:false,pass:-1,zd:0};   /* (zd: the way the lens has drifted in this shot, 0 none yet, 1 in (narrower), -1 out: it never turns back) */
  const asp=()=>V.W/Math.max(1,V.H);
  const wrf=(x,to,tau,dt)=>x+wr(to-x)*(1-Math.exp(-dt/Math.max(1e-3,tau)));
  /* THE RIG: the lens looks at the first man (P.subj[0]) so that he stands in the middle third of the picture, a good part of its height tall (P.fill), a little above the middle (the lower third's card sits under him);
     the second man only pulls the aim to his side as far as the first stays inside the middle third. The lens is a fixed point (the TV's action camera): it turns and zooms with him. ST is what a test reads (info().fr). */
  const ST={n:0,s0:9,s1:0,sm:0,x1:0,xm:0,small:0,edge:0,ny:0,nn:0,nx1:0,nyLo:9,nyHi:-9,sz:0,szN:0};
  /* the eye of a pass by its set-up (E2): a fixed lens, a crane that rises, an orbit round the two men, a lens that rides with a rider */
  const CH={px:0,pz:0,hx:1,hz:0,on:-1};
  function eyeOf(P,dt,snap,E,pa){
    const m=P.mode||"fix", u=clamp((CL.ct-P.from)/Math.max(1,P.to-P.from),0,1);
    if(m==="rise"){ const e=u*0.5+u*u*(3-2*u)*0.5, a=P.eye, b=P.e2; E.set(lerp(a.x,b.x,e),lerp(a.y,b.y,e),lerp(a.z,b.z,e)); return; }
    if(m==="orbit"){ let x=0,y=0,z=0,n=0; for(const i of P.subj){ const r=V.rs[i]; if(r&&r.pos&&(!r.gone||r.crash)){ x+=r.pos.x; y+=r.pos.y; z+=r.pos.z; n++; } } if(!n){ x=P.lx; y=P.ly; z=P.lz; n=1; } x/=n; y/=n; z/=n; const ang=P.a0+(P.a1-P.a0)*u;
      E.set(x+Math.cos(ang)*P.rad,y+P.oh-1,z+Math.sin(ang)*P.rad); try{ CAMS.safeCam(E,0.7); }catch(e){} return; }
    if(m==="chase"){ const r=V.rs[P.carry], p=r&&r.pos?r.pos:pa; if(!p){ E.set(P.lx,P.ly+2,P.lz); return; }
      if(snap||CH.on!==CL.pi*8+CL.seq){ CH.on=CL.pi*8+CL.seq; CH.px=p.x; CH.pz=p.z; CH.hx=Math.cos(P.h0||0); CH.hz=Math.sin(P.h0||0); }
      else if(dt>0){ const vx=(p.x-CH.px)/dt, vz=(p.z-CH.pz)/dt, sp=Math.hypot(vx,vz); if(sp>2.5&&sp<60){ const k=1-Math.exp(-dt/0.35); CH.hx+=(vx/sp-CH.hx)*k; CH.hz+=(vz/sp-CH.hz)*k; const hn=Math.hypot(CH.hx,CH.hz)||1; CH.hx/=hn; CH.hz/=hn; } CH.px=p.x; CH.pz=p.z; }
      E.set(p.x-CH.hx*P.back-CH.hz*P.side,p.y+P.up-0.4,p.z-CH.hz*P.back+CH.hx*P.side); try{ CAMS.safeCam(E,0.35); }catch(e){} return; }
    const c=P.eye; E.set(c.x,c.y,c.z); }
  function rigFrame(dt,snap,E,T,RG,sh){
    const P=CL&&CL.P&&CL.P[CL.pi]; if(!P) return;   /* (a clip whose lens is still being searched, or has none, holds the last picture: a throw here would stop the 3D picture's frames) */
    const ra=V.rs[P.subj[0]], pa=ra&&ra.pos&&(!ra.gone||ra.crash)?ra.pos:null, as=asp(); let az, ep, dh, size=0;
    eyeOf(P,dt,snap,E,pa);
    if(pa){ const dx=pa.x-E.x, dz=pa.z-E.z; dh=Math.max(1.5,Math.hypot(dx,dz)); az=Math.atan2(dz,dx); const d3=Math.hypot(dh,pa.y-0.05-E.y), hA=1.75/d3;
      let v=Math.max(clamp(hA/P.fill,P.fmin*PI/180,P.fmax*PI/180),hA/0.5); let sh2=0;
      const rb=P.subj.length>1?V.rs[P.subj[1]]:null, pb=rb&&rb.pos&&(!rb.gone||rb.crash)?rb.pos:null;
      if(as<1){ const wA=2.3/d3, ab=pb?Math.abs(wr(Math.atan2(pb.z-E.z,pb.x-E.x)-az)):0, need=Math.min(1.6,(ab+wA)*1.2); v=Math.min(Math.max(v,2*Math.atan(Math.tan(need/2)/as)),75*PI/180); }   /* (a phone held upright: the picture is narrow, so the lens widens until the man and his bike, and the other man of the play, fit across it whole) */
      const Hf=2*Math.atan(Math.tan(v/2)*as);
      if(pb){ const off=wr(Math.atan2(pb.z-E.z,pb.x-E.x)-az); sh2=clamp(off*0.5,-0.13*Hf,0.13*Hf); }
      az+=sh2; ep=Math.atan2(pa.y-0.05-E.y,dh)-0.08*v; size=hA/v;
      if(snap||!FR.on||FR.pass!==CL.pi){ FR.az=az; FR.ep=ep; FR.f=v; FR.on=true; FR.pass=CL.pi; FR.zd=0; } else if(dt>0){ FR.az=wrf(FR.az,az,P.pan,dt); FR.ep=fol(FR.ep,ep,P.pan*1.6,dt); { const dv=v-FR.f; let vt=v; if(Math.abs(dv)>0.003){ const s=dv<0?1:-1; if(FR.zd===0) FR.zd=s; else if(s!==FR.zd) vt=FR.f; } FR.f=fol(FR.f,vt,P.pan*3,dt); } }   /* (E2: inside one shot the lens never zooms in and then out: it drifts one way or stands still) */
      if(dt>0&&CL.phase==="play"){ const Hc=2*Math.atan(Math.tan(FR.f/2)*as), sz=hA/FR.f, xo=Math.abs(wr(Math.atan2(pa.z-E.z,pa.x-E.x)-FR.az))/Hc; ST.n++; ST.sm+=sz; ST.s0=Math.min(ST.s0,sz); ST.s1=Math.max(ST.s1,sz); ST.xm+=xo; ST.x1=Math.max(ST.x1,xo); if(sz<0.25) ST.small++; if(xo>1/6) ST.edge++; } }
    else { dh=Math.max(3,Math.hypot(P.lx-E.x,P.lz-E.z)); const a2=Math.atan2(P.lz-E.z,P.lx-E.x), e2=Math.atan2(P.ly+0.8-E.y,dh); if(!FR.on||FR.pass!==CL.pi){ FR.az=a2; FR.ep=e2; FR.f=0.5; FR.on=true; FR.pass=CL.pi; } else { FR.az=a2; FR.ep=e2; } }
    const dL=Math.max(3,dh), ay=FR.az; T.set(E.x+Math.cos(ay)*dL,E.y+Math.tan(clamp(FR.ep,-1.2,1.2))*dL,E.z+Math.sin(ay)*dL); RG.fov=clamp(FR.f*R2D,6,as<1?75:60); RG.roll=0; RG.near=0.4; RG.clr=0.7; RG.follow=true; }

  /* ---------------- the plans: which passes a kind of moment has ---------------- */
  /* a seat -> the rider's index; G: another race of the day, its own men (they may not be on the track yet while the lens is searched) */
  const menOf=G=>{ const c=G&&o.cast?o.cast(G):null; return c?c.map((r,i)=>({seat:r.s!=null?r.s:i})):V.rs; };
  const idxOf=(seat,G)=>seat==null||seat<0?-1:menOf(G).findIndex(r=>r.seat===seat);
  const dist2=(q,P)=>{ let d=0; for(let i=0;i<P.length;i++) d+=Math.hypot(P[i].x-q.x,P[i].z-q.z); return d/Math.max(1,P.length); };
  /* ANY OTHER MOMENT (a pass, the lead, a fall, the holeshot): where the riders were round the moment (the model's walker through o.where), a lens beside that piece of road that sees the first man all the way (a hard rule: a candidate
     with a block, a sign or a pole between it and him loses against any that sees him), low and near, and a second one higher for the second look. A FALL runs from the first wobble until the next riders have passed the place. */
  const frameD=D=>{ const C=V.C, K=Co(), l=K.atD(C,Math.max(0,D),tA); return l.onStart?K.startFrame(C,Math.max(0,D),tB):K.frame(C,l.s,tB); };
  const ptD=(D,lat,h,out)=>{ const C=V.C, K=Co(), l=K.atD(C,Math.max(0,D),tA), onS=l.onStart, sS=l.s, f=onS?K.startFrame(C,Math.max(0,D),tB):K.frame(C,sS,tB), g=onS?(f.y||0):K.ground(C,sS,lat); return out.set(f.x-Math.sin(f.th)*lat,g+h,f.z+Math.cos(f.th)*lat); };
  function passEnd(sp,D0){   /* the time when the men behind (those within 45 m of the place at the moment) have all passed it */
    let end=sp.tm+3000; const tm=sp.tm; for(const r of menOf(sp.G)){ if(r.seat===sp.a) continue; const w0=o.where(r.seat,tm,sp.G); if(!w0||w0.D==null||w0.D>D0||D0-w0.D>45) continue;
      for(let t=tm;t<=tm+7000;t+=250){ const w=o.where(r.seat,t,sp.G); if(w&&w.D!=null&&w.D>=D0){ end=Math.max(end,t+700); break; } } }
    return Math.min(end,tm+7000); }
  /* ================= E2 (2026-12-27): THE CAMERA POOL AND THE PLANNER =================
     The CEO: "It's the same camera footage every time". A moment is now filmed from TWO different set-ups of a pool of 16: the first pass in real time, the second in slow motion with a speed ramp (a cold open is one pass).
     Which set-ups: what the moment is (a letter: F finish, N near finish, W win, L lead, P pass, X fall, H holeshot, B battle, Z last lap, O the winner's form), where it happened (a jump, a landing, whoops, a turn, a straight), what
     the venue is, and the MEMORY of the last shows (MXWar.Show.memPen: a camera + part of the track used in the last three shows costs 4 to 8, the same camera in this show 3.5, a camera + place twice in one show 9).
     Every set-up has its own way to find a place a lens sees the man from (findLens: line of sight, blocks, poles, the arch's legs, a rider at least a fifth of the picture tall) or its own rig (a crane that rises, an orbit, a lens that rides
     with a rider). VIEW ONLY. No random draw of the model: the small spread between equal choices is a hash of the moment. */
  const h32=s=>{ let h=2166136261>>>0; s=String(s); for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619)>>>0; } return h>>>0; };
  const jit=s=>(h32(s)%1000)/1000;
  const LET={finish:"F",near:"N",win:"W",lead:"L",pass:"P",fall:"X",holeshot:"H",battle:"B",lastlap:"Z",form:"O"};
  const SHOWMEM=()=>{ const S=GL.MXWar&&GL.MXWar.Show; return S&&S.memPen?S:null; };
  const bucketOf=(C,s)=>s==null||!(C.L>0)?0:Math.max(0,Math.min(11,Math.floor(((s%C.L)+C.L)%C.L/C.L*12)));
  const SLOWK={finish:0.30,near:0.30,win:0.40,lead:0.40,pass:0.42,fall:0.45,holeshot:0.50,battle:0.55,lastlap:0.55,form:1};
  /* one set-up: id, venue (A any, S stadium, O outdoor), letters of the moments it fits, style (r real time, s slow motion), weight (taste 0..1), need(c) -> bool, mk(c) -> {mode, fl, al, off, hs, bias, fill, fmin, fmax, pan, ...} */
  const ALL="FNWLPXHBZO";
  const bd=(c,q)=>c.extra?c.extra(q):0;
  const POOL=[
    {id:"berm",ven:"A",m:ALL,st:"rs",w:0.70,mk:c=>({mode:"fix",fl:c.here,al:[-9,-5,-2,3,6],off:[2.4,3.4],hs:[0.55,0.8,1.1],fill:0.46,fmin:9,fmax:40,pan:0.07,
      bias:(q,a,of,h)=>-0.04*Math.abs(a+2)-0.2*Math.max(0,dist2(q,c.PM)-12)-(c.fall&&h<1.3?1.2:0)})},
    {id:"sidetele",ven:"A",m:ALL,st:"r",w:0.60,mk:c=>({mode:"fix",fl:c.here,al:[-14,-8,-2,6],off:[13,18,24],hs:[1.8,2.6],fill:0.36,fmin:5,fmax:24,pan:0.09,
      bias:(q,a,of,h)=>-0.05*Math.abs(of-17)-0.15*Math.max(0,dist2(q,c.PM)-30)})},
    {id:"headon",ven:"A",m:ALL,st:"rs",w:0.70,mk:c=>({mode:"fix",fl:c.here,al:[28,38,48],off:[2.5,4],hs:[0.9,1.4,2.0],fill:0.36,fmin:5,fmax:22,pan:0.09,
      bias:(q,a,of,h)=>-0.03*Math.abs(a-38)-0.15*Math.max(0,dist2(q,c.PM)-48)})},
    {id:"jumpface",ven:"A",m:ALL,st:"rs",w:0.95,need:c=>!!c.arc,mk:c=>({mode:"fix",fl:c.arcFrame(c.arc.a),al:[-14,-9,-5],off:[2.8,4,5.5],hs:[0.9,1.5,2.2],fill:0.36,fmin:10,fmax:42,pan:0.08,
      bias:(q,a,of,h)=>-0.12*Math.max(0,dist2(q,c.PM)-24)})},
    {id:"landing",ven:"A",m:ALL,st:"rs",w:0.90,need:c=>!!c.arc,mk:c=>({mode:"fix",fl:c.arcFrame(c.arc.b),al:[4,9,14],off:[6,9,12],hs:[1.3,2.0,3.2],fill:0.34,fmin:7,fmax:30,pan:0.08,
      bias:(q,a,of,h)=>-0.10*Math.max(0,dist2(q,c.PM)-26)})},
    {id:"whoops",ven:"A",m:ALL,st:"rs",w:0.95,need:c=>c.whoop,mk:c=>({mode:"fix",fl:c.here,al:[-18,-8,2,12],off:[7,10,13],hs:[1.6,2.2,3.0],fill:0.36,fmin:6,fmax:26,pan:0.10,
      bias:(q,a,of,h)=>-0.10*Math.max(0,dist2(q,c.PM)-26)})},
    {id:"helmet",ven:"A",m:ALL,st:"rs",w:0.80,need:c=>c.pos0,mk:c=>({mode:"chase",back:2.9,up:0.62,side:0.32,fill:0.46,fmin:16,fmax:62,pan:0.06})},
    {id:"behind",ven:"A",m:"FNLPBZ",st:"rs",w:0.70,need:c=>c.pair&&c.pos0,mk:c=>({mode:"chase",back:7.0,up:2.2,side:0.9,fill:0.34,fmin:12,fmax:48,pan:0.08,pair:true})},
    {id:"crane",ven:"A",m:ALL,st:"s",w:0.75,mk:c=>({mode:"rise",fl:c.here,al:[-8,-3,3,8],off:[6,9],hs:[1.4],rise:9.5,fill:0.34,fmin:8,fmax:38,pan:0.09,
      bias:(q,a,of,h)=>-0.10*Math.max(0,dist2(q,c.PM)-22)})},
    {id:"drone",ven:"O",m:ALL,st:"rs",w:0.65,mk:c=>({mode:"fix",fl:c.here,al:[-12,-4,4,12],off:[8,13],hs:[14,20],fill:0.32,fmin:8,fmax:34,pan:0.10,
      bias:(q,a,of,h)=>-0.06*Math.abs(h-17)-0.10*Math.max(0,dist2(q,c.PM)-34)})},
    {id:"deck",ven:"S",m:ALL,st:"rs",w:0.65,mk:c=>({mode:"fix",fl:c.here,al:[-12,-4,4,12],off:[6,10],hs:[7,9.5,12],fill:0.32,fmin:8,fmax:34,pan:0.10,
      bias:(q,a,of,h)=>-0.06*Math.abs(h-9)-0.10*Math.max(0,dist2(q,c.PM)-30)})},
    {id:"fence",ven:"A",m:ALL,st:"r",w:0.50,mk:c=>({mode:"fix",fl:c.here,al:[-10,-4,3,9],off:[9,12],hs:[1.6,1.9],fill:0.36,fmin:5,fmax:20,pan:0.09,
      bias:(q,a,of,h)=>-0.12*Math.max(0,dist2(q,c.PM)-26)})},
    {id:"tower",ven:"A",m:"FNW",st:"rs",w:0.85,mk:c=>({mode:"fix",fl:c.here,al:[-9,-3,3],off:[8,11],hs:[5.5,7.5],fill:0.32,fmin:8,fmax:30,pan:0.09,
      bias:(q,a,of,h)=>-0.10*Math.max(0,dist2(q,c.PM)-20)})},
    {id:"knee",ven:"A",m:ALL,st:"rs",w:0.85,need:c=>c.turn!==0,mk:c=>({mode:"fix",fl:c.here,al:[-5,0,5],off:[2.2,3.2],hs:[0.45,0.65,0.9],fill:0.40,fmin:12,fmax:55,pan:0.08,
      bias:(q,a,of,h,sd)=>(sd===c.turn?0.9:-0.6)-0.15*Math.max(0,dist2(q,c.PM)-14)-(c.fall&&h<1?1:0)})},
    {id:"orbit",ven:"A",m:"FNLPBZ",st:"s",w:0.80,need:c=>c.pair,mk:c=>({mode:"orbit",special:"orbit",fill:0.34,fmin:10,fmax:46,pan:0.08})},
    {id:"ground",ven:"A",m:ALL,st:"rs",w:0.55,mk:c=>({mode:"fix",fl:c.here,al:[-6,-2,3],off:[2.2,3.0],hs:[0.35,0.5],fill:0.50,fmin:12,fmax:60,pan:0.07,
      bias:(q,a,of,h)=>-0.2*Math.max(0,dist2(q,c.PM)-11)-(c.fall?2:0)})},
    {id:"overhead",ven:"A",m:ALL,st:"s",w:0.50,mk:c=>({mode:"fix",fl:c.here,al:[-3,0,3],off:[0.5,2],hs:[15,22],fill:0.32,fmin:8,fmax:30,pan:0.08,
      bias:(q,a,of,h)=>-0.06*Math.abs(h-18)-0.10*Math.max(0,dist2(q,c.PM)-24)})}
  ];
  /* THE ORBIT: round the midpoint of the two men, radius 8 to 11 m, 2.4 m up, a half turn's worth of angle over the pass; every place on the circle at three times must stand outside the lane and see them */
  function* findOrbit(c,cfg,out){
    const C=V.C; let bs=-1e9, best=null; const T3=[-1200,0,1300], cen=[];
    for(const dt of T3){ let x=0,z=0,y=0,n=0; for(const seat of c.seats){ const w=o.where(seat,c.tm+dt,c.G); if(!w||w.D==null) continue; const p=ptD(w.D,0,1,new V3()); x+=p.x; y+=p.y; z+=p.z; n++; } if(!n) return null; cen.push({x:x/n,y:y/n,z:z/n}); }
    for(const rad of [8.5,11]) for(let ia=0;ia<8;ia++) for(const sw of [-0.9,0.9]){ const a0=ia*PI/4; let ok=true, sc=0;
      for(let u=0;u<3&&ok;u++){ const ang=a0+sw*u/2, ce=cen[u], p=CAMS.inFloor({x:ce.x+Math.cos(ang)*rad,z:ce.z+Math.sin(ang)*rad}), cd=clearDist(C,p.x,p.z);
        if(cd<1.0){ ok=false; break; } const q=CAMS.safeCam(q1.set(p.x,CAMS.terrainAt(p.x,p.z,ce.y)+2.4,p.z),0.7), PP=[new V3(ce.x,ce.y+0.1,ce.z)]; for(const seat of c.seats){ const w=o.where(seat,c.tm+T3[u],c.G); if(w&&w.D!=null) PP.push(ptD(w.D,0,1,new V3())); }
        const WW=PP.map(()=>1); const s=seesW(q,PP,WW,null)/PP.length; if(s<0.9){ ok=false; break; } sc+=s-fore(q,PP)*0.3; }
      if(ok&&sc>bs){ bs=sc; best={rad:rad,a0:a0,a1:a0+sw,oh:2.4,v:6+sc,s:1,sa:1,x:cen[0].x,y:cen[0].y,z:cen[0].z}; } yield; }
    out.best=best; return best; }
  /* the walk: the first man's ride (the model's walker) through the lens, a tenth of a second at a time */
  /* the sun's glow (world.ctx.sunMesh, a 420 m additive disc at 2300 m, r3d-world.js): a lens that looks toward it shows a big white ball in the sky: such a lens is not used */
  const sunIn=(q,p,v)=>{ const sm=V.world&&V.world.ctx&&V.world.ctx.sunMesh; if(!sm||!sm.visible) return false; const sx=sm.position.x-q.x, sy=sm.position.y-q.y, sz=sm.position.z-q.z, sl=Math.hypot(sx,sy,sz)||1, dx=p.x-q.x, dy=p.y-q.y, dz=p.z-q.z, dl=Math.hypot(dx,dy,dz)||1, cs=(sx*dx+sy*dy+sz*dz)/(sl*dl); return Math.acos(Math.max(-1,Math.min(1,cs)))<v*0.5*asp()+0.18; };
  const SZMIN={crane:0.2,drone:0.2,overhead:0.2,deck:0.2,tower:0.2};   /* (2026-12-28: the named man large and whole: a fifth of the picture's height at the least, a quarter from a lens beside the track) */
  function* visTrim(pk,c,from,to,slowK,tm){
    const cf=pk.cfg, id=pk.d.id, seat=c.seats[0], N=Math.max(2,Math.floor((to-from)/100)+1), ok=new Array(N), szMin=SZMIN[id]||0.25; let nok=0;
    const free=cf.mode==='chase'||cf.mode==='orbit'; const q=new V3(), p=new V3(), e0=pk.eye, e2=pk.cfg.mode==='rise'&&pk.cfg.rise?{x:e0.x,y:e0.y+pk.cfg.rise,z:e0.z}:e0;
    for(let i=0;i<N;i++){ const t=from+i*100, w=o.where(seat,t,c.G); if(!w||w.D==null){ ok[i]=false; continue; } ptD(w.D,0,1.0,p);
      if(free){ let g=true; if(cf.mode==='chase'){ const th=frameD(w.D).th; q.set(p.x-Math.cos(th)*cf.back,p.y+cf.up-0.4,p.z-Math.sin(th)*cf.back); const hA2=1.75/Math.max(1,cf.back), v2=clamp(hA2/cf.fill,cf.fmin*PI/180,cf.fmax*PI/180); g=!sunIn(q,p,v2); } ok[i]=g; if(g) nok++; continue; }
      const u=cf.mode==='rise'?clamp(i/(N-1),0,1):0, e=u*0.5+u*u*(3-2*u)*0.5; q.set(e0.x+(e2.x-e0.x)*e,e0.y+(e2.y-e0.y)*e,e0.z+(e2.z-e0.z)*e);
      const d3=Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z), hA=1.75/Math.max(1,d3), v=clamp(hA/cf.fill,cf.fmin*PI/180,cf.fmax*PI/180), sz=hA/v;
      ok[i]=sz>=szMin&&!flagStand(q,p)&&CAMS.sees(q,p,0.12)&&!sunIn(q,p,v); if(ok[i]) nok++; if(i%6===5) yield; }
    /* the run of seen samples that holds the moment (a gap of up to two samples, 0.2 s, does not break it) */
    let im=Math.max(0,Math.min(N-1,Math.round((tm-from)/100))); let a=im, b=im; if(!ok[im]){ let j=-1; for(let d=1;d<N&&j<0;d++){ if(im-d>=0&&ok[im-d]) j=im-d; else if(im+d<N&&ok[im+d]) j=im+d; } if(j<0) return {ok:false,vis:0}; a=b=j; }
    for(let i=a-1,g=0;i>=0;i--){ if(ok[i]){ a=i; g=0; } else if(++g>2) break; } for(let i=b+1,g=0;i<N;i++){ if(ok[i]){ b=i; g=0; } else if(++g>2) break; }
    let n=0, h=0; for(let i=a;i<=b;i++){ n++; if(ok[i]) h++; }
    const f1=from+a*100, t1=from+b*100+100, need=1600*(slowK<1?Math.max(0.5,slowK):1);
    return {ok:(t1-f1)>=need&&(!n||h/n>=0.95),from:f1,to:Math.min(to,t1),vis:n?h/n:0}; }
  /* the context of a moment: the riders' places round it (where the model's walker has them), the road there, what stands near it */
  function* planMoment(sp){
    const C=V.C, K=Co(), tm=sp.tm, k=sp.k, L=LET[k]||"P", seats=[sp.a,sp.d].filter(x=>x!=null&&x>=0), subj=seats.map(s=>idxOf(s,sp.G)).filter(i=>i>=0); if(!subj.length) return false;
    const fall=k==="fall", P1=[], W1=[], PA1=[], PM=[]; let D0=null;
    for(const dt of [-2500,-1700,-1000,-500,0,400,900]){ for(const seat of seats){ const w=o.where(seat,tm+dt,sp.G); if(!w||w.D==null) continue; if(dt===0&&D0==null) D0=w.D; if(dt===0) PM.push(ptD(w.D,0,1,new V3())); P1.push(ptD(w.D,0,fall?0.55:1.1,new V3())); W1.push(dt>=-500&&dt<=400?1.6:0.8); PA1.push(seat===sp.a); } }
    if(D0==null||!P1.length||!PM.length) return false;
    const mid=ptD(D0,0,0,new V3()), at0=K.atD(C,Math.max(0,D0),{}), s0=at0.onStart?null:at0.s, here=a=>frameD(D0+a), stad=C.kind==="stadium", tg=PM[0];
    /* the jump nearest to the moment (a lip within 60 m behind or 25 m ahead of it), a turn, whoops */
    let arc=null, turn=0, whoop=false, bestA=1e9;
    if(s0!=null){ const arcs=C.arcs||[]; for(let i=0;i<arcs.length;i++){ const A=arcs[i]; let d=K.wrap(C,A.a-s0+C.L/2)-C.L/2; if(d>-40&&d<25&&Math.abs(d)<bestA&&A.b>A.a&&A.b-A.a>4){ bestA=Math.abs(d); arc=A; } }
      const f1=K.frame(C,K.wrap(C,s0-10),{}), f2=K.frame(C,K.wrap(C,s0+10),{}); let dth=f2.th-f1.th; while(dth>PI) dth-=2*PI; while(dth<-PI) dth+=2*PI; if(Math.abs(dth)>0.28) turn=dth>0?1:-1;
      for(let u=-30;u<=30;u+=10){ const f=K.frame(C,K.wrap(C,s0+u),{}); if(f.tag==="whoops"){ whoop=true; break; } } }
    const FA=V.world&&V.world.fin&&V.world.fin.flagAt, LP=(k==="finish"||k==="near"||k==="win")?roadPt(0,0,1.1,new V3()):null;
    const blocked=q=>{ if(!FA||!LP) return 0; const dx=LP.x-q.x, dz=LP.z-q.z, L2=dx*dx+dz*dz||1; let u=((FA.x-q.x)*dx+(FA.z-q.z)*dz)/L2; u=Math.max(0,Math.min(1,u)); const d=Math.hypot(q.x+dx*u-FA.x,q.z+dz*u-FA.z); return d<4?6:d<7?2:0; };
    const bucket=bucketOf(C,s0), c={C,K,tm,k,L,G:sp.G,seats,subj,fall,P1,W1,PA1,PM,D0,s0,here,stad,arc,turn,whoop,pair:subj.length>1,pos0:true,extra:q=>blocked(q),bucket,
      arcFrame:base=>a=>K.frame(C,K.wrap(C,base+a),tB)};
    const SM=SHOWMEM(), lo=sp.t0!=null?sp.t0:0, hi=sp.t1!=null?sp.t1:1e12, n=sp.one?1:2, used=[], P=[];
    const SF=GL.MXWar&&GL.MXWar.ShowFormats, SH=SF&&SF.shots?SF.shots(k,!!sp.hi,!!sp.one):null;
    if(SH&&SH.length) return yield* planShots(sp,c,SH,{SM,lo,hi,bucket,subj,seats,mid,D0,PM,P1,W1,PA1,tg,stad,L,k,tm,fall});
    const slowK=clamp(sp.slow>0?sp.slow:(SLOWK[k]||0.45),0.12,1), end=fall?Math.max(tm+1500,passEnd(sp,D0)):tm+1500;
    for(let pi=0;pi<n;pi++){
      const style=n===1?"r":pi===0?"r":"s", ven=stad?"S":"O", list=[];
      for(const d of POOL){ if(!(d.ven==="A"||d.ven===ven)||d.m.indexOf(L)<0||used.indexOf(d.id)>=0) continue; if(d.st.indexOf(style)<0&&n>1) continue; if(d.need&&!d.need(c)) continue;
        const pen=SM?SM.memPen(d.id,bucket,k):0, pre=2.4*d.w+jit(k+"|"+(tm|0)+"|"+d.id+"|"+pi)*1.3-pen; list.push({d,pen,pre}); }
      list.sort((a,b)=>b.pre-a.pre);
      const cands=[]; const top=list.slice(0,(L==="F"||L==="N"||L==="W")?9:6);   /* (E2: the finish line is always the same place: more lenses are tried there, so the memory can find one that was not used lately) */
      for(const e of top){ const cfg=e.d.mk(c), o1={}; if(!cfg) continue;
        if(cfg.mode==="chase"){ o1.best={v:5.4,s:1,sa:1,x:PM[0].x,y:PM[0].y,z:PM[0].z}; }
        else if(cfg.special==="orbit") yield* findOrbit(c,cfg,o1);
        else yield* findLens(cfg.fl,cfg.al,cfg.off,cfg.hs,P1,W1,(q,a,of,h,sd)=>cfg.bias(q,a,of,h,sd)-taboo(sp,q)-bd(c,q),o1,PA1,tg);
        const b=o1.best; if(!b) continue; const eye=cfg.mode==="chase"?PM[0]:cfg.mode==="orbit"?{x:b.x+Math.cos(b.a0)*b.rad,y:b.y+2.4,z:b.z+Math.sin(b.a0)*b.rad}:b;
        const d3=Math.hypot(eye.x-PM[0].x,eye.y-PM[0].y,eye.z-PM[0].z), size=1.75/Math.max(1,d3)/(cfg.fmin*PI/180);   /* the size of the man at the narrowest the lens goes */
        let sc=b.v+2.0*e.d.w-e.pen*1.7+jit(k+"|"+(tm|0)+"|"+e.d.id)*0.8-(b.sa<0.85?12:0)-(size<0.2?9:0)-(cfg.mode==="fix"&&b.s<0.8?6:0);
        cands.push({sc,pick:{d:e.d,cfg,b,eye}}); yield; }
      cands.sort((x,y)=>y.sc-x.sc);
      const real=pi===0;
      const from0=real?Math.max(lo,tm-(fall?2300:k==="finish"||k==="win"||k==="near"?2400:2100)):Math.max(lo,tm-1500), to0=real?Math.min(hi,end):Math.min(hi,end>tm+1500?Math.min(end,tm+2600):tm+(k==="finish"||k==="near"?1200:1500));
      /* E2: THE MAN IN THE PICTURE. Before a clip is used, the recorded ride of the story's man is walked through the lens in steps of 0.1 s (a free line of sight, big enough: 12 % of the picture's height, 7 % for a crane or a drone): the clip is cut to the part where he is seen,
         and a lens that leaves less than 1.6 s of it is dropped for the next of the pool. */
      let pick=null, from=from0, to=to0, vis=1, tried=0;
      for(const cd of cands){ const r=yield* visTrim(cd.pick,c,from0,to0,real?1:slowK,tm); tried++; if(r.ok){ pick=cd.pick; from=r.from; to=r.to; vis=r.vis; break; } if(tried>=8) break; }   /* (no lens that keeps the man in the picture: this pass is left out, never a picture without him) */
      if(!pick) continue; used.push(pick.d.id); const cf=pick.cfg, b=pick.b;
      const Pz={from:from,to:to,sa:tm/1000-0.45,sb:tm/1000+0.55,slow:(real&&n>1)||n===1?1:slowK,subj:subj,lx:mid.x,lz:mid.z,ly:mid.y,fill:cf.fill,fmin:cf.fmin,fmax:cf.fmax,pan:cf.pan,name:pick.d.id,cam:pick.d.id,vis:vis,bucket:bucket,mode:cf.mode,eye:cf.mode==="chase"||cf.mode==="orbit"?null:b,L:L};
      if(cf.mode==="rise"){ const e2=CAMS.safeCam(new V3(b.x,b.y+cf.rise,b.z),0.7); Pz.e2={x:e2.x,y:e2.y,z:e2.z}; }
      if(cf.mode==="orbit"){ Pz.rad=b.rad; Pz.a0=b.a0; Pz.a1=b.a1; Pz.oh=b.oh; }
      if(cf.mode==="chase"){ Pz.back=cf.back; Pz.up=cf.up; Pz.side=cf.side; Pz.carry=subj[0]; if(cf.pair){ let lowI=subj[0], lowD=1e9, hiD=-1e9; for(const seat of seats){ const w=o.where(seat,tm-1500,sp.G); if(w&&w.D!=null){ if(w.D>hiD) hiD=w.D; if(w.D<lowD){ lowD=w.D; lowI=idxOf(seat,sp.G); } } } Pz.carry=(lowI>=0&&hiD-lowD<22)?lowI:subj[0]; }   /* (E2: the chase rides with the man behind only when the two are close: a last-lap lead of seconds left the lens on empty dirt) */ const f0=frameD(D0); Pz.h0=f0.th; }
      P.push(Pz); }
    if(!P.length) return false;
    /* the spans overlap in the race clock (the second pass begins before the moment again): an end that is not after its start is dropped */
    return P.filter(p=>p.to>p.from+500); }

  /* ---------------- 2026-12-28: THE SHOTS OF A PLAY (MXWar.ShowFormats.shots: 2 to 4 shots, each held 2 to 5 s and cut on the action) ----------------
     The owner: "they need the cameraman there just all over the place". Every shot of a play comes from another PLACE (a group of set-ups: low beside the track, a long lens from outside,
     high above, head-on, riding behind, round the two men, at a jump, at the whoops), the first shot of a play never from the place the last play ended on; all lenses of one play stand on ONE
     side of the track (the line of action is never crossed); the slow shot is the contact, close and low, and it is back at real time before its cut. The first and the last play of a show
     (sp.hero) take the finest set-ups. */
  const GRP={berm:"LOW",ground:"LOW",knee:"LOW",sidetele:"TELE",fence:"TELE",crane:"HIGH",deck:"HIGH",drone:"HIGH",tower:"HIGH",overhead:"HIGH",headon:"AXIS",helmet:"CHASE",behind:"CHASE",orbit:"ORBIT",jumpface:"JUMP",landing:"JUMP",whoops:"WHOOP"};
  const ROLES={wide:["TELE","JUMP","WHOOP","HIGH","AXIS"],close:["LOW","JUMP","ORBIT","AXIS"],line:["LOW","HIGH","TELE"],exit:["CHASE","AXIS","HIGH","TELE"],air:["HIGH","ORBIT"],high:["HIGH","TELE"],near:["LOW","CHASE","AXIS","ORBIT"]};
  let LASTG=null;
  function* planShots(sp,c,SH,X){
    const {SM,lo,hi,bucket,subj,seats,mid,D0,PM,P1,W1,PA1,tg,stad,L,k,tm,fall}=X, ven=stad?"S":"O", gUsed=[], idUsed=[], P=[], noSlow=sp.slow===1; let side=0;
    const fEnd=fall?Math.max(tm+4300,passEnd(sp,D0)):0;
    for(let si=0;si<SH.length;si++){
      const sh=SH[si], slowS=noSlow?1:clamp(sh.slow||1,0.12,1), style=slowS<1?"s":"r", groups=ROLES[sh.role]||ROLES.wide, avoid=si===0?LASTG:null, list=[];
      for(const d of POOL){ const gr=GRP[d.id]||d.id; if(!(d.ven==="A"||d.ven===ven)||d.m.indexOf(L)<0||groups.indexOf(gr)<0||gUsed.indexOf(gr)>=0||idUsed.indexOf(d.id)>=0||gr===avoid) continue; if(d.st.indexOf(style)<0) continue; if(d.need&&!d.need(c)) continue;
        const pen=SM?SM.memPen(d.id,bucket,k):0, pre=2.4*d.w+(sp.hero?1.6*d.w:0)+(groups.length-groups.indexOf(gr))*0.3+jit(k+"|"+(tm|0)+"|"+d.id+"|"+si)*1.3-pen; list.push({d,pen,pre,gr}); }
      list.sort((a,b)=>b.pre-a.pre);
      const cands=[];
      for(const e of list.slice(0,6)){ const cfg=e.d.mk(c), o1={}; if(!cfg) continue;
        if(cfg.mode==="chase"){ o1.best={v:5.4,s:1,sa:1,x:PM[0].x,y:PM[0].y,z:PM[0].z}; }
        else if(cfg.special==="orbit") yield* findOrbit(c,cfg,o1);
        else yield* findLens(cfg.fl,cfg.al,cfg.off,cfg.hs,P1,W1,(q,a,of,h,sd)=>cfg.bias(q,a,of,h,sd)-taboo(sp,q)-bd(c,q),o1,PA1,tg,side||0);
        const b=o1.best; if(!b) continue; const eye=cfg.mode==="chase"?PM[0]:cfg.mode==="orbit"?{x:b.x+Math.cos(b.a0)*b.rad,y:b.y+2.4,z:b.z+Math.sin(b.a0)*b.rad}:b;
        const d3=Math.hypot(eye.x-PM[0].x,eye.y-PM[0].y,eye.z-PM[0].z), size=1.75/Math.max(1,d3)/(cfg.fmin*PI/180);
        const sc=b.v+2.0*e.d.w+(sp.hero?1.2*e.d.w:0)-e.pen*1.7+jit(k+"|"+(tm|0)+"|"+e.d.id+"|"+si)*0.8-(b.sa<0.85?12:0)-(size<0.3?9:0)-(cfg.mode==="fix"&&b.s<0.8?6:0);
        cands.push({sc,pick:{d:e.d,cfg,b,eye,gr:e.gr}}); yield; }
      cands.sort((x,y)=>y.sc-x.sc);
      const top=fall&&sh.tail?Math.min(fEnd,tm+sh.b):tm+sh.b, from0=Math.max(lo,tm+sh.a), to0=Math.min(Math.max(hi,top),top);
      if(to0<=from0+500) continue;
      let pick=null, from=from0, to=to0, vis=1, tried=0;
      for(const cd of cands){ const r=yield* visTrim(cd.pick,c,from0,to0,slowS,tm); tried++; if(r.ok){ pick=cd.pick; from=r.from; to=r.to; vis=r.vis; break; } if(tried>=6) break; }
      if(!pick) continue; gUsed.push(pick.gr); idUsed.push(pick.d.id); const cf=pick.cfg, b=pick.b; if(!side&&cf.mode==="fix"&&b.sd) side=b.sd;
      const sa=(tm+(sh.sa!=null?sh.sa:-450))/1000, sb=(tm+(sh.sb!=null?sh.sb:550))/1000;
      const Pz={from:from,to:to,sa:sa,sb:sb,slow:slowS,subj:subj,lx:mid.x,lz:mid.z,ly:mid.y,fill:cf.fill,fmin:cf.fmin,fmax:cf.fmax,pan:cf.pan,name:pick.d.id,cam:pick.d.id,grp:pick.gr,role:sh.role,vis:vis,bucket:bucket,mode:cf.mode,eye:cf.mode==="chase"||cf.mode==="orbit"?null:b,L:L};
      if(cf.mode==="rise"){ const e2=CAMS.safeCam(new V3(b.x,b.y+cf.rise,b.z),0.7); Pz.e2={x:e2.x,y:e2.y,z:e2.z}; }
      if(cf.mode==="orbit"){ Pz.rad=b.rad; Pz.a0=b.a0; Pz.a1=b.a1; Pz.oh=b.oh; }
      if(cf.mode==="chase"){ Pz.back=cf.back; Pz.up=cf.up; Pz.side=cf.side; Pz.carry=subj[0]; if(cf.pair){ let lowI=subj[0], lowD=1e9, hiD=-1e9; for(const seat of seats){ const w=o.where(seat,tm-1500,sp.G); if(w&&w.D!=null){ if(w.D>hiD) hiD=w.D; if(w.D<lowD){ lowD=w.D; lowI=idxOf(seat,sp.G); } } } Pz.carry=(lowI>=0&&hiD-lowD<22)?lowI:subj[0]; } const f0=frameD(D0); Pz.h0=f0.th; }
      P.push(Pz); }
    const out=P.filter(p=>p.to>p.from+500);
    /* the shots follow one another in the race clock: one that would begin before the last one ends begins where it ends, less a quarter of a second (the action goes on across the cut) */
    for(let i=1;i<out.length;i++){ const f=out[i-1].to-250; if(out[i].from<f&&out[i].to-f>900) out[i].from=f; }
    if(out.length) LASTG=out[out.length-1].grp||null;
    return out.length?out:false; }

  /* ---------------- the clip ---------------- */
  let NX=null;   /* the next clip, its lens being searched while another clip plays (or while the live picture is on): clip() with the same moment takes it over at once */
  const keyOf=sp=>(sp.k||"")+"|"+(sp.tm|0)+"|"+sp.a+"|"+sp.d+(sp.G&&sp.G.tm!==tm0()?"|r"+raceNo(sp):"");   /* (two races of a day can have the same moment: the race is part of the name) */
  let SEQ=0; const LOG=[];   /* what every pass of every clip showed (a test reads it: V.clipLog()) */
  const mk=sp=>({sp,res:null,pr:null,key:keyOf(sp),phase:"prep",P:null,pi:0,ct:0,wall:0,rate:1,tm:tm0(),gen:null,log:[],soon:-1,seq:++SEQ});
  /* the race on the track is shown again only while it is on the track; an earlier race of the day (sp.G) also from the gate, before the next race starts: its own riders come for it (race3d.js THE CAST) */
  const other=sp=>!!(sp&&sp.G&&sp.G.tm&&sp.G.tm!==tm0());
  const modeOK=sp=>V.mode==="race"||V.mode==="gate"&&other(sp);
  const can=sp=>!(!modeOK(sp)||o.motion()==="off"||!V.C||!V.world||!(sp&&sp.tm>=0)||!tm0()||sp.G&&!(o.fits&&o.fits(sp.G)));
  function clip(sp){
    if(V.finished) try{ pitsOf(THREE).warm(V); }catch(e){}   /* (the programme: the interview's pits set is built in slices while the race is shown again) */
    try{ wrapAfter(); }catch(e){}
    if(!can(sp)) return Promise.resolve(false); const key=keyOf(sp);
    if(CL) return CL.key===key&&CL.pr?CL.pr:Promise.resolve(false);   /* (a clip that took over by itself at the end of the one before is the one asked for) */
    let c=NX&&NX.key===key&&NX.tm===tm0()?NX:null; NX=null; if(!c){ c=mk(sp); c.gen=planOf(c); } if(!c.pr) c.pr=new Promise(res=>{ c.res=res; }); CL=c; return c.pr; }
  /* take(spec): this clip now, from the one that plays: when its lens is found it takes over in the same frame (no picture of the gate between two clips), else the old one stops first */
  function take(sp){ const key=keyOf(sp); if(CL&&CL.key===key) return clip(sp); if(CL){ if(CL.phase==="play"&&NX&&NX.key===key&&NX.done&&NX.P&&NX.P.length) finish(true,true); else { const keep=NX&&NX.key===key?NX:null; if(CL.phase==="prep"){ const c=CL; CL=null; try{ c.res&&c.res(false); }catch(e){} } else finish(true,false); NX=keep; } } return clip(sp); }
  /* clipPrep(spec): begin to search the lens of a clip that will be asked for soon; clipReady(spec) -> true when it is found (or none can be) */
  function prep(sp){ if(!can(sp)) return false; const key=keyOf(sp); if(CL&&CL.key===key) return true; if(NX&&NX.key===key&&NX.tm===tm0()){ if(sp.hurry) NX.hurry=true; return true; } NX=mk(sp); NX.hurry=!!sp.hurry; NX.gen=planOf(NX); NX.pr=new Promise(res=>{ NX.res=res; }); return true; }
  const ready=sp=>{ const key=keyOf(sp); return !!(CL&&CL.key===key||NX&&NX.key===key&&NX.done); };
  function* planOf(c){ const sp=c.sp;
    const P=yield* planMoment(sp); c.P=P||null; if(P&&P.length&&o.start){ let m=0; for(const p of P) m=Math.max(m,p.from); while(!o.start(sp,m)) yield; }   /* (N1: a moment of the start: the way the field rides it is thought out first, r3d-zip.js) */ c.done=true; if(P) remember(sp,P); return P; }   /* (the winner: his own two lenses, like a close finish with one man: the live finish show's cameras have a pole in the middle and a tiny man) */
  function finish(ok,chain){ if(!CL) return; const c=CL; logPass(); c.phase="done";
    const n=ok&&chain&&NX&&NX.done&&NX.P&&NX.P.length&&NX.tm===tm0()&&!(c.sp.hold||NX.sp.wait)?NX:null, same=!!n&&c.seeked&&tmOf(n.sp)===tmOf(c.sp);   /* (the next play of the same race follows at once: its riders stay on the track, nothing is put back in between) */
    if(c.seeked&&!same) o.seek(false,c.sp.G); CL=null; ST.n=ST.n;
    if(n){ NX=null; CL=n; n.phase="play"; if(!n.pr) n.pr=new Promise(res=>{ n.res=res; }); CAMS.replayCancel("clip"); cut(0); } else if(ok&&V.mode==="race") CAMS.pickShot(true);
    try{ c.res&&c.res(!!ok); }catch(e){} }
  function logPass(){ const c=CL; if(!c||!c.P||!c.P[c.pi]||c.lg===c.pi||c.phase!=="play") return; c.lg=c.pi; const P=c.P[c.pi], sp=c.sp, e=P.eye||{}; LOG.push({show:c.sp.sh||0,vis:P.vis,k:sp.k,tm:sp.tm|0,a:sp.a,d:sp.d,pass:c.pi,of:c.P.length,cam:P.cam,bucket:P.bucket,mode:P.mode,from:P.from|0,to:P.to|0,slow:P.slow,wall:+c.wall.toFixed(2),pix:ST.szN?+(ST.sz/ST.szN).toFixed(3):0,smin:ST.s0<9?+ST.s0.toFixed(3):0,n:ST.n,small:ST.small,x:e.x!=null?+e.x.toFixed(1):null,z:e.z!=null?+e.z.toFixed(1):null,h:e.y!=null?+e.y.toFixed(1):null}); if(LOG.length>400) LOG.shift(); }
  const downOf=k=>{ const r=V.rs[k]; return !!(r&&(r.crash||r.crashPlan||r.livePlan)); };
  /* a fall is timed from where the picture's own fall begins (the race view starts it 3 to 42 m before the model's point, as it did live): the wide shot to the moment he goes down, the close one
     slow from there and back to real time before its cut, the high one after it */
  function retime(c){ const L=c.P, f=c.fallT, A=L[0], B=L[1]; if(!B) return; A.to=Math.max(f+650,A.from+2000); let t=A.to;
    { const d=Math.max(2200,Math.min(B.to-B.from,3500)); B.from=t; if(B.slow<1){ B.sa=(t+300)/1000; B.sb=B.sa+1.2; B.to=Math.round((B.sb+0.45)*1000)+500; } else B.to=t+d; t=B.to; }
    for(let j=2;j<L.length;j++){ const Q=L[j], d=Math.max(2200,Math.min(Q.to-Q.from,3500)); Q.from=t; Q.to=t+d; t=Q.to; } }
  function cut(i){ const P=CL.P[i]; if(i>0) logPass(); resetPass(); if(i===0) resetSt(); try{ const S=SHOWMEM(); if(S&&S.memUse) S.memUse(P.cam,P.bucket,CL.sp.k); }catch(e){} CL.pi=i;
    const on=i>0&&P.from>=CL.ct-1200&&P.from<=CL.ct+2500&&(CL.sp.k==="fall"||P.subj.some(downOf));   /* (a man of the play is down, or about to go down: the race runs on across the cut, never back. A seek takes his fall away and draws another one, later and elsewhere, with his bike alone on the road until then: the phone, 2026-12-28) */
    if(on) P.from=CL.ct; else CL.ct=P.from;
    CL.soon=-1; CL.log.push([i,P.name]); if(!on){ o.seek(true,CL.sp.G,CL.sp); CL.seeked=true; } FR.on=false;
    CAMS.setShot({type:"show",subj:P.subj[0],pri:99,min:1e9,max:1e9,own:()=>!!CL&&CL.phase==="play",why:"clip",reason:"the show",free:true,rig:rigFrame,cam:null}); }
  /* where the first man really is in the picture the camera drew last (what a test reads: info().fr.ny / nx / pix = the share of the picture's height he stands in) */
  function seenThrough(){ const P=CL.P[CL.pi], ra=P&&V.rs[P.subj[0]], cam=V.cam; if(!ra||!ra.pos||!cam||(ra.gone&&!ra.crash)) return; const m=cam.matrixWorldInverse.elements, Pm=cam.projectionMatrix.elements, p=ra.pos, y0=p.y-0.05;
    const z=-(m[2]*p.x+m[6]*y0+m[10]*p.z+m[14]); if(z<0.5) return; const nx=(m[0]*p.x+m[4]*y0+m[8]*p.z+m[12])*Pm[0]/z, ny=(m[1]*p.x+m[5]*y0+m[9]*p.z+m[13])*Pm[5]/z;
    ST.vis=Math.abs(nx)<0.8&&Math.abs(ny)<0.8&&1.75/(2*z/Pm[5])>0.2; ST.nn++; ST.ny+=ny; ST.nx1=Math.max(ST.nx1,Math.abs(nx)); ST.nyLo=Math.min(ST.nyLo,ny); ST.nyHi=Math.max(ST.nyHi,ny); ST.sz+=1.75/(2*z/Pm[5]); ST.szN++; }
  function search(c,ms){ try{ const t0=o.now(); while(o.now()-t0<ms){ const r=c.gen.next(); if(r.done) return true; } }catch(e){ if(GL.console) console.warn("mxwar: the clip's lens",e); c.done=true; c.P=null; return true; } return false; }
  /* how long a frame may search: a share of the frame's own time (a Fire TV or a phone under load draws 10 to 30 pictures a second: a fixed 5 ms a picture was 5 per cent of the time there and the lens took 4 to 18 s; 2026-12-27) */
  const share=(dt,lo,k,hi)=>Math.max(lo,Math.min(hi,(dt||0)*1000*k));
  function pre(dt){
    if(NX&&NX.tm!==tm0()) NX=null;
    if(NX&&!NX.done&&(V.mode==="race"||modeOK(NX.sp))&&V.world){ search(NX,CL&&CL.phase==="play"?share(dt,NX.hurry?BUDGET:2.5,0.2,30):CL?0:share(dt,BUDGET,0.5,60)); }   /* (the next clip's lens is searched a little every frame while this one plays) */
    if(!CL) return; if(CL.tm!==tm0()||!modeOK(CL.sp)||!V.world){ finish(false); return; }
    if(CL.phase==="prep"){ if(search(CL,share(dt,BUDGET,0.5,60))){ if(!CL.P||!CL.P.length){ finish(false); return; } CAMS.replayCancel("clip"); CL.phase="play"; cut(0); } return; }
    if(CL.phase!=="play"||!(dt>0)) return;
    seenThrough();
    const P=CL.P[CL.pi]; CL.rate=rateOf(P,CL.ct); if(CL.over>0||CL.talk>0) CL.rate=Math.min(CL.rate,Math.max(0.3,1-((CL.over||0)+(CL.talk||0))*1.4)); CL.ct+=dt*1000*CL.rate; CL.wall+=dt;
    if(CL.sp.k==="fall"&&CL.fallT==null){ const r0=V.rs[P.subj[0]]; if(r0&&r0.crash){ CL.fallT=CL.ct; if(CL.pi===0) retime(CL); } }
    if(NX&&!NX.done&&CL.pi+1>=CL.P.length&&CL.soon!==CL.pi&&CL.ct>=P.to-420*CL.rate&&(CL.over||0)<5&&NX.tm===tm0()&&modeOK(NX.sp)&&!CL.sp.hold&&!NX.sp.wait){   /* (the next play's lens is not found yet: this picture runs on, into slow motion, 5 s at most: never a look at the gate between two plays) */
      search(NX,share(dt,12,0.45,60)); if(!NX.done){ CL.over=(CL.over||0)+dt; P.to=Math.max(P.to,CL.ct+430*CL.rate); } }
    if(CL.pi+1>=CL.P.length&&CL.ct>=P.to-420*CL.rate){ const tk=talking(); if(tk>1?(CL.talkA||0)<7:tk&&(CL.talkW||0)<3){ if(tk>1) CL.talkA=(CL.talkA||0)+dt; else CL.talkW=(CL.talkW||0)+dt; CL.talk=(CL.talkA||0)+(CL.talkW||0); P.to=Math.max(P.to,CL.ct+430*CL.rate); } }   /* (the owner: picture and words change together: the play's own line is being said (7 s at most) or about to come (3 s), the picture runs on, slower; booth.js) */
    if(CL.ct>=P.to-160*CL.rate&&CL.soon!==CL.pi){ CL.soon=CL.pi; try{ GL.document&&GL.document.dispatchEvent(new GL.CustomEvent("mxclipcut",{detail:{pass:CL.pi,of:CL.P.length}})); }catch(e){} if(!CL) return; }   /* (the page's wipe starts a moment before the cut; the page may end the clip inside that event: then this frame is done) */
    if(!CL) return;   /* (the page may stop the clip from inside that event: a play nobody talks over is cut short, show-ui.js) */
    if(CL.ct>=P.to){ if(CL.pi+1<CL.P.length) cut(CL.pi+1); else finish(true,true); } else if(CL.wall>(CL.sp.maxS||40)) finish(true); }
  const info=()=>CL?{vis:!!ST.vis,k:CL.sp.k||"",key:CL.key,phase:CL.phase,pass:CL.pi,of:CL.P?CL.P.length:0,name:CL.P&&CL.P[CL.pi]?CL.P[CL.pi].name:"",cam:CL.P&&CL.P[CL.pi]?CL.P[CL.pi].cam:"",mode:CL.P&&CL.P[CL.pi]?CL.P[CL.pi].mode:"",ct:Math.round(CL.ct),t:+CL.wall.toFixed(2),rate:+CL.rate.toFixed(2),log:CL.log,fr:{n:ST.n,smin:+ST.s0.toFixed(3),smax:+ST.s1.toFixed(3),smean:ST.n?+(ST.sm/ST.n).toFixed(3):0,xmax:+ST.x1.toFixed(3),small:ST.small,edge:ST.edge,ny:ST.nn?+(ST.ny/ST.nn).toFixed(2):0,nyLo:ST.nn?+ST.nyLo.toFixed(2):0,nyHi:ST.nn?+ST.nyHi.toFixed(2):0,nx:+ST.nx1.toFixed(2),pix:ST.szN?+(ST.sz/ST.szN).toFixed(3):0}}:null;
  function resetPass(){ ST.nn=0; ST.ny=0; ST.sz=0; ST.szN=0; ST.s0=9; ST.small=0; ST.n=0; }
  /* THE THINGS IN FRONT OF A CLIP'S LENS (the programme: "never a picture blocked by a thing in front of the lens; then move the thing"). The live cameras hand the world the riders' way at
     a cut and it leaves out the crew, the feather flags and the blocks in front of them (r3d-world.js after); a clip's lens rides along, so it hands none. Here, while a clip plays, the
     world's own after() gets the clip's way (its riders now and the spot of its moment), again whenever the lens has moved 3 m; the flagger's stand goes too when it stands in that line
     (with the flagger, who is crew). Everything comes back at the next cut of the live cameras. No camera value changes. */
  const WY={n:0,exit:false,P:new Float32Array(3*8)}, clrE=new V3(1e9,0,0); let clrPi=-1, clrC=null, stand=null, standW=null, standHid=false;
  function standOf(w){ if(standW===w) return stand; standW=w; stand=null; const g=w&&w.fin&&w.fin.grp; if(g) for(const c of g.children){ if(c.isGroup&&c.children.length===1&&c.children[0].isMesh&&Math.abs(c.position.x-0.9)<1e-3){ stand=c; break; } } return stand; }
  function clipClear(e){ const w=V.world; if(!w||!CL||!CL.P) return; const P=CL.P[CL.pi]; if(!P) return; if(clrC===CL&&clrPi===CL.pi&&clrE.distanceToSquared(e)<9) return; clrC=CL; clrPi=CL.pi; clrE.copy(e);
    let n=0; const put=(x,y,z)=>{ if(n<8){ WY.P[n*3]=x; WY.P[n*3+1]=y; WY.P[n*3+2]=z; n++; } };
    if(P.subj) for(let k=0;k<P.subj.length&&k<3;k++){ const r=V.rs[P.subj[k]]; if(r&&r.pos) put(r.pos.x,r.pos.y,r.pos.z); }
    if(P.lx!=null&&P.lz!=null) put(P.lx,P.ly!=null?P.ly:0,P.lz); WY.n=n;
    try{ if(w.crew&&w.crew.clear) w.crew.clear(e,WY); if(w.fin&&w.fin.clear) w.fin.clear(e,WY); if(w.props&&w.props.clear) w.props.clear(e,WY); }catch(x){}
    const st=standOf(w), fa=w.fin&&w.fin.flagAt; if(st&&fa){ const hid=inTheWay(e,WY,fa.x,fa.z,1.15,fa.y-2.6,fa.y+1.2); if(hid!==standHid){ standHid=hid; st.visible=!hid; } } }
  function clipClearEnd(){ if(standHid&&stand){ stand.visible=true; } standHid=false; clrC=null; clrPi=-1; }
  let afW=null;
  function wrapAfter(){ const w=V.world; if(!w||afW===w||typeof w.after!=="function") return; afW=w; const orig=w.after;
    w.after=function(cam,tgt,shot,way){ if(CL&&CL.phase==="play"&&shot&&shot.why==="clip"){ clipClear(cam.position); return; } if(standHid||clrC) clipClearEnd(); return orig.call(this,cam,tgt,shot,way); }; }
  function resetSt(){ ST.ny=0; ST.nn=0; ST.nx1=0; ST.nyLo=9; ST.nyHi=-9; ST.sz=0; ST.szN=0; ST.n=0; ST.s0=9; ST.s1=0; ST.sm=0; ST.x1=0; ST.xm=0; ST.small=0; ST.edge=0; }
  return {get on(){ return !!CL&&CL.phase==="play"; },get fin(){ return false; },get ct(){ return CL?CL.ct:0; },pre,sample,clip,take,key:keyOf,prep,ready,resetSt,stop:why=>{ NX=null; if(!CL) return false; if(CL.phase==="prep"){ const c=CL; CL=null; try{ c.res&&c.res(false); }catch(e){} return true; } finish(true,false); return true; },info,seen,log:(clr)=>{ const r=LOG.slice(); if(clr) LOG.length=0; return r; },plan:(sp)=>{ if(!can(sp)) return null; const c=mk(sp); c.gen=planOf(c); let g=0; while(!c.done&&g++<20000){ try{ c.gen.next(); }catch(e){ return null; } } return c.P?c.P.map(p=>({cam:p.cam,bucket:p.bucket,mode:p.mode,from:p.from|0,to:p.to|0,slow:p.slow})):null; }};
}
