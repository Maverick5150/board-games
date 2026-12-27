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
  function* findLens(frameAt,al,off,hs,P,W,bias,out,PA,tg){
    const C=V.C; let bs=-1e9, best=null, all=0; for(let i=0;i<W.length;i++) all+=W[i];
    for(const a of al) for(const sd of [-1,1]) for(const ofs of off){ const fa=frameAt(a), l=sd*((fa.hw||5)+ofs), p=CAMS.inFloor({x:fa.x-Math.sin(fa.th)*l,z:fa.z+Math.cos(fa.th)*l}), cd=clearDist(C,p.x,p.z)-0.1, g0=CAMS.terrainAt(p.x,p.z,fa.y);
      for(const h of hs){ if(h<minH(cd)) continue; const q=CAMS.safeCam(q1.set(p.x,g0+h,p.z),0.7), s=seesW(q,P,W,PA)/all, v=9*s-16*Math.max(0,0.93-sa1)-tight(cd)-legPen(q,P)-fore(q,P)-(tg?poleCost(q,tg):0)+bias(q,a,ofs,h,sd); if(v>bs){ bs=v; best={x:q.x,y:q.y,z:q.z,s,sa:sa1,sd,a,of:ofs,h,v}; } if(s>0.985) break; }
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
  const FR={az:0,ep:0,f:0,on:false,pass:-1};
  const asp=()=>V.W/Math.max(1,V.H);
  const wrf=(x,to,tau,dt)=>x+wr(to-x)*(1-Math.exp(-dt/Math.max(1e-3,tau)));
  /* THE RIG: the lens looks at the first man (P.subj[0]) so that he stands in the middle third of the picture, a good part of its height tall (P.fill), a little above the middle (the lower third's card sits under him);
     the second man only pulls the aim to his side as far as the first stays inside the middle third. The lens is a fixed point (the TV's action camera): it turns and zooms with him. ST is what a test reads (info().fr). */
  const ST={n:0,s0:9,s1:0,sm:0,x1:0,xm:0,small:0,edge:0,ny:0,nn:0,nx1:0,nyLo:9,nyHi:-9,sz:0,szN:0};
  function rigFrame(dt,snap,E,T,RG,sh){
    const P=CL&&CL.P[CL.pi]; if(!P) return; const c=P.eye; E.set(c.x,c.y,c.z);
    const ra=V.rs[P.subj[0]], pa=ra&&ra.pos&&(!ra.gone||ra.crash)?ra.pos:null, as=asp(); let az, ep, dh, size=0;
    if(pa){ const dx=pa.x-E.x, dz=pa.z-E.z; dh=Math.max(1.5,Math.hypot(dx,dz)); az=Math.atan2(dz,dx); const d3=Math.hypot(dh,pa.y-0.05-E.y), hA=1.75/d3;
      const v=clamp(hA/P.fill,P.fmin*PI/180,P.fmax*PI/180), Hf=2*Math.atan(Math.tan(v/2)*as); let sh2=0;
      const rb=P.subj.length>1?V.rs[P.subj[1]]:null, pb=rb&&rb.pos&&(!rb.gone||rb.crash)?rb.pos:null;
      if(pb){ const off=wr(Math.atan2(pb.z-E.z,pb.x-E.x)-az); sh2=clamp(off*0.5,-0.13*Hf,0.13*Hf); }
      az+=sh2; ep=Math.atan2(pa.y-0.05-E.y,dh)-0.08*v; size=hA/v;
      if(snap||!FR.on||FR.pass!==CL.pi){ FR.az=az; FR.ep=ep; FR.f=v; FR.on=true; FR.pass=CL.pi; } else if(dt>0){ FR.az=wrf(FR.az,az,P.pan,dt); FR.ep=fol(FR.ep,ep,P.pan*1.6,dt); FR.f=fol(FR.f,v,P.pan*3,dt); }
      if(dt>0&&CL.phase==="play"){ const Hc=2*Math.atan(Math.tan(FR.f/2)*as), sz=hA/FR.f, xo=Math.abs(wr(Math.atan2(pa.z-E.z,pa.x-E.x)-FR.az))/Hc; ST.n++; ST.sm+=sz; ST.s0=Math.min(ST.s0,sz); ST.s1=Math.max(ST.s1,sz); ST.xm+=xo; ST.x1=Math.max(ST.x1,xo); if(sz<0.25) ST.small++; if(xo>1/6) ST.edge++; } }
    else { dh=Math.max(3,Math.hypot(P.lx-E.x,P.lz-E.z)); const a2=Math.atan2(P.lz-E.z,P.lx-E.x), e2=Math.atan2(P.ly+0.8-E.y,dh); if(!FR.on||FR.pass!==CL.pi){ FR.az=a2; FR.ep=e2; FR.f=0.5; FR.on=true; FR.pass=CL.pi; } else { FR.az=a2; FR.ep=e2; } }
    const dL=Math.max(3,dh), ay=FR.az; T.set(E.x+Math.cos(ay)*dL,E.y+Math.tan(clamp(FR.ep,-1.2,1.2))*dL,E.z+Math.sin(ay)*dL); RG.fov=clamp(FR.f*R2D,6,60); RG.roll=0; RG.near=0.4; RG.clr=0.7; RG.follow=true; }

  /* ---------------- the plans: which passes a kind of moment has ---------------- */
  const idxOf=seat=>seat==null||seat<0?-1:V.rs.findIndex(r=>r.seat===seat);
  const dist2=(q,P)=>{ let d=0; for(let i=0;i<P.length;i++) d+=Math.hypot(P[i].x-q.x,P[i].z-q.z); return d/Math.max(1,P.length); };
  /* THE FINISH (a close one: the two men, the gap on the line; a win: the winner alone): the action lens beyond the line, beside the lane, low and near: the man grows out of the road and sweeps past the line;
     then the side lens level with the line, seen from over the lane: who was ahead. The tower of the flagman and the arch's legs must not stand between the lens and the line. */
  function* planFinish(sp){
    const C=V.C, K=Co(), f=K.frame(C,0,{}), tm=sp.tm, subj=[idxOf(sp.a),idxOf(sp.d)].filter(i=>i>=0); if(!subj.length) return false;
    const win=!(sp.d>=0), P1=[], W1=[], PA1=[]; for(const d of [-30,-21,-14,-8,-4,-1.5,0,2]){ P1.push(roadPt(d,0,1.1,new V3())); W1.push(d>-6?1.4:0.7); PA1.push(d>-12&&d<1); }
    const PL=[]; for(const d of [-2,0,2]) PL.push(roadPt(d,0,1.1,new V3()));   /* (the line itself: how far the lens is from it) */
    const P2=[], W2=[], PA2=[]; for(const d of [-6,-3,0,3]) for(const lt of [-2,0,2]){ P2.push(roadPt(d,lt,1.1,new V3())); W2.push(d===0?2.2:1); PA2.push(d===0||d===-3); }
    const o1={}, o2={}, lx=f.x, lz=f.z, ly=f.y||0, onLine=a=>K.frame(C,K.wrap(C,a),tA);
    const FA=V.world&&V.world.fin&&V.world.fin.flagAt, LP=roadPt(0,0,1.1,new V3()), blocked=q=>{ if(!FA) return 0; const dx=LP.x-q.x, dz=LP.z-q.z, L2=dx*dx+dz*dz||1; let u=((FA.x-q.x)*dx+(FA.z-q.z)*dz)/L2; u=Math.max(0,Math.min(1,u)); const d=Math.hypot(q.x+dx*u-FA.x,q.z+dz*u-FA.z); return d<4?6:d<7?2:0; };
    yield* findLens(onLine,[3,5,8,11],[3.5,5,6.5,9],[1.2,1.6,2.1,2.8,4.4,6.0],P1,W1,(q,a,of,h)=>-0.30*Math.abs(h-1.7)-0.05*Math.abs(of-5.5)-0.04*Math.abs(a-6)-0.18*Math.max(0,dist2(q,PL)-11)-taboo(sp,q)-blocked(q),o1,PA1,LP); if(!o1.best) return false;
    yield* findLens(onLine,[-9,-6,-3,3,6,9],[6,8,11,14],[2.2,3.0,4.0,5.5],P2,W2,(q,a,of,h,sd)=>-0.03*Math.abs(Math.abs(a)-5)-0.06*Math.abs(of-8)-0.07*Math.abs(h-3.2)-(Math.hypot(q.x-o1.best.x,q.z-o1.best.z)<7?3:0)-taboo(sp,q)-blocked(q)+(sd!==o1.best.sd?0.4:0),o2,PA2,LP);
    const slow=clamp(sp.slow>0?sp.slow:0.4,0.12,1), lo=sp.t0!=null?sp.t0:0, hi=sp.t1!=null?sp.t1:1e12, P=[];
    P.push({from:Math.max(lo,tm-(win?2400:sp.two?2200:1800)),to:Math.min(hi,tm+(win?1400:sp.two?1200:1000)),sa:tm/1000-(sp.two?0.8:0.6),sb:tm/1000+(sp.two?0.5:0.4),slow:slow,eye:o1.best,subj:subj,lx:lx,lz:lz,ly:ly,fill:win?0.44:0.40,fmin:7,fmax:36,pan:0.07,name:"action"});
    if(o2.best&&sp.two) P.push({from:Math.max(lo,tm-1600),to:Math.min(hi,tm+700),sa:tm/1000-0.6,sb:tm/1000+0.4,slow:Math.max(0.12,slow*1.2),eye:o2.best,subj:subj,lx:lx,lz:lz,ly:ly,fill:0.34,fmin:9,fmax:40,pan:0.09,name:"side"});
    return P.filter(p=>p.to>p.from+500); }

  /* ANY OTHER MOMENT (a pass, the lead, a fall, the holeshot): where the riders were round the moment (the model's walker through o.where), a lens beside that piece of road that sees the first man all the way (a hard rule: a candidate
     with a block, a sign or a pole between it and him loses against any that sees him), low and near, and a second one higher for the second look. A FALL runs from the first wobble until the next riders have passed the place. */
  const frameD=D=>{ const C=V.C, K=Co(), l=K.atD(C,Math.max(0,D),tA); return l.onStart?K.startFrame(C,Math.max(0,D),tB):K.frame(C,l.s,tB); };
  const ptD=(D,lat,h,out)=>{ const C=V.C, K=Co(), l=K.atD(C,Math.max(0,D),tA), onS=l.onStart, sS=l.s, f=onS?K.startFrame(C,Math.max(0,D),tB):K.frame(C,sS,tB), g=onS?(f.y||0):K.ground(C,sS,lat); return out.set(f.x-Math.sin(f.th)*lat,g+h,f.z+Math.cos(f.th)*lat); };
  function passEnd(sp,D0){   /* the time when the men behind (those within 45 m of the place at the moment) have all passed it */
    let end=sp.tm+3000; const tm=sp.tm; for(const r of V.rs){ if(r.seat===sp.a) continue; const w0=o.where(r.seat,tm,sp.G); if(!w0||w0.D==null||w0.D>D0||D0-w0.D>45) continue;
      for(let t=tm;t<=tm+7000;t+=250){ const w=o.where(r.seat,t,sp.G); if(w&&w.D!=null&&w.D>=D0){ end=Math.max(end,t+700); break; } } }
    return Math.min(end,tm+7000); }
  function* planAt(sp){
    const C=V.C, tm=sp.tm, k=sp.k, seats=[sp.a,sp.d].filter(x=>x!=null&&x>=0), subj=seats.map(idxOf).filter(i=>i>=0); if(!subj.length) return false;
    const P1=[], W1=[], PA1=[]; let D0=null; const PM=[]; for(const dt of [-2500,-1700,-1000,-500,0,400,900]){ for(const seat of seats){ const w=o.where(seat,tm+dt,sp.G); if(!w||w.D==null) continue; if(dt===0&&D0==null) D0=w.D; if(dt===0) PM.push(ptD(w.D,0,1,new V3())); P1.push(ptD(w.D,0,k==="fall"?0.55:1.1,new V3())); W1.push(dt>=-500&&dt<=400?1.6:0.8); PA1.push(seat===sp.a); } }
    if(D0==null||!P1.length) return false; const mid=ptD(D0,0,0,new V3()), lx=mid.x, lz=mid.z, ly=mid.y, here=a=>frameD(D0+a), o1={}, o2={};
    const fall=k==="fall"; yield* findLens(here,[-12,-7,-3,3,7,12],fall?[5,7,10]:[4,5.5,8],fall?[1.6,2.2,3.0,4.0,5.5]:[1.2,1.6,2.1,2.8,4.4,6.0],P1,W1,(q,a,of,h)=>-0.30*Math.abs(h-(fall?2.4:1.7))-0.05*Math.abs(of-(fall?7:5.5))-0.03*Math.abs(a-4)-0.20*Math.max(0,dist2(q,PM)-(fall?13:11))-0.5*Math.max(0,5-dist2(q,PM))-taboo(sp,q),o1,PA1,PM[0]);   /* (a man on the ground is hidden by the blocks beside the track from a low lens: a fall is filmed from a little higher) */ if(!o1.best) return false;
    const slow=clamp(sp.slow>0?sp.slow:0.5,0.12,1), lo=sp.t0!=null?sp.t0:0, hi=sp.t1!=null?sp.t1:1e12, pre=fall?2200:k==='lead'?2200:k==='holeshot'?2200:1800, post=fall?(passEnd(sp,D0)-tm):k==='lead'?1600:1500, P=[];
    P.push({from:Math.max(lo,tm-pre),to:Math.min(hi,tm+post),sa:tm/1000-(fall?0.4:0.5),sb:tm/1000+(fall?1.2:0.6),slow:slow,eye:o1.best,subj:subj,lx:lx,lz:lz,ly:ly,fill:fall?0.40:0.44,fmin:8,fmax:38,pan:fall?0.10:0.07,name:"action"});
    if(sp.two!==false&&!fall&&k==="lead"){ yield* findLens(here,[-10,-5,0,5,10],[8,11,15],[3.0,4.2,5.5],P1,W1,(q,a,of,h,sd)=>-0.04*Math.abs(of-11)-0.07*Math.abs(h-4.2)-0.10*Math.max(0,dist2(q,PM)-15)-taboo(sp,q)-(Math.hypot(q.x-o1.best.x,q.z-o1.best.z)<7?3:0)+(sd!==o1.best.sd?0.4:0),o2,PA1,PM[0]);
      if(o2.best) P.push({from:Math.max(lo,tm-1800),to:Math.min(hi,tm+1300),sa:tm/1000-0.7,sb:tm/1000+0.6,slow:Math.max(0.12,slow*0.8),eye:o2.best,subj:subj,lx:lx,lz:lz,ly:ly,fill:0.34,fmin:10,fmax:44,pan:0.10,name:"high"}); }
    return P.filter(p=>p.to>p.from+500); }

  /* ---------------- the clip ---------------- */
  let NX=null;   /* the next clip, its lens being searched while another clip plays (or while the live picture is on): clip() with the same moment takes it over at once */
  const keyOf=sp=>(sp.k||"")+"|"+(sp.tm|0)+"|"+sp.a+"|"+sp.d;
  const mk=sp=>({sp,res:null,pr:null,key:keyOf(sp),phase:"prep",P:null,pi:0,ct:0,wall:0,rate:1,tm:o.tm(),gen:null,log:[],soon:-1});
  const can=sp=>!(V.mode!=="race"||o.motion()==="off"||!V.C||!V.world||!(sp&&sp.tm>=0)||!o.tm()||sp.G&&!(o.fits&&o.fits(sp.G)));
  function clip(sp){
    if(V.finished) try{ pitsOf(THREE).warm(V); }catch(e){}   /* (the programme: the interview's pits set is built in slices while the race is shown again) */
    try{ wrapAfter(); }catch(e){}
    if(!can(sp)) return Promise.resolve(false); const key=keyOf(sp);
    if(CL) return CL.key===key&&CL.pr?CL.pr:Promise.resolve(false);   /* (a clip that took over by itself at the end of the one before is the one asked for) */
    let c=NX&&NX.key===key&&NX.tm===o.tm()?NX:null; NX=null; if(!c){ c=mk(sp); c.gen=planOf(c); } if(!c.pr) c.pr=new Promise(res=>{ c.res=res; }); CL=c; return c.pr; }
  /* clipPrep(spec): begin to search the lens of a clip that will be asked for soon; clipReady(spec) -> true when it is found (or none can be) */
  function prep(sp){ if(!can(sp)) return false; const key=keyOf(sp); if(CL&&CL.key===key||NX&&NX.key===key&&NX.tm===o.tm()) return true; NX=mk(sp); NX.gen=planOf(NX); NX.pr=new Promise(res=>{ NX.res=res; }); return true; }
  const ready=sp=>{ const key=keyOf(sp); return !!(CL&&CL.key===key||NX&&NX.key===key&&NX.done); };
  function* planOf(c){ const sp=c.sp; usedFor(sp);
    const P=sp.k==='finish'||sp.k==='win'?yield* planFinish(sp):yield* planAt(sp); c.P=P||null; c.done=true; if(P) remember(sp,P); return P; }   /* (the winner: his own two lenses, like a close finish with one man: the live finish show's cameras have a pole in the middle and a tiny man) */
  function finish(ok,chain){ if(!CL) return; const c=CL; c.phase="done"; if(c.seeked) o.seek(false,c.sp.G); CL=null; ST.n=ST.n;
    const n=ok&&chain&&NX&&NX.done&&NX.P&&NX.P.length&&NX.tm===o.tm()?NX:null;
    if(n){ NX=null; CL=n; n.phase="play"; if(!n.pr) n.pr=new Promise(res=>{ n.res=res; }); CAMS.replayCancel("clip"); cut(0); } else if(ok) CAMS.pickShot(true);
    try{ c.res&&c.res(!!ok); }catch(e){} }
  function cut(i){ const P=CL.P[i]; if(i===0) resetSt(); CL.pi=i; CL.ct=P.from; CL.soon=-1; CL.log.push([i,P.name]); o.seek(true,CL.sp.G); CL.seeked=true; FR.on=false;
    CAMS.setShot({type:"show",subj:P.subj[0],pri:99,min:1e9,max:1e9,own:()=>!!CL&&CL.phase==="play",why:"clip",reason:"the show",free:true,rig:rigFrame,cam:null}); }
  /* where the first man really is in the picture the camera drew last (what a test reads: info().fr.ny / nx / pix = the share of the picture's height he stands in) */
  function seenThrough(){ const P=CL.P[CL.pi], ra=P&&V.rs[P.subj[0]], cam=V.cam; if(!ra||!ra.pos||!cam||(ra.gone&&!ra.crash)) return; const m=cam.matrixWorldInverse.elements, Pm=cam.projectionMatrix.elements, p=ra.pos, y0=p.y-0.05;
    const z=-(m[2]*p.x+m[6]*y0+m[10]*p.z+m[14]); if(z<0.5) return; const nx=(m[0]*p.x+m[4]*y0+m[8]*p.z+m[12])*Pm[0]/z, ny=(m[1]*p.x+m[5]*y0+m[9]*p.z+m[13])*Pm[5]/z;
    ST.vis=Math.abs(nx)<0.8&&Math.abs(ny)<0.8&&1.75/(2*z/Pm[5])>0.2; ST.nn++; ST.ny+=ny; ST.nx1=Math.max(ST.nx1,Math.abs(nx)); ST.nyLo=Math.min(ST.nyLo,ny); ST.nyHi=Math.max(ST.nyHi,ny); ST.sz+=1.75/(2*z/Pm[5]); ST.szN++; }
  function search(c,ms){ try{ const t0=o.now(); while(o.now()-t0<ms){ const r=c.gen.next(); if(r.done) return true; } }catch(e){ if(GL.console) console.warn("mxwar: the clip's lens",e); c.done=true; c.P=null; return true; } return false; }
  function pre(dt){
    if(NX&&NX.tm!==o.tm()) NX=null;
    if(NX&&!NX.done&&V.mode==="race"&&V.world){ search(NX,CL&&CL.phase==="play"?2.5:CL?0:BUDGET); }   /* (the next clip's lens is searched a little every frame while this one plays) */
    if(!CL) return; if(!(CL.tm===o.tm()||CL.seeked&&CL.sp.G&&o.tm()===CL.sp.G.tm)||V.mode!=="race"||!V.world){ finish(false); return; }
    if(CL.phase==="prep"){ if(search(CL,BUDGET)){ if(!CL.P||!CL.P.length){ finish(false); return; } CAMS.replayCancel("clip"); CL.phase="play"; cut(0); } return; }
    if(CL.phase!=="play"||!(dt>0)) return;
    seenThrough();
    const P=CL.P[CL.pi]; CL.rate=rateOf(P,CL.ct); CL.ct+=dt*1000*CL.rate; CL.wall+=dt;
    if(CL.ct>=P.to-160*CL.rate&&CL.soon!==CL.pi){ CL.soon=CL.pi; try{ GL.document&&GL.document.dispatchEvent(new GL.CustomEvent("mxclipcut",{detail:{pass:CL.pi,of:CL.P.length}})); }catch(e){} }   /* (the page's wipe starts a moment before the cut) */
    if(CL.ct>=P.to){ if(CL.pi+1<CL.P.length) cut(CL.pi+1); else finish(true,true); } else if(CL.wall>(CL.sp.maxS||40)) finish(true); }
  const info=()=>CL?{vis:!!ST.vis,k:CL.sp.k||"",key:CL.key,phase:CL.phase,pass:CL.pi,of:CL.P?CL.P.length:0,name:CL.P&&CL.P[CL.pi]?CL.P[CL.pi].name:"",ct:Math.round(CL.ct),t:+CL.wall.toFixed(2),rate:+CL.rate.toFixed(2),log:CL.log,fr:{n:ST.n,smin:+ST.s0.toFixed(3),smax:+ST.s1.toFixed(3),smean:ST.n?+(ST.sm/ST.n).toFixed(3):0,xmax:+ST.x1.toFixed(3),small:ST.small,edge:ST.edge,ny:ST.nn?+(ST.ny/ST.nn).toFixed(2):0,nyLo:ST.nn?+ST.nyLo.toFixed(2):0,nyHi:ST.nn?+ST.nyHi.toFixed(2):0,nx:+ST.nx1.toFixed(2),pix:ST.szN?+(ST.sz/ST.szN).toFixed(3):0}}:null;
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
  return {get on(){ return !!CL&&CL.phase==="play"; },get fin(){ return false; },get ct(){ return CL?CL.ct:0; },pre,sample,clip,prep,ready,resetSt,stop:why=>{ NX=null; if(!CL) return false; if(CL.phase==="prep"){ const c=CL; CL=null; try{ c.res&&c.res(false); }catch(e){} return true; } finish(true,false); return true; },info,seen};
}
