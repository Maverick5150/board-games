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
const GL=typeof window!=="undefined"?window:globalThis;
const PI=Math.PI, R2D=180/PI, lerp=(a,b,t)=>a+(b-a)*t;
const HZ=10, NMAX=24000, BUDGET=5;   /* the seen ring: 24,000 tenths of a second = 40 minutes of race; ms of lens search a frame */
const fol=(x,to,tau,dt)=>x+(to-x)*(1-Math.exp(-dt/Math.max(1e-3,tau)));
const wr=a=>a>PI?a-2*PI:a<-PI?a+2*PI:a;

export function createShow(o){
  const V=o.view, CAMS=o.cams, Co=()=>GL.MXWar.Course, V3=THREE.Vector3;
  let CL=null;   /* the clip that is on or being prepared */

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
  const near=(q,P)=>{ let d=0; for(let i=0;i<P.length;i++) d+=Math.hypot(P[i].x-q.x,P[i].z-q.z); return d/Math.max(1,P.length); };   /* (the mean distance to the riders' places) */
  const seesW=(q,P,W)=>{ let s=0; for(let i=0;i<P.length;i++) if(!flagStand(q,P[i])&&CAMS.sees(q,P[i],0.12)) s+=W[i]; return s; };   /* (the first call sets the legs) */

  /* the lens for a pass: candidates {al: metres along the road from the spot, sd: the side, off: metres beyond the lane's edge, h: heights}; best by what it sees of P (weights W) and by taste (bias(q, al, off, h)).
     A generator: it yields after every place, the show's frame loop gives it a few ms at a time. The result goes to out.best */
  function* findLens(frameAt,al,off,hs,P,W,bias,out){
    const C=V.C; let bs=-1e9, best=null, all=0; for(let i=0;i<W.length;i++) all+=W[i];
    for(const a of al) for(const sd of [-1,1]) for(const ofs of off){ const fa=frameAt(a), l=sd*((fa.hw||5)+ofs), p=CAMS.inFloor({x:fa.x-Math.sin(fa.th)*l,z:fa.z+Math.cos(fa.th)*l}), cd=clearDist(C,p.x,p.z)-0.1, g0=CAMS.terrainAt(p.x,p.z,fa.y);
      for(const h of hs){ if(h<minH(cd)) continue; const q=CAMS.safeCam(q1.set(p.x,g0+h,p.z),0.7), s=seesW(q,P,W)/all, v=9*s-tight(cd)-legPen(q,P)-fore(q,P)+bias(q,a,ofs,h,sd); if(v>bs){ bs=v; best={x:q.x,y:q.y,z:q.z,s,sd,a,of:ofs,h,v}; } if(s>0.985) break; }
      yield; }
    out.best=best; return best; }

  /* A MOMENT SHOWN TWICE DOES NOT LOOK THE SAME (the post-race show, then the pre-race's look back at the same race): the lenses this record's moments were filmed from are remembered (the record, the kind, the time, the place); the next time the
     same moment is asked for (the same kind, within 4 s), a lens within 9 m of an earlier one costs 3: the other side, another height, another distance */
  const USED=[]; let usedG=null; const usedFor=sp=>{ const g=sp.G||o.tm(); if(g!==usedG){ USED.length=0; usedG=g; } };
  const taboo=(sp,q)=>{ for(let i=0;i<USED.length;i++){ const u=USED[i]; if(u.k===sp.k&&Math.abs(u.tm-sp.tm)<4000&&Math.hypot(u.x-q.x,u.z-q.z)<9&&Math.abs(u.y-q.y)<4) return 5; } return 0; };
  const remember=(sp,P)=>{ for(const p of P) if(p.eye){ USED.push({k:sp.k,tm:sp.tm,x:p.eye.x,y:p.eye.y,z:p.eye.z}); if(USED.length>80) USED.shift(); } };
  /* ---------------- the clip's clock: slow motion round the moment (the race is the model's, only the time it is shown in changes) ---------------- */
  const rateOf=(P,ct)=>{ if(!(P.slow<1)) return 1; const t=ct/1000, a=P.sa, b=P.sb; return 1-(1-P.slow)*sstep(a-0.45,a,t)*(1-sstep(b,b+0.45,t)); };

  /* ---------------- the rigs: a fixed lens that frames the riders ---------------- */
  const FR={x:0,y:0,z:0,f:0,am:0,ep:0,on:false,pass:-1};
  const asp=()=>V.W/Math.max(1,V.H), vOfH=h=>2*Math.atan(Math.tan(clamp(h,0.02,2.6)/2)/asp());
  function rigFrame(dt,snap,E,T,RG,sh){
    const P=CL&&CL.P[CL.pi]; if(!P) return; const c=P.eye; E.set(c.x,c.y,c.z);
    const b=Math.atan2(P.lz-E.z,P.lx-E.x), dL=Math.max(3,Math.hypot(P.lx-E.x,P.lz-E.z)); let a0=9, a1=-9, e0=9, e1=-9, n=0, dn=0;
    for(let q=0;q<P.subj.length;q++){ const r=V.rs[P.subj[q]], p=r&&r.pos; if(!p||r.gone&&!r.crash) continue; const d=Math.max(2.5,Math.hypot(p.x-E.x,p.z-E.z)), a=wr(Math.atan2(p.z-E.z,p.x-E.x)-b), h=Math.atan(1.25/d);
      a0=Math.min(a0,a-h); a1=Math.max(a1,a+h); e0=Math.min(e0,Math.atan2(p.y-0.2-E.y,d)); e1=Math.max(e1,Math.atan2(p.y+1.8-E.y,d)); n++; dn+=d; }
    if(!n){ a0=-0.1; a1=0.1; e0=Math.atan2(P.ly-0.5-E.y,dL); e1=e0+0.2; }
    if(P.line){ const h=Math.atan(P.line/dL); a0=Math.min(a0,-h); a1=Math.max(a1,h); e0=Math.min(e0,Math.atan2(P.ly-0.3-E.y,dL)); e1=Math.max(e1,Math.atan2(P.ly+1.2-E.y,dL)); }   /* (the line itself is in the picture: who was ahead) */
    const v=clamp(Math.max(vOfH((a1-a0)*1.5),(e1-e0)*1.45),P.fmin*PI/180,P.fmax*PI/180), am=(a0+a1)/2-0.15*2*Math.atan(Math.tan(v/2)*asp()), ep=(e0+e1)/2+0.04*v, want=v*R2D, fresh=snap||!FR.on||FR.pass!==CL.pi;
    if(fresh){ FR.am=am; FR.ep=ep; FR.f=want; FR.on=true; FR.pass=CL.pi; } else if(dt>0){ const k=P.pan; FR.am=fol(FR.am,am,k,dt); FR.ep=fol(FR.ep,ep,k*1.2,dt); FR.f=fol(FR.f,want,k*2.2,dt); }
    const ay=b+FR.am; T.set(E.x+Math.cos(ay)*dL,E.y+Math.tan(clamp(FR.ep,-1.2,1.2))*dL,E.z+Math.sin(ay)*dL); RG.fov=clamp(FR.f,6,60); RG.roll=0; RG.near=0.4; RG.clr=0.7; RG.follow=true; }

  /* ---------------- the plans: which passes a kind of moment has ---------------- */
  const idxOf=seat=>seat==null||seat<0?-1:V.rs.findIndex(r=>r.seat===seat);
  function* planFinish(sp){
    const C=V.C, K=Co(), f=K.frame(C,0,{}), tm=sp.tm, subj=[idxOf(sp.a),idxOf(sp.d)].filter(i=>i>=0); if(!subj.length) return false;
    const P1=[], W1=[]; for(const d of [-30,-21,-14,-8,-4,-1.5,0,2]){ P1.push(roadPt(d,0,1.1,new V3())); W1.push(d>-6?1.4:0.7); }
    const PL=[]; for(const d of [-2,0,2]) PL.push(roadPt(d,0,1.1,new V3()));   /* (the line itself: how far the lens is from it) */
    const P2=[], W2=[]; for(const d of [-6,-3,0,3]) for(const lt of [-2,0,2]){ P2.push(roadPt(d,lt,1.1,new V3())); W2.push(d===0?2.2:1); }
    const o1={}, o2={}, lx=f.x, lz=f.z, ly=f.y||0, onLine=a=>K.frame(C,K.wrap(C,a),tA);
    /* the flagman's tower must not stand between the lens and the line (the winner crosses there): a lens whose sight line passes within 4 m of it, or that stands beside it, is bad */
    const FA=V.world&&V.world.fin&&V.world.fin.flagAt, LP=roadPt(0,0,1.1,new V3()), blocked=q=>{ if(!FA) return 0; const dx=LP.x-q.x, dz=LP.z-q.z, L2=dx*dx+dz*dz||1; let u=((FA.x-q.x)*dx+(FA.z-q.z)*dz)/L2; u=Math.max(0,Math.min(1,u)); const d=Math.hypot(q.x+dx*u-FA.x,q.z+dz*u-FA.z); return d<4?6:d<7?2:0; };
    /* the action lens: beyond the line, beside the lane, low: the pair grows out of the road and sweeps past the line */
    yield* findLens(onLine,[4,7,10],[4.5,6.5,9],[1.5,2.0,2.8],P1,W1,(q,a,of,h)=>-0.10*Math.abs(h-2.0)-0.05*Math.abs(of-6.5)-0.04*Math.abs(a-7)-0.05*near(q,PL)-taboo(sp,q)-blocked(q),o1); if(!o1.best) return false;
    /* the high side lens: level with the line, seen from over the lane: who was ahead */
    yield* findLens(onLine,[-9,-6,-3,3,6,9],[6,8,11,14],[2.4,3.4,4.6,6.5],P2,W2,(q,a,of,h,sd)=>-0.03*Math.abs(Math.abs(a)-5)-0.06*Math.abs(of-9)-0.05*Math.abs(h-3.6)-(Math.hypot(q.x-o1.best.x,q.z-o1.best.z)<7?3:0)-taboo(sp,q)-blocked(q)+(sd!==o1.best.sd?0.4:0),o2);
    const slow=clamp(sp.slow>0?sp.slow:0.3,0.12,1), lo=sp.t0!=null?sp.t0:0, hi=sp.t1!=null?sp.t1:1e12, P=[];
    P.push({from:Math.max(lo,tm-1900),to:Math.min(hi,tm+1500),sa:tm/1000-1.0,sb:tm/1000+0.7,slow:slow,eye:o1.best,subj:subj,lx:lx,lz:lz,ly:ly,line:2.6,fmin:7,fmax:44,pan:0.10,name:"action"});
    if(o2.best) P.push({from:Math.max(lo,tm-2600),to:Math.min(hi,tm+1100),sa:tm/1000-0.9,sb:tm/1000+0.5,slow:Math.max(0.12,slow*0.8),eye:o2.best,subj:subj,lx:lx,lz:lz,ly:ly,line:3.4,fmin:9,fmax:46,pan:0.14,name:"side"});
    return P.filter(p=>p.to>p.from+500); }

  /* ANY OTHER MOMENT (a pass, the lead, a fall, the holeshot, a person's moment): where the riders were round the moment (the model's walker through o.where), a lens beside that piece of road that sees all of it, and a second one high above it for the
     second look. The lens is searched before the clock moves, so it sees the road as the riders will ride it. */
  const frameD=D=>{ const C=V.C, K=Co(), l=K.atD(C,Math.max(0,D),tA); return l.onStart?K.startFrame(C,Math.max(0,D),tB):K.frame(C,l.s,tB); };
  const ptD=(D,lat,h,out)=>{ const C=V.C, K=Co(), l=K.atD(C,Math.max(0,D),tA), onS=l.onStart, sS=l.s, f=onS?K.startFrame(C,Math.max(0,D),tB):K.frame(C,sS,tB), g=onS?(f.y||0):K.ground(C,sS,lat); return out.set(f.x-Math.sin(f.th)*lat,g+h,f.z+Math.cos(f.th)*lat); };
  function* planAt(sp){
    const C=V.C, tm=sp.tm, k=sp.k, seats=[sp.a,sp.d].filter(x=>x!=null&&x>=0), subj=seats.map(idxOf).filter(i=>i>=0); if(!subj.length) return false;
    const P1=[], W1=[]; let D0=null; const PM=[]; for(const dt of [-2500,-1700,-1000,-500,0,400,900]){ for(const seat of seats){ const w=o.where(seat,tm+dt,sp.G); if(!w||w.D==null) continue; if(dt===0&&D0==null) D0=w.D; if(dt===0) PM.push(ptD(w.D,0,1,new V3())); P1.push(ptD(w.D,0,k==="fall"?0.55:1.1,new V3())); W1.push(dt>=-500&&dt<=400?1.6:0.8); } }
    if(D0==null||!P1.length) return false; const mid=ptD(D0,0,0,new V3()), fm=frameD(D0), lx=mid.x, lz=mid.z, ly=mid.y, here=a=>frameD(D0+a), o1={}, o2={};
    const fallK=k==="fall"; yield* findLens(here,[-14,-8,-4,4,8,14],fallK?[6,9,13]:[4,6,9],fallK?[2.2,3.2,4.6]:[1.5,2.1,3.0],P1,W1,(q,a,of,h)=>-0.10*Math.abs(h-(fallK?2.8:2.0))-0.05*Math.abs(of-(fallK?9:6))-0.03*Math.abs(a-4)-0.05*near(q,PM)-taboo(sp,q),o1);   /* (a man on the ground is hidden by the blocks beside the track from a low lens: a fall is filmed from over them) */ if(!o1.best) return false;
    const fall=k==="fall", slow=clamp(sp.slow>0?sp.slow:fall?0.35:0.4,0.12,1), lo=sp.t0!=null?sp.t0:0, hi=sp.t1!=null?sp.t1:1e12, pre=fall?3600:3000, post=fall?3200:2000, P=[];
    P.push({from:Math.max(lo,tm-pre),to:Math.min(hi,tm+post),sa:tm/1000-(fall?0.9:0.8),sb:tm/1000+(fall?1.7:1.0),slow:slow,eye:o1.best,subj:subj,lx:lx,lz:lz,ly:ly,line:0,fmin:9,fmax:46,pan:0.12,name:"action"});
    if(sp.two!==false&&(fall||k==="pass"||k==="lead")){ yield* findLens(here,[-10,-5,0,5,10],fall?[8,12,16]:[8,11,15],fall?[6,8.5,11]:[3.5,5,7],P1,W1,(q,a,of,h,sd)=>-0.04*Math.abs(of-(fall?12:11))-0.05*Math.abs(h-(fall?8.5:5))-0.04*near(q,PM)-taboo(sp,q)-(Math.hypot(q.x-o1.best.x,q.z-o1.best.z)<7?3:0)+(sd!==o1.best.sd?0.4:0),o2);
      if(o2.best) P.push({from:Math.max(lo,tm-(fall?2200:1800)),to:Math.min(hi,tm+(fall?2600:1300)),sa:tm/1000-0.7,sb:tm/1000+(fall?1.2:0.6),slow:Math.max(0.12,slow*0.8),eye:o2.best,subj:subj,lx:lx,lz:lz,ly:ly,line:0,fmin:12,fmax:48,pan:0.16,name:"high"}); }
    return P.filter(p=>p.to>p.from+500); }

  /* ---------------- the clip ---------------- */
  function clip(sp){
    if(CL||V.mode!=="race"||o.motion()==="off"||!V.C||!V.world||!(sp&&sp.tm>=0)||!o.tm()||sp.G&&!(o.fits&&o.fits(sp.G))) return Promise.resolve(false);
    return new Promise(res=>{ CL={sp,res,phase:"prep",P:null,pi:0,ct:0,wall:0,rate:1,tm:o.tm(),gen:null,rate0:1,log:[]}; CL.gen=planOf(sp); }); }
  function* planOf(sp){ usedFor(sp); if(sp.k==='win'){ const WT=sp.G?sp.G.tm:o.tm(), f=WT&&WT.flag; if(!(f>0)) return false; CL.P=[{from:Math.max(sp.t0!=null?sp.t0:0,f-4700),to:(sp.t1!=null&&sp.t1>f?Math.min(f+16000,sp.t1):f+16000),slow:1,fin:true,subj:[],eye:null,name:"winner"}]; return CL.P; }   /* the winner's celebration: the finish show itself runs again on the clock (r3d-finish.js: the crossing, his ride, his trick), from its own lenses */
    const P=sp.k==='finish'?yield* planFinish(sp):yield* planAt(sp); CL.P=P||null; if(P) remember(sp,P); return P; }
  function finish(ok){ if(!CL) return; const c=CL; c.phase="done"; if(c.seeked) o.seek(false,c.sp.G); CL=null; if(ok) CAMS.pickShot(true); try{ c.res(!!ok); }catch(e){} }
  function cut(i){ const P=CL.P[i]; CL.pi=i; CL.ct=P.from; CL.log.push([i,P.name]); o.seek(true,CL.sp.G); CL.seeked=true; FR.on=false; if(P.fin){ CAMS.pickShot(true); return; }
    CAMS.setShot({type:"show",subj:P.subj[0],pri:99,min:1e9,max:1e9,own:()=>!!CL&&CL.phase==="play",why:"clip",reason:"the show",free:true,rig:rigFrame,cam:null}); }
  function pre(dt){
    if(!CL) return; if(!(CL.tm===o.tm()||CL.seeked&&CL.sp.G&&o.tm()===CL.sp.G.tm)||V.mode!=="race"||!V.world){ finish(false); return; }
    if(CL.phase==="prep"){ try{ const t0=o.now(); while(o.now()-t0<BUDGET){ const r=CL.gen.next(); if(r.done){ if(!CL.P||!CL.P.length){ finish(false); return; } CAMS.replayCancel("clip"); CL.phase="play"; cut(0); break; } } }catch(e){ if(GL.console) console.warn("mxwar: the clip's lens",e); finish(false); } return; }
    if(CL.phase!=="play"||!(dt>0)) return;
    const P=CL.P[CL.pi]; CL.rate=rateOf(P,CL.ct); CL.ct+=dt*1000*CL.rate; CL.wall+=dt;
    if(P.fin&&CL.ct>P.from+1500&&o.fin){ const fi=o.fin(), e=fi?fi.info():null; if(!e||!e.on&&e.t>1.5&&(e.late||e.t>0.8&&CL.ct>P.from+5000)||e.tl!=null&&e.t>e.tl+2.4) CL.ct=P.to; }
    if(CL.ct>=P.to){ if(CL.pi+1<CL.P.length) cut(CL.pi+1); else finish(true); } else if(CL.wall>(CL.sp.maxS||40)) finish(true); }
  const info=()=>CL?{k:CL.sp.k||"",phase:CL.phase,pass:CL.pi,of:CL.P?CL.P.length:0,name:CL.P&&CL.P[CL.pi]?CL.P[CL.pi].name:"",ct:Math.round(CL.ct),t:+CL.wall.toFixed(2),rate:+CL.rate.toFixed(2),log:CL.log}:null;
  return {get on(){ return !!CL&&CL.phase==="play"; },get fin(){ return !!CL&&CL.phase==="play"&&!!CL.P&&!!CL.P[CL.pi]&&!!CL.P[CL.pi].fin; },get ct(){ return CL?CL.ct:0; },pre,sample,clip,stop:why=>{ if(!CL) return false; if(CL.phase==="prep"){ const c=CL; CL=null; try{ c.res(false); }catch(e){} return true; } finish(true); return true; },info,seen};
}
