/* MOTOCROSS WAR 3D - PAST A FALL, ON THE GROUND (2026-12-27; the CEO: "when there's a big pile up, the riders, they can't keep going fast and hopping over the bikes like bunny rabbits ... they need to slow down, maneuver their way around on the
   ground and not running people over ... It's gonna slow them down."). VIEW ONLY: where and how fast a rider is DRAWN while somebody lies on the road ahead of him; the order, the times and the falls are the model's.
   WHAT A MAN DOES who comes to a fall: he shuts the gas, sits up, looks and brakes (the speed table: from the fall back along the road, at brakes a rider really has), rolls over every jump that he could not land from in time or behind which somebody lies
   (nobody flies over a yellow flag). From 28 m before the first body he rides A PLAN (r3d-pileplan.js: everybody's way past in place and time, made together: who goes first, who waits with a foot down, never over a body, never through anybody). This file says who lies where and for
   how long, what the road round them is like, who gets a plan, how fast a man without one comes and goes, and hands the plan to the race's speed plan (speed), its steering (line, hold) and the rider's body (state).
   WHY IT IS A THING OF ITS OWN: the race's plan (race3d.js) keeps a rider within 6 m of his place on the clock. To brake from 12 to 4 m/s, creep past and get going again costs 1 to 3 s = 15 to 35 m, the last ones of a first turn up to 8 s: a rider in here (r.pm) has his own speed plan.
   createPile(V) -> P: step(dt) once a frame before the speed plan, speed(...) his speed (-1: not a matter of this file), rolls(r) which jump he rolls over, line(...) where across the road (null: not here), hold(...) the last word on it, land(...) where a flight comes down,
   state(...) the pose, where(r, T, o) where his plan has him at the time T. ES module. */
import {clamp,sstep,clear} from "./r3d-util.js";
import {joinOn} from "./r3d-startroad.js";
import {BIKE} from "./r3d-bike.js";
import {steer} from "./r3d-solid.js";
import {createPlans,past} from "./r3d-pileplan.js";
const GL=typeof window!=="undefined"?window:globalThis, G=9.81, Co=()=>GL.MXWar.Course;
const X0=-80, NX=150;          /* the road round a fall: 1 m a step, from 80 m before the place where the first man went down to 70 m after it */
const NY=97, MAXC=5, MAXB=120;
const FB=28;                   /* the way round begins this far before the first body */
const HALF=1.06, AXLE=0.66;    /* half a bike's length, half of it between the axles */
const A1=6.5, A2=7;            /* the brakes the speed table is made for, the gas after it (m/s2) */
const ROLL=1.7, GO=0.78;       /* how hard he rolls over a crest: this many g x its radius (his legs and the springs take half a metre out of it); a jump needs this share of its own speed */
const TU={ sn:1,                 /* 1: who goes down in a moment is counted with those who lie there: how far ahead they look and how many they make room for goes by all of them */
  bh:10,                          /* who is less than so many metres before the beginning of all this rides on as he does, and the others know it: nobody turns across him */
  zn:2.2, ga:10.2,    /* so far (m) before and behind a body it counts as "beside it"; the gas he opens after it (m/s2, less the faster he is) */
  wb:1.6, we:0.6, w1:1,          /* so long (s) before a man on foot sets off the dirt to his bike is his; whoever rides across it before him is over it so much earlier; (tests: 0) the man who walks leaves the place where he lay */
  eo:0.3, er:12, bw:4.4,         /* a man who comes to life beside a fall: what a place beside the road costs, one that leads into a body, one between a man and his bike when they lie nearer than so many metres */
  lag:1.5, l0:12, l9:34,         /* who is drawn 12 to 34 m behind his place rides past up to 1.5 x as quick as the first ones */
  sd:0.95, hb:0.38,              /* side by side at a fall: so far apart, middle to middle (m); half a man's shoulders and his bars: nobody's middle line is nearer to a body's edge than this */
  sh:0.55, ws:1.8, tv:1.1,       /* he stands before a body: so fast (m/s) he pushes his bike to the side; how fast at most he steers round one right before his wheels */
  fr:-0.5, wd:2.6,               /* a bike that slides level with him or behind him (m) is not before him; how far beside the road (m) at the most, where there is no other way */
  af:40, am:0.05,                /* back to his own line: over this many metres, so much of his speed to the side at most */
  a0:7, a1:3, aa:26 };         /* past them before the race's own clock has him past: nobody stops there, in the way of the ones who come after him: he rolls on at a0 m/s, slower the further ahead of his place he gets, down to a1 m/s when he is aa metres ahead */
/* a metre of the road's middle line is less than a metre of dirt on the inside of a bend, more on the outside (the first turn: 0.4 and 1.6): speeds, bikes' lengths and gaps are metres of dirt, places are the middle line's */
const mt=(k,y)=>{ const m=1-k*y; return m<0.4?0.4:m>1.8?1.8:m; };
const half=(d,L)=>{ d%=L; return d>L/2?d-L:d<-L/2?d+L:d; };
export function createPile(V){
  const F=n=>new Float32Array(n);
  const mk=()=>({on:false,C:null,O:0,sO:0,st0:false,lo:0,hi:0,men:0,hw:F(NX),k:F(NX),sch:F(NX),rl:F(NX),eL:F(NX),eR:F(NX),fL:F(NX),fR:F(NX),fr:F(NX),cap:F(NX),vT:F(NX),vA:F(NX),ro:new Uint8Array(NX),ra:[],nr:0,W:6,dy:0.25,ny:49,jA:0,jB:0,c0:F(NX*NY),bl:new Uint8Array(NX*NY),b:new Int16Array(MAXB),nb:0,sig:0,tF:-9,ok:false,tk:false});
  const cl=[]; for(let q=0;q<MAXC;q++) cl.push(mk());
  let nC=0, on=false, runs=0, tabs=0, mvA=0;
  /* the bodies: a lying bike, a lying or walking man, and where each of them will come to rest while he still slides: D along, L across, half their size A along and W across, H = nobody's middle line is ever nearer than this, S = nor than this where there
     is room, v how fast it moves along the road, whose, k: 0 the thing itself, 1 where it will lie, 2 a marshal, 3 where he is about to walk; bE where a thing that slides will stop, bT in how many seconds the walking man is there; bP, bQ from when to when (seconds from now) it lies there, bU while it slides: how long still (0: it lies), bG where across the road it will stop */
  const bD=new Float64Array(MAXB), bL=new Float64Array(MAXB), bX=new Float64Array(MAXB), bA=F(MAXB), bW=F(MAXB), bH=F(MAXB), bS=F(MAXB), bV=F(MAXB), bT=F(MAXB), bE=new Float64Array(MAXB), bF=new Float64Array(MAXB), bR=new Int16Array(MAXB), bK=new Uint8Array(MAXB), bP=F(MAXB), bQ=F(MAXB), bU=F(MAXB), bG=F(MAXB), bO=F(MAXB), bN=F(MAXB), bM=F(MAXB), ix=new Int16Array(MAXB); let nB=0;
  const o1={}, o2={}, o3={}, OUT={t:0,a:0,b:0,m:0}, near2=d=>half(d,V.C().L), rmC=new WeakMap();
  function put(D,L,A,W,S,v,i,k){ if(nB<MAXB){ bD[nB]=D; bL[nB]=L; bA[nB]=A; bW[nB]=W; bH[nB]=W+TU.hb; bS[nB]=Math.max(S,bH[nB]+0.15); bV[nB]=v; bR[nB]=i; bK[nB]=k; bE[nB]=D; bF[nB]=D; bT[nB]=99; bP[nB]=0; bQ[nB]=99; bU[nB]=0; bG[nB]=L; bO[nB]=0; bN[nB]=0; bM[nB]=k===3?0.3:k===2?0.35:A>0.65?0.75:0.5; nB++; } }
  const gone=n=>bU[n]>0.15&&bE[n]-bD[n]>0.8;   /* (it still slides: a thing that moves, like a rider: slides; the place where it will stop is a body of its own) */
  function frameAt(D,o){ const C=V.C(), l=Co().atD(C,Math.max(0,D),o3); return l.onStart?Co().startFrame(C,Math.max(0,D),o):Co().frame(C,l.s,o); }
  /* he will walk to his bike (or off the road): the dirt he crosses is his at the moment he crosses it, and that is known as soon as he lies */
  function way2(i,c,P,t,still,b0,l0,m0,n0,lb,lm){ const L=P&&P.ready?P._l:null; if(!L||!(L.w0<1e8)||t>=L.w1) return; const off=L.end>1e8, xa=still?m0:c.D+P.rdd, ya=still?n0:lm, xe=(off?c.D+P.ex:still?b0:c.D+P.slideEnd)-xa, ye=(off?c.lat+P.ez:lb)-ya, ds=Math.hypot(xe,ye), go=Math.max(t,L.w0), wk=Math.max(0.3,Math.min(L.w1,go+30)-go);
    if(!(ds<40)) return; for(let e=1.3;e<ds-0.5&&e<10;e+=1.3){ put(xa+xe*e/ds,ya+ye*e/ds,0.5,0.5,1.2,0,i,3); bT[nB-1]=go-t+wk*e/ds; bP[nB-1]=Math.max(0,bT[nB-1]-TU.we); bQ[nB-1]=bT[nB-1]+0.7; } }
  function add(i,r,dt){ const c=r.crash, P=c.P, t=V.T()-c.T, bO0=c.bD!=null?c.bD:c.D, lO0=c.bL!=null?c.bL:c.lat, m0=c.rD!=null?c.rD:bO0, n0=c.rL!=null?c.rL:lO0, fr=frameAt(bO0,o2), hw=fr.hw, st=V.st(i), k=st&&st.crash;
    let ux=0, uy=0; if(k&&k.ux!=null){ const ct=Math.cos(fr.th), sn=Math.sin(fr.th); ux=0.5*(k.ux*ct+k.uz*sn)/mt(fr.k||0,lO0); uy=0.5*(k.uz*ct-k.ux*sn); } const b0=bO0+ux, l0=lO0+uy;   /* (his bike lies on its side: its middle is half a metre beside the line its wheels stood on, on the side its top points to) */
    if(dt>0){ if(c.pbD!=null){ const vb=clamp((b0-c.pbD)/dt,-3,20), vm=clamp((m0-c.pmD)/dt,-3,20), e=Math.min(1,dt*12); c.pbV+=(vb-c.pbV)*e; c.pmV+=(vm-c.pmV)*e; c.pmW=(c.pmW||0)+(clamp((n0-c.pmL)/dt,-6,6)-(c.pmW||0))*e; mvA=Math.max(mvA,Math.abs(b0-c.pbD)/dt,Math.abs(m0-c.pmD)/dt,Math.abs(l0-c.pbL)/dt,Math.abs(n0-c.pmL)/dt); } else c.pbV=c.pmV=0; c.pbD=b0; c.pbL=l0; c.pmD=m0; c.pmL=n0; }
    /* where the bike will stop is in the plan of the fall from its first moment; where the man will, only a second or two later: until then he is expected where the pile-up is laid out (c.to: r3d-pilelay.js), or three metres to the other side of the bike */
    const rd=!!P&&!!P.ready, still=!P||(rd?t>P.rest:P.slideEnd==null), ul=Math.hypot(ux,uy), uw=c.la&&c.la.tx!=null?0:ul>0.12?0.46/ul:0, ex=c.la&&c.la.tx!=null?0.5*c.la.tx:ux*uw, ey=c.la&&c.la.tx!=null?0.5*c.la.ty:uy*uw, lb=still?l0:c.lat+P.latEnd+ey+(c.oL||0), lm=still?n0:rd?c.lat+P.rll:c.to?c.lat+c.to.mz:lb-(P.latEnd<0?-3.1:3.1); if(Math.min(Math.abs(l0),Math.abs(n0),Math.abs(lb),Math.abs(lm))>hw+1.2) return;   /* (off the road, all of it) */
    let A=0.95, W=0.75, S=1.85, ho=null; if(k&&k.fx!=null){ ho=Math.atan2(k.fz,k.fx)-fr.th; const ct=Math.cos(fr.th), sn=Math.sin(fr.th), fa=Math.abs(k.fx*ct+k.fz*sn), fc=Math.abs(k.fz*ct-k.fx*sn); A=HALF*fa+0.45*fc; W=HALF*fc+0.45*fa; S=AXLE*fc+1.45; }   /* (how the bike lies: along the road or across it) */
    const go=c.down<1e8?Math.max(0.3,c.down-t+0.9):99; if(Math.abs(l0)<hw+1.6){ put(b0,l0,A,W,S,c.pbV||0,i,0); bQ[nB-1]=go; if(ho!=null){ bO[nB-1]=ho; bN[nB-1]=0.66; bM[nB-1]=0.2+0.48*Math.min(0.46,ul); } } if(Math.abs(n0)<hw+1.6&&(Math.abs(m0-b0)>0.3||Math.abs(n0-l0)>0.3)){ put(m0,n0,0.6,0.5,1.42,c.pmV||0,i,0); { const w=still&&P?P._l:null; bQ[nB-1]=w&&w.w0<1e8&&(!TU.w1||t<w.w1)?Math.max(0.5,w.w0-t+0.7):go; if(w&&w.w0<1e8&&t>w.w0-0.2&&t<w.w1+0.2) bT[nB-1]=-1; }
      }
    way2(i,c,P,t,still,b0,l0,m0,n0,lb,lm);
    if(!still){ const e=c.D+P.slideEnd+ex+(c.oD||0), x=c.D+(rd?P.rdd:c.to?c.to.mx:0.75*P.slideEnd), u=Math.max(0.05,(rd?P.rest:Math.max(t+0.5,2.4))-t); for(let n=nB-1;n>=0&&bR[n]===i;n--) if(!bK[n]){ const m=bD[n]!==b0||bL[n]!==l0; bE[n]=m?x:e; bG[n]=m?lm:lb; bU[n]=u; }
      if(Math.abs(lb)<hw+1.6){ put(e,lb,1,0.8,1.85,0,i,1); bF[nB-1]=b0; bP[nB-1]=Math.max(0,u-0.4); }
      if(rd){ if(Math.abs(lm)<hw+1.6){ put(x,lm,0.7,0.6,1.5,0,i,1); bF[nB-1]=m0; bP[nB-1]=Math.max(0,u-0.4); } } else if(Math.abs(lm)<hw+0.6&&x>m0){ put(x,lm,0.5,0.4,1.4,0,i,1); bF[nB-1]=m0; bP[nB-1]=Math.max(0,u-0.4); } } }

  /* ---------------- the road round a group: once for each group ---------------- */
  let gid=0; function road(q,O){ const C=V.C(), K=Co(), rt=C.rate||1; q.id0=++gid; q.O=O; q.C=C; q.tF=-9; q.sig=0; q.ok=q.tk=false; q.nr=0; { const l=K.atD(C,Math.max(0,O),o3); q.st0=!!l.onStart; q.sO=l.onStart?C.join-(C.Ls-O):l.s; }
    for(let j=0;j<NX;j++){ const D=Math.max(0,O+X0+j), f=frameAt(D,o1); q.hw[j]=f.hw; q.k[j]=f.k; q.sch[j]=K.vOfD(C,D)*rt; q.eL[j]=q.eR[j]=q.rl[j]=-1; q.fL[j]=q.fR[j]=0; q.cap[j]=99; } }
  /* how fast a racer rolls over the road at s with both wheels on the dirt: the crest under his wheels, a steep face, a hollow */
  function rollV(C,s){ const K=Co(), h=BIKE.WB/2, y=x=>0.5*(K.ground(C,s+x-h,0)+K.ground(C,s+x+h,0)); let v=60;
    for(let e=-0.5;e<0.6;e+=0.5){ const a=y(e-1), m=y(e), b=y(e+1), d2=a+b-2*m, d1=(b-a)/2, c=Math.sqrt(1+d1*d1), kp=-d2/(c*c*c); if(kp>0.01) v=Math.min(v,Math.sqrt(ROLL*G/c/kp)); else if(kp<-0.01) v=Math.min(v,Math.sqrt(4*G/-kp)); if(d1>0.3) v=Math.min(v,9.5-7*(d1-0.3)); else if(d1<-0.3) v=Math.min(v,12-6*(-d1-0.3)); }
    return Math.max(v,4); }
  function rollAt(q,j){ if(q.rl[j]>=0) return q.rl[j]; const l=Co().atD(V.C(),Math.max(0,q.O+X0+j),o3); return q.rl[j]=l.onStart?60:rollV(V.C(),l.s); }
  function rollMin(A){ let v=rmC.get(A); if(v==null){ v=60; for(let x=A.a-1;x<A.b+1;x+=1) v=Math.min(v,rollV(V.C(),x)); rmC.set(A,v); } return v; }   /* (the slowest place of a jump that is rolled) */
  /* how far beside the road a wheel may go here (m): not on another lane, not down a wall ... */
  function edge(q,j,sd){ const E=sd<0?q.eL:q.eR; if(E[j]>=0) return E[j]; const C=V.C(), D=Math.max(0,q.O+X0+j), l=Co().atD(C,D,o3), st=l.onStart, s=l.s, f=frameAt(D,o1), hw=f.hw; let e=0;
    for(let n=TU.wd>1.75?0:1;n<3;n++){ const g=n>1?0.9:n?1.75:TU.wd, lat=sd*(hw+g), x=f.x-Math.sin(f.th)*lat, z=f.z+Math.cos(f.th)*lat; let ok=clear(C,x,z,n>1?-0.2:0.7);
      if(ok&&!st){ const a=Co().ground(C,s,sd*(hw-0.3)), b=V.dirt(D,sd*(hw+g*0.6)), c=V.dirt(D,lat); if(Math.abs(b-a)>0.45||Math.abs(c-b)>0.45) ok=false; }
      if(ok){ e=g; break; } }
    return E[j]=e; }
  /* ... and nobody of the track crew stands there now */
  function edgeNow(q,j,sd){ const e=edge(q,j,sd); if(e<=0) return 0; const f=frameAt(Math.max(0,q.O+X0+j),o1), l=sd*(f.hw+0.6*e); return V.folk(f.x-Math.sin(f.th)*l,f.z+Math.cos(f.th)*l,1.5)?0:e; }

  /* ---------------- how fast past them: 3 men and more at a place 4 m/s, two 5, one 6 to 9 (the more air there is, the quicker); true: something has changed ---------------- */
  function caps(q){ let ch=!q.tk; const a=q.lo-4, b=q.hi+4, zn=TU.zn; for(let j=0;j<NX;j++){ const x=X0+j; let v=99, m=0; if(x>a&&x<b){ const s=q.sch[j], fr=q.fr[j];
        for(let i=0;i<q.nb;i++){ const n=q.b[i]; const mk=mt(q.k[j],bL[n]); if(bK[n]>1||gone(n)||Math.abs(near2(bD[n]-q.O)-x)*mk>bA[n]+zn) continue; let first=true; for(let e=0;e<i;e++){ const n2=q.b[e]; if(bR[n2]===bR[n]&&bK[n2]<2&&Math.abs(near2(bD[n2]-q.O)-x)*mt(q.k[j],bL[n2])<=bA[n2]+zn){ first=false; break; } } if(first) m++; }
        if(m) v=past(m,0.08+0.5*fr,s); }   /* (fr: the room his own middle line has there, at the widest gap) */
      if(Math.abs(v-q.cap[j])>0.15) ch=true; q.cap[j]=v; } return ch; }
  /* ---------------- the speed table: how fast anybody may be at every metre before, beside and (rolling again) after the fall ---------------- */
  function rolled(q,A){ for(let i=0;i<q.nr;i++) if(q.ra[i]===A) return true; return false; }
  function table(q){ const C=V.C(), rt=C.rate||1, L=C.L, vT=q.vT, vA=q.vA; q.nr=0; q.ro.fill(0); q.tk=true; tabs++;
    for(let pass=0;pass<12;pass++){
      for(let j=NX-1;j>=0;j--){ let v=q.cap[j]; if(q.ro[j]) v=Math.min(v,rollAt(q,j)); if(j<NX-1&&vT[j+1]<98) v=Math.min(v,Math.sqrt(vT[j+1]*vT[j+1]+2*A1)); vT[j]=v; }
      for(let j=0;j<NX;j++){ const v=Math.min(vT[j],q.sch[j]*1.05); vA[j]=j?Math.min(v,Math.sqrt(vA[j-1]*vA[j-1]+2*A2)):v; }   /* (how fast one can be again who crept past it) */
      let more=false; for(let n=0;n<C.arcs.length;n++){ const A=C.arcs[n], xa=half(A.a-q.sO,L), xb=xa+(A.b-A.a); if(xb<X0+2||xa>X0+NX-6||rolled(q,A)) continue; const ja=clamp(Math.floor(xa-X0),0,NX-1), jb=clamp(Math.round(xb-X0),0,NX-1), v=A.vx*rt;
        let ro=v>vT[jb]+0.7||vA[ja]<GO*v; for(let i=0;i<q.nb&&!ro;i++){ const b=q.b[i]; if(bK[b]===2) continue; const x=near2(bD[b]-q.O); if(x+bA[b]>xa-1&&x-bA[b]<xb+6.5) ro=true; }   /* (he could not slow down after that landing, he is too slow for it, or somebody lies under the flight or where it comes down: he rolls over it) */
        if(ro){ q.ra[q.nr++]=A; more=true; for(let j=Math.max(0,Math.floor(xa-1.6-X0));j<=Math.min(NX-1,Math.ceil(xb+2-X0));j++) q.ro[j]=1; } }
      if(!more) break; } q.vm=99; for(let j=0;j<NX;j++) if(vT[j]<q.vm) q.vm=vT[j]; }

  /* ---------------- the dirt round them, a metre by a quarter of a metre: what it costs to ride there, from when to when somebody lies there, how fast one may be there ---------------- */
  function field(q){ let hm=0; const jA=q.jA=clamp(Math.floor(q.lo-FB-X0),0,NX-2), jB=q.jB=clamp(Math.ceil(q.hi+7-X0),jA+1,NX-1), bl=q.bl, c0=q.c0; for(let j=jA;j<=jB;j++) if(q.hw[j]>hm) hm=q.hw[j]; runs++; q.fr.fill(99);
    const W=q.W=hm+Math.max(1.75,TU.wd), dy=q.dy=Math.max(0.25,2*W/(NY-1)), ny=q.ny=Math.min(NY,Math.ceil(2*W/dy)+1);
    for(let j=jB;j>=jA;j--){ const x=X0+j, hw=q.hw[j], k=q.k[j], lim=hw-0.55, R=Math.abs(k)>0.02?1/Math.abs(k):99, by=x>q.lo-13&&x<q.hi+6, eL=by?edgeNow(q,j,-1):0, eR=by?edgeNow(q,j,1):0, o=j*NY; q.fL[j]=eL; q.fR[j]=eR;
      for(let i=0;i<ny;i++){ const y=-W+i*dy, e=Math.abs(y)-lim, g=o+i; let c=0, m=0; if(e>0){ if(e>0.56+(y<0?eL:eR)) m=2; else c=(0.45+1.1*e)*TU.eo+(e>2.31?3+5*(e-2.31):0); } if(k*y>0&&R-Math.abs(y)<4){ const u=R-Math.abs(y); if(u<2.3) m=2; else c+=(4-u)*0.8; } c0[g]=c; bl[g]=m; }
      for(let n=0;n<q.nb;n++){ const b=q.b[n]; if(gone(b)) continue; const dx=near2(bD[b]-q.O)-x, ax=dx<0?-dx:dx, r0=bA[b]+HALF+0.15, H=bH[b], S=bS[b], z1=bA[b]+HALF+TU.zn-0.6, L0=bL[b], wk=bK[b]===3; if(ax*0.4>(wk?z1:z1+17)) continue;
        for(let i=0;i<ny;i++){ const y=-W+i*dy, gx=ax*mt(k,y); if(gx>=z1){ if(!wk&&dx>0&&gx<z1+15&&y-L0<S&&L0-y<S) c0[o+i]+=TU.er*(1-(gx-z1)/15); continue; }   /* (over to the free side early, not at the last moment) */
          const u=y-L0, g=u<0?-u:u, c=o+i; if(gx>=r0) continue;
          if(g<H){ if(!bl[c]) bl[c]=1; } else if(g<S+0.6){ const w=(S+0.6-g)/(S+0.6-H); c0[c]+=4.6*w*w; } }
        /* never between a man and his own bike (unless they lie so far apart that he keeps well clear of both: 3.7 m) */
        for(let n2=n+1;n2<q.nb;n2++){ const b2=q.b[n2]; if(bR[b2]!==bR[b]||bK[b]!==bK[b2]||bK[b]===3||Math.abs(bD[b2]-bD[b])>7||Math.abs(bL[b2]-bL[b])>6) continue; const x2=near2(bD[b2]-q.O)-x; if(Math.min(dx,x2)>1||Math.max(dx,x2)<-1) continue; const y0=Math.min(bL[b],bL[b2]), y1=Math.max(bL[b],bL[b2]), gm=mt(k,(y0+y1)/2)*(bD[b2]-bD[b]), w=9*(TU.bw>0?clamp((TU.bw-Math.sqrt(gm*gm+(y1-y0)*(y1-y0)))/0.7,0,1):clamp((3.7-y1+y0)/0.7,0,1)); if(w>0) for(let i=0;i<ny;i++){ const y=-W+i*dy; if(y>y0&&y<y1) c0[o+i]+=w; } } }
      if(x>q.lo-1.2&&x<q.hi+1.2){ let run=0, best=0; for(let i=0;i<ny;i++){ if(!bl[o+i]&&Math.abs(-W+i*dy)<hw-0.3+(-W+i*dy<0?eL:eR)*0.6){ run+=dy; if(run>best) best=run; } else run=0; } q.fr[j]=best; } }
    q.ok=true; }
  /* where he goes who wants to go to y: not into a man who rides level with him */
  function beside(r,lat,y){ const rs=V.rs(); let a=-99, b=99; for(let n=0;n<rs.length;n++){ const o=rs[n]; if(o===r||o.crash||o.gone||o.ex||!o.fr) continue; const ol=o.lat||0, e=ol-lat, dd=near2(o.D-r.D)*mt((r.fr&&r.fr.k)||0,ol); if(dd>2.35||dd<-2.35) continue; if(e>0.3) b=Math.min(b,ol-TU.sd); else if(e<-0.3) a=Math.max(a,ol+TU.sd); }
    return a<=b?clamp(y,a,b):lat; }
  /* is this group on his road (a fall on the start path is nobody's any more who has begun the lap) */
  const his=(q,r)=>q.on&&q.ok&&!(q.st0&&!r.onStart&&r.lapN>1);
  /* a bike that slides behind him stops where he has long gone: only the ones that lie before his wheels, or slide before them, are his matter (the first turn: the men ahead of the one who goes down ride on) */
  const front=(q,r)=>{ for(let i=0;i<q.nb;i++){ const b=q.b[i]; if(bK[b]===2||near2(bD[b]-r.D)<-(bA[b]+HALF+2.4)) continue; if(bK[b]!==1||near2(bF[b]-r.D)>TU.fr) return true; } return false; };

  /* ---------------- the plans: r3d-pileplan.js ---------------- */
  const AT={a:0,y:0,h:0,v:0,g:9}; let DT0=0, mQ=null;
  const capOf=(r,t)=>V.place?half(r.D-mQ.O,V.C().L)+V.place(r,t-DT0)-r.D+PL.K.ah:1e9;   /* (so far may he be by the race's clock, t seconds after the last picture) */
  const PL=createPlans({fate:(r,dt,o)=>V.fate(r,dt,o,V.T()-DT0),lap:()=>V.C().L,now:()=>V.T(),rider:seat=>{ const rs=V.rs(); for(let i=0;i<rs.length;i++) if(rs[i].seat===seat) return rs[i]; return null; },
    frame:(D,o)=>{ const C=V.C(), l=Co().atD(C,Math.max(0,D),o3); if(l.onStart) return Co().startFrame(C,Math.max(0,D),o); Co().frame(C,l.s,o); return D<C.jEnd?joinOn(C,D,o):o; },
    edges:(q,a,o)=>{ const j=clamp(Math.round(a-X0),0,NX-1); o.L=q.fL[j]; o.R=q.fR[j]; o.v=q.ro[j]?Math.min(q.sch[j],rollAt(q,j)):q.sch[j]; },
    bodies:(q,f)=>{ for(let i=0;i<q.nb;i++){ const b=q.b[i]; if(gone(b)) continue; const a=near2(bD[b]-q.O); f(a,bL[b],bO[b],bN[b],bM[b],bK[b]===3?bT[b]-0.7:bP[b],bK[b]===3?bT[b]+0.4:bQ[b],!bK[b]&&bT[b]<0?5:bK[b]); if(bK[b]>1) continue; for(let e=i+1;e<q.nb;e++){ const n=q.b[e]; if(bR[n]!==bR[b]||bK[n]!==bK[b]||gone(n)) continue; const a2=near2(bD[n]-q.O), m=mt(q.k[clamp(Math.round(a-X0),0,NX-1)],(bL[b]+bL[n])/2), dx=(a2-a)*m, dy=bL[n]-bL[b], d=Math.hypot(dx,dy); if(d>1.2&&d<4.4) f((a+a2)/2,(bL[b]+bL[n])/2,Math.atan2(dy,dx),Math.max(0,d/2-0.3),0.05,Math.max(bP[b],bP[n]),Math.min(bQ[b],bQ[n]),4); } } },
    /* who lies there, or is about to: where his bike and he himself are from now on, second by second (V.fate) */
    fates:(q,put)=>{ if(!V.fate) return; const rs=V.rs(), L=V.C().L; for(let i=0;i<rs.length;i++){ const r=rs[i], c=r.crash; if(r.gone&&!c||r.ex||r.fx) continue; if(!c&&!(V.falls&&V.falls(r)>0)) continue; const x=half((c&&c.bD!=null?c.bD:r.D)-q.O,L); if(x<q.lo-40||x>q.hi+20) continue; put(r,c); } },
    /* who is there: 0 gets a plan, 1 rides on as he does (in the air, about to go down himself, just back on his bike: for so many seconds), 2 is past them and rides the rest of his plan; who is still far off is nobody's matter: he comes later */
    men:(q,put)=>{ mQ=q; const rs=V.rs(), L=V.C().L; for(let i=0;i<rs.length;i++){ const r=rs[i]; if(r.crash||r.gone||r.ex||!r.fr||!r.init||V.falls&&V.falls(r)>0) continue; const x=half(r.D-q.O,L), ok=able(q,r,x); if(!ok&&(x<q.lo-FB-TU.bh&&!r.air||x>q.hi+PL.K.ex+6||!his(q,r))) continue; const lat=r.lat||0, m=mt((r.fr&&r.fr.k)||0,lat);
      if(ok&&!r.pm){ r.pm=1; r.pa3=0; r.psr=null; } put(r,x,lat,r.phd!=null?r.phd:clamp(r.psi||0,-1.2,1.2),r.phd!=null?Math.max(0,r.pV):Math.max(0,r.v||0)*m,r.phd!=null?0:clamp(r.pa3||0,-9,3)*m,ok?0:planned(r)?2:1,r.air?0.8:r.rem||r.fix?2:1.2,capOf); } }});
  const planned=PL.planned;
  function able(q,r,x){ return !(r.zp&&V.keeps&&V.keeps(r.k)||r.air||r.rem||r.fix||x<q.lo-FB||x>q.hi+2.2||!his(q,r)||!front(q,r)||r.crashPlan&&r.crashPlan.D!=null&&r.crashPlan.D-r.D<46&&r.crashPlan.D-r.D>-8||r.mst==="fin"); }
  const P={ PL:PL, no:false, K:TU,   /* (tests: true = everybody rides as before) */
    get on(){ return on; }, get n(){ return nC; }, cl:cl,
    warm(){ PL.warm(); }, free(){ PL.free(); },   /* (the planner's own thread: made at the gate, ready when the first man goes down; it stays until the view is given back) */
    reset(){ PL.stop(); nC=0; on=false; nB=0; for(const q of cl){ q.on=false; q.C=null; } },
    clean(r){ P.off(r); r.prl=r.pfl=null; r.pg=null; r.pfo=0; },
    /* once a frame, before the speed plan: who lies where */
    step(dt){ const C=V.C(), rs=V.rs(), T=V.T(); nB=0; mvA=0; if(C&&rs&&!P.no) for(let i=0;i<rs.length;i++){ const r=rs[i]; if(r.crash&&!r.fx) add(i,r,dt); }
      if(!nB){ if(nC) for(let n=0;n<MAXC;n++) cl[n].on=false; nC=0; on=false; return; }
      /* the groups, along the road: whoever lies within 12 m of the next one belongs to the same fall, and the place where a bike will stop to the bike that still slides (a group keeps its road as long as the man is down who went down first) */
      const L=C.L; for(let b=0;b<nB;b++){ bX[b]=half(bD[b]-bD[0],L); let j=b-1; while(j>=0&&bX[ix[j]]>bX[b]){ ix[j+1]=ix[j]; j--; } ix[j+1]=b; }
      nC=0; for(let s=0;s<nB;){ let f=ix[s], e=s+1, h=Math.max(bX[f]+bA[f],half(bE[f]-bD[0],L)-11.5); while(e<nB&&bX[ix[e]]-bA[ix[e]]<h+12){ const b=ix[e]; h=Math.max(h,bX[b]+bA[b],half(bE[b]-bD[0],L)-11.5); if(rs[bR[b]].crash.T<rs[bR[f]].crash.T) f=b; e++; }
        if(nC<MAXC){ const O=rs[bR[f]].crash.D; let g=-1; for(let n=nC;n<MAXC&&g<0;n++) if(cl[n].C===C&&Math.abs(cl[n].O-O)<1e-6) g=n; for(let n=nC;n<MAXC&&g<0;n++) if(!cl[n].on) g=n; if(g<0) g=nC; if(g!==nC){ const t=cl[g]; cl[g]=cl[nC]; cl[nC]=t; }
          const q=cl[nC++]; if(q.C!==C||Math.abs(q.O-O)>1e-6) road(q,O); q.on=true; q.nb=0; q.sn=0; q.lo=1e9; q.hi=-1e9; for(let z=s;z<e;z++){ const b=ix[z], x=half(bD[b]-O,L); const w=bA[b]/mt(q.k[clamp(Math.round(x-X0),0,NX-1)],bL[b]); q.lo=Math.min(q.lo,x-w); q.hi=Math.max(q.hi,x+w); q.b[q.nb++]=b; } }
        s=e; }
      /* who goes down in a moment, and where he and his bike will lie, is known when the pile-up of a start is laid out (r3d-pilelay.js): they belong to it before they are there: nobody's way ends just before them */
      if(V.soon) for(let i=0;i<rs.length;i++){ const r=rs[i], p=r.crash?null:V.soon(r); if(p) for(let n=0;n<nC;n++){ const q=cl[n], x=half(p.bD-q.O,L), y=half(p.mD-q.O,L), a=Math.min(x-1.6,y-0.6), b=Math.max(x+1.6,y+0.6); if(a>q.hi+12||b<q.lo-12) continue; q.lo=Math.min(q.lo,a); q.hi=Math.max(q.hi,b); q.sn++; break; } }
      { const m=V.marshal(); if(m) for(let n=0;n<nC;n++){ const x=half(m.s-cl[n].sO,L); if(x>cl[n].lo-14&&x<cl[n].hi+10&&nB<MAXB){ put(cl[n].O+x,m.lat,0.35,0.35,1.1,0,-1,2); cl[n].b[cl[n].nb++]=nB-1; } } }
      for(let n=nC;n<MAXC;n++) cl[n].on=false;
      for(let n=0;n<nC;n++){ const q=cl[n]; let m=0, sig=q.nb; for(let i=0;i<q.nb;i++){ const b=q.b[i]; sig=(sig*31+bR[b]*7+bK[b]+8)%1000003; if(bK[b]===2) continue; let first=true; for(let e=0;e<i;e++) if(bR[q.b[e]]===bR[b]&&bK[q.b[e]]!==2) first=false; if(first) m++; }
        const age=T-q.tF; if(!q.ok||age<0||age>(mvA>0.5?0.1:0.33)||sig!==q.sig&&age>0.05){ q.tF=T; q.sig=sig; q.men=Math.max(1,m+(TU.sn?q.sn:0)); field(q); if(caps(q)) table(q); } }
      if(dt>0) for(let i=0;i<rs.length;i++){ const r=rs[i]; if(r.pln&&(r.crash||r.gone||r.ex||r.air||r.fix)) PL.drop(r); r.pwt=planned(r)&&(r.v||0)<0.4&&Math.abs(r.pV||0)<0.4?(r.pwt||0)+dt:Math.max(0,(r.pwt||0)-0.5*dt); }
      if(dt>0){ DT0=dt; for(let n=0;n<nC;n++) PL.tick(cl[n],rs,T-dt,dt); }
      on=true; },
    /* the lowest speed (metres of dirt a second) his plan, or the table, allows him where he is now; r.pq the nearest group ahead of (or beside) him, r.px where he is in it, r.pq0 the last one he crept past */
    ahead(r){ let v=99, bx=1e9; r.pq=null; const L=V.C().L, m=mt((r.fr&&r.fr.k)||0,r.lat||0); for(let n=0;n<nC;n++){ const q=cl[n]; if(!his(q,r)||!front(q,r)) continue; const x=half(r.D-q.O,L), past=x>q.hi+2.4/m; if(x<X0+1||x>X0+NX-3||past&&r.pq0!==q) continue; const u=x-X0, j=Math.floor(u), a=q.vT[j], b=q.vT[j+1], w=a>98||b>98?Math.min(a,b):a+(b-a)*(u-j); if(w<v){ v=w; r.pvm=q.vm; } if(!past&&q.lo-x<bx){ bx=q.lo-x; r.pq=q; r.px=x; } } if(r.pq&&r.pm) r.pq0=r.pq; else if(r.pq0&&!r.pq0.on) r.pq0=null; return v; },
    /* the road he has before the first body that he is not clear of, as he rides now (m; 99: clear), what he needs to steer round it at a walk taken off; r.pwn: the bare distance, r.pwv: how fast that body moves */
    wall(r){ const q=r.pq, lat=r.lat||0, k=(r.fr&&r.fr.k)||0; r.pwv=0; r.pwn=9; r.plv=-1; r.pth=false; if(!q) return 99; let d=99, dw=99, nw=0, nb=99; for(let i=0;i<q.nb;i++){ const b=q.b[i]; if(bK[b]===2) continue; const m=mt(k,(lat+bL[b])/2), dx=near2(bD[b]-r.D)*m, n=dx-bA[b]-HALF; if(dx<-(bA[b]+HALF)||n>24) continue; const miss=bH[b]-0.06-Math.abs(lat-bL[b]);
        if(miss<=0) continue; if(n<=0&&bK[b]!==1){ if(!bK[b]) r.plv=Math.max(r.plv,bV[b]); continue; } const e=n-0.3-0.8*miss, tp=(dx+bA[b]+HALF+0.3)/Math.max((r.v||0)*m,2.5);
        if(bK[b]===1&&tp<bP[b]) continue;   /* (he is through before it comes to rest there) */
        if(bK[b]!==3) nb=Math.min(nb,n); else if(bT[b]>TU.wb) continue; else if(dx<9&&tp<bT[b]-0.2){ dw=Math.min(dw,e); nw=Math.max(nw,n); continue; }
        if(e<d){ d=e; r.pwv=bV[b]; r.pwn=n; r.pwm=miss; } }
      if(dw<99){ if(nb>nw+7) r.pth=true; else if(dw<d){ d=dw; r.pwv=0; r.pwn=dw+0.3; } }   /* (he is through before the walking man gets there, and nothing lies behind: straight on) */
      return d; },
    /* his speed this frame, or -1: he is not one of mine. vl his schedule's speed, vr his own, sb0 how far he is drawn behind his place, vS what the men ahead of him allow, vB the speed of the one he follows, inside: how deep in his bike, lip the speed for the jump
       ahead (0: none), left: seconds to his flag or to his own fall */
    speed(r,vl,vr,sb0,vS,vB,inside,dt,lip,left){
      if(r.pln&&r.pln.ok&&r.pm&&dt>0){ if(on&&!r.air&&PL.at(r,V.T(),AT)){ r.phd=AT.h; r.pV=AT.v; r.plY=AT.y; r.plD=r.pln.base+AT.a; r.pq=null; P.ahead(r); return Math.max(0,(r.plD-r.D)/dt); } PL.drop(r); r.phd=null; r.pa3=0; }
      if(!on&&!r.pm) return -1; const cp=r.crashPlan, own=!!cp&&cp.D!=null&&cp.D-r.D<46&&cp.D-r.D>-8, skip=own||r.mst==="fin";   /* (a man who is about to go down himself rides into it) */
      if(r.ex||r.rem||!(dt>0)||skip&&(sb0<6.4||!r.pm)){ if(r.pm) P.off(r); return -1; }
      const m=mt((r.fr&&r.fr.k)||0,r.lat||0); let vT=on&&!skip?P.ahead(r):99; const q=on&&!skip?r.pq:null; if(!on||skip) r.pq=r.pq0=null; if(r.prl) vT=Math.min(vT,rollMin(r.prl)+1.5); const free=vT>98;
      if(!free){ r.pvl=(r.pvl||0)+(Math.abs(r.vl||0)-(r.pvl||0))*Math.min(1,dt*6); vT=Math.max(0.5*vT,Math.sqrt(Math.max(0,vT*vT-r.pvl*r.pvl)))/m; } else r.pvl=0;   /* (metres of dirt, and he moves across the road too: his speed along its middle line) */
      if(!r.pm){ if(!q||!(vT<Math.max(vr,vl)+1.2||r.px>q.lo-FB-4||vB<0.55*vl&&vS<vl)) return -1; r.pm=1; r.pa3=0; r.psr=null; }
      else if(!q&&free&&sb0<2.4&&(sb0>-0.8||vl<0.5&&sb0<-TU.aa)&&!r.prl&&!(on&&r.pq0&&Math.abs(half(r.D-r.pq0.O,V.C().L)-r.pq0.hi)<TU.af&&(Math.abs(r.lat||0)>((r.fr&&r.fr.hw)||4)-0.6||Math.abs((r.ptg!=null?r.ptg:r.lat||0)-(r.lat||0))>0.5))){ P.off(r); return -1; }   /* (not before he is back on his line) */
      const C=V.C(), K=Co();
      { const w=clamp(vl/Math.max(3,K.vOfD(C,Math.max(0,r.Dl))),0.8,1.25); r.psr=r.psr==null?(C.rate||1):r.psr+(w-r.psr)*Math.min(1,dt); }
      const ah=0, sc=K.vOfD(C,Math.max(0,r.D))*r.psr, tight=sstep(1/45,1/16,Math.abs((r.fr&&r.fr.k)||0)), w=ah>0?sstep(-ah,4-ah,sb0):sstep(2,6,sb0), up=1+Math.min(0.24,0.04+0.02*sb0)*(1-0.6*tight);
      let goal=(vl+(sb0>0.25?Math.min(1.8,0.2+sb0*1.2):sb0<0?-Math.min(1.5,0.15-2*sb0):0))*(1-w)+sc*up*w; if(sb0<-0.8&&!(q&&r.px<q.lo)){ const a=-sb0; goal=Math.max(vl-Math.min(3,0.15+0.35*a),Math.min(vl+3,a<TU.aa?TU.a0-(TU.a0-TU.a1)*a/TU.aa:0)); if(vl>TU.a0+1) goal=Math.min(goal,vl-0.6); goal=Math.min(goal,sc); } if(q&&r.px>q.lo-FB) goal=Math.min(goal,sc*(1-0.12*sstep(q.lo-FB,q.lo-FB+10,r.px))); if(lip>0) goal=Math.min(goal,lip);   /* (28 m before it he shuts the gas, before he brakes) */
      if(r.air&&!r.prl){ const J=r.jF||r.jR, va=J&&J.v>0?J.v:vr; if(r.vAir==null) r.vAir=va; if(inside>0.05) r.vAir=Math.max(Math.min(r.vAir,0.85*va),r.vAir-6*dt); r.pa3=0; return r.vAir; }
      r.vAir=null;
      const d=P.wall(r), vw=d>90?99:d>0?Math.max(0.8/m,r.pwv+Math.sqrt(10*d)/m):r.pwn>0?Math.max((r.pbl?0:r.pwm>0.7*r.pwn+0.05?clamp((TU.sh*0.8)*(r.pwn-0.1)/(r.pwm-0.7*r.pwn+0.07),r.pwn<0.5?0:0.35,TU.ws):TU.ws)/m,r.pwv):Math.max(1.8/m,r.pwv), vl2=r.plv<0?99:Math.max(1.8/m,r.plv);   /* (he can stop before the body he is not clear of, and steer round it at a walk; one that has slid under his wheels: out of there) */
      const kl=r.pvm>0?1+(TU.lag-1)*sstep(TU.l0,TU.l9,sb0)*(r.prl?0.3:1):1, vc=Math.min(vT,(r.pvm||0)/m), vT2=free?99:Math.sqrt(vT*vT+(kl*kl-1)*vc*vc);   /* (who is far behind his place comes when the flags are out and the way round is known: he rides it quicker; his plan reckons with it already) */
      const mi=1/Math.min(1,m); const t=Math.max(0,Math.min(goal,vT2,vw,vl2,vS)), bk=clamp(A1+3.0*(vr-t),A1,Math.min(vw,vS)<vT2?11.5:9.6)*mi;
      let v=t<vr?Math.max(t,vr-bk*dt):Math.min(t,vr+clamp(TU.ga-0.25*vr*m,TU.ga-4,TU.ga-1.2)*mi*dt);
      { const a=(v-vr)/dt, p=r.pa3||0, a1=a>p?Math.min(a,p+60*mi*dt):Math.max(a,p-110*mi*dt); r.pa3=a1; v=Math.max(0,vr+a1*dt); }   /* (the gas comes in a tenth of a second, the brakes bite at once) */
      if(left<40){ const room=5+2.4*Math.max(0,left-1.3)-sb0; if(room<9) v=Math.max(v,Math.min(vr+8*dt,vS<vl?Math.max(vS,2):99,vl-Math.max(0,room)*1.3)); }   /* (his flag, or his own fall, is near: only as far behind his place as he can still make up) */
      r.phd=null; return v; },
    off(r){ PL.drop(r); r.phd=null; r.pm=0; r.pq=r.pq0=null; },
    /* which of the jumps ahead he rolls over: asked before the wheels are put on the dirt. A man who comes too fast to brake for it any more flies it (and comes down beside the bodies: land) */
    rolls(r){ if(r.ex) return; const C=V.C(), L=C.L, s=r.s||0;
      if(r.prl){ const B=r.prl, d=half(B.a-s,L)-BIKE.WB/2; if(!r.crash&&!r.onStart&&d<9.5&&d>-(B.b-B.a)-1.6){ r.roll=true; return; } r.prl=null; r.roll=false; }
      if(r.pfl&&!(Math.abs(half(r.pfl.a-s,L))<r.pfl.b-r.pfl.a+4)) r.pfl=null;
      if(!r.pm||r.crash||r.onStart||r.air) return; let A=null; const v=Math.max(0,r.v||0);
      if(on) for(let n=0;n<nC&&!A;n++){ const q=cl[n]; if(!his(q,r)) continue; const x=half(r.D-q.O,L); if(x<X0||x>X0+NX-3||x>q.hi+3&&r.pq0!==q) continue; for(let i=0;i<q.nr;i++){ const B=q.ra[i], d=half(B.a-s,L)-BIKE.WB/2; if(d>9||d<-0.2||r.pfl===B) continue;
          const vl=rollAt(q,clamp(Math.round(half(B.a-q.sO,L)-X0),0,NX-1)); if((v*v-vl*vl*1.3)/(2*Math.max(0.4,d))>9.5){ if(d<1.2) r.pfl=B; continue; } A=B; break; } }
      if(!A) for(let i=0;i<C.arcs.length;i++){ const B=C.arcs[i], d=half(B.a-s,L)-BIKE.WB/2; if(d<1.4&&d>-0.2&&r.pfl!==B&&v<0.74*B.vx*(C.rate||1)){ A=B; break; } }   /* (held up by the others: too slow for this one) */
      if(A){ r.prl=A; r.roll=true; } },
    /* HE RUNS INTO ONE WHO LIES THERE (the model's: pileup.js; r.crashPlan.hit = whose bike). late: how fast he may still be, so that he gets to it slower than he would like but not stopped; into: may he go down now (go: his own spot is reached; tight: there is no more time): when his front wheel is at that bike; never reached: he grabs
       the brake too hard and loses the front */
    late(r){ const d=r.crashPlan.Dc-(r.D||0); return d>40?99:Math.sqrt(56+13*Math.max(0,d-5)); },
    into(r,P0,go,tight){ const c=V.rs()[P0.hit].crash, dD=near2(r.D-(c.bD!=null?c.bD:c.D)), dL=Math.abs((r.lat||0)-(c.bL!=null?c.bL:c.lat)); if(!go&&dD>-2.5&&dD<1.5&&dL<1.4) go=true; else if(go&&!tight&&dD<-6) go=false; if(!go) return false; if(dD>-14&&dD<3&&dL<2.4){ P0.cz={k:"contact",o:P0.hit}; P0.tD=dD; P0.tL=dL; } else P0.cz={k:"hot",o:-1,late:1,lost:1}; return true; },
    /* where across the road: {t the place he steers for, a, b how far he may go to the left and the right}, or null */
    line(r,hw,target,ia,ib){ const cp=r.crashPlan; if(cp&&cp.hit>=0&&cp.Dc-r.D<30&&!r.crash){ const o=V.rs()[cp.hit], c=o&&o.crash; if(c&&c.bL!=null){ OUT.t=clamp(c.bL+(c.rL!=null&&c.rL>c.bL?-0.4:0.4),ia,ib); OUT.a=ia; OUT.b=ib; OUT.m=Math.min(4.5,0.25+0.7*Math.max(0,r.v||0)); return OUT; } }   /* (he does not get it stopped: into the bike that lies there, not into the man) */
      r.ptg=target; if(r.phd!=null&&planned(r)){ OUT.t=r.plY; OUT.a=Math.min(ia,r.plY,r.lat||0); OUT.b=Math.max(ib,r.plY,r.lat||0); OUT.m=6; r.l0=OUT.a; r.l1=OUT.b; r.lf=-1; return OUT; } const q=on&&r.pm?r.pq:null, lat=r.lat||0; OUT.t=target; OUT.a=ia; OUT.b=ib; const v0=Math.max(0,r.v||0); OUT.m=Math.min(4.5,0.25+0.7*v0); if(r.l0==null){ r.l0=ia; r.l1=ib; } r.pbl=false;
      { const m=Math.max(OUT.m,Math.min(TU.tv,Math.abs((r.latT||0)-lat)*2)); if(r.vl>m) r.vl=m; else if(r.vl<-m) r.vl=-m; }   /* (wheels that stand do not go sideways, unless he turns away) */
      if(!q){ const p=on&&r.pm?r.pq0:null, x=p&&p.on?near2(r.D-p.O)-p.hi:99;   /* past them: back to his line in one long curve, beside whoever rides there, not across him */
        if(x<TU.af){ const m=TU.am*Math.max(2,r.v||0)*(1+Math.max(0,x)/10), y=beside(r,lat,lat+clamp(target-lat,-m,m)); if(Math.abs(y-target)>0.02){ OUT.t=y; OUT.a=Math.min(ia,lat); OUT.b=Math.max(ib,lat); return OUT; } } }
      if(!q||r.px<q.lo-FB+0.5){ if(r.pm&&Math.abs(lat)>hw-0.56){ OUT.a=Math.min(ia,lat-0.05); OUT.b=Math.max(ib,lat+0.05); return OUT; } return null; }
      const u=r.px-X0, W=q.W, dy=q.dy, ny=q.ny, mk=mt((r.fr&&r.fr.k)||0,lat);
      if(!r.init&&!r.rem){ const j=clamp(Math.round(u),q.jA,q.jB); let b=clamp(Math.round((target+W)/dy),0,ny-1), bc=1e9; for(let n=0;n<ny;n++){ const g=j*NY+n, c=(q.bl[g]?50:0)+q.c0[g]+0.4*Math.abs(-W+n*dy-target); if(c<bc){ bc=c; b=n; } } OUT.t=-W+b*dy; }
      else OUT.t=lat;
      { const w=OUT.t; OUT.t=beside(r,lat,w); r.pbl=Math.abs(w-OUT.t)>0.25; }
      const j=clamp(Math.round(u),0,NX-1); OUT.a=Math.min(-hw-0.01-q.fL[j],lat<-hw?lat:0); OUT.b=Math.max(hw+0.01+q.fR[j],lat>hw?lat:0);
      /* for the others (r3d-lanes.js: he is steered from here, not by his lane; r3d-solid.js: two bikes that touch push each other sideways, but never one of them onto a man or a bike on the ground: r.l0, r.l1 = the free dirt left and right of him) */
      { let a=OUT.a, b=OUT.b; for(let i=0;i<q.nb;i++){ const n=q.b[i]; if(Math.abs(near2(bD[n]-r.D))*mk>bA[n]+HALF+0.35||bK[n]===1&&bP[n]>0.5||bK[n]===3&&bT[n]>TU.wb) continue; const c=bS[n]-0.15; if(bL[n]<lat) a=Math.max(a,Math.min(lat,bL[n]+c)); else b=Math.min(b,Math.max(lat,bL[n]-c)); } r.l0=a; r.l1=b; r.lf=-1; }
      return OUT; },
    /* the last word: he is where his plan has him; a man without one who is level with a body steers clear of it, no harder than a bike at his speed can be steered, and not into the one who stands beside him */
    hold(r,dt,a,b){ if(r.crashPlan&&r.crashPlan.hit>=0&&r.crashPlan.Dc-r.D<30) return; if(r.phd!=null&&planned(r)&&dt>0){ const l=r.latP!=null?r.latP:r.lat; r.lat=r.plY; r.vl=clamp((r.plY-l)/dt,-6,6); const g=r.D-r.plD; if(g>1e-6){ r.D-=g; r.sb=(r.sb||0)+g; if(r.P!=null) r.P-=g; } return; } const q=r.pq; if(!q||!(dt>0)) return; const v=Math.max(0,r.v||0), am=Math.min(6,steer(v))*dt, w=Math.min(3.5,0.5+0.5*v); for(let i=0;i<q.nb;i++){ const n=q.b[i]; if(bK[n]) continue; const dx=near2(bD[n]-r.D)*mt((r.fr&&r.fr.k)||0,bL[n]); if(Math.abs(dx)>bA[n]+HALF+0.1) continue; const c=bH[n]-0.05, e=(r.lat||0)-bL[n]; if(Math.abs(e)>=c) continue; const sd=e>0?1:e<0?-1:bL[n]>0?-1:1, lat=r.lat||0, g=beside(r,lat,clamp(bL[n]+sd*c,a,b)), vg=clamp((g-lat)/dt,-w,w), v0=r.vl||0, v1=sd>0?Math.max(v0,Math.min(vg,v0+am)):Math.min(v0,Math.max(vg,v0-am)); r.lat=lat+(v1-v0)*dt; r.vl=v1; return; } },
    /* a flight that comes down among them: where it lands across the road (y: where he would) */
    land(s,y,hw){ if(!on) return y; let best=y, bc=1e9, hit=false; for(let e=-hw;e<=hw;e+=0.25){ let c=Math.abs(e-y)*0.6; for(let n=0;n<nC;n++){ const q=cl[n]; for(let i=0;i<q.nb;i++){ const b=q.b[i], dx=near2(near2(bD[b]-q.O)+q.sO-s); if(dx<-3.2||dx>7) continue; hit=true; const g=Math.abs(e-bL[b])-bS[b]; if(g<0) c+=20-6*g; } } if(c<bc){ bc=c; best=e; } } return !hit||Math.abs(best-y)<0.3?y:best; },
    /* the pose: the gas shut, he sits up and looks at them; a foot out where he is slow, the other one when he paddles on */
    state(r,st,dt){ const q=on&&r.pm?r.pq:null, want=q&&!r.air&&r.px>q.lo-24&&r.px<q.hi+1.5&&!r.crash?1:0; let g=r.pg; if(!want&&!(g&&(g.e>0.01||g.rx>0.01||Math.abs(r.pfo||0)>0.02))) return;
      if(!g) g=r.pg={k:8,e:0,t:0,s:1,a:0,rx:0,hon:0}; const v=r.phd!=null?Math.abs(r.pV||0):(r.v||0)*mt((r.fr&&r.fr.k)||0,r.lat||0); if(dt>0){ g.t+=dt; g.e+=clamp(want-g.e,-1.6*dt,2.2*dt); g.rx+=clamp((want?0.8:0)-g.rx,-1.8*dt,2.0*dt); }
      if(q&&dt>0){ let bd=1e9, bl=0; for(let i=0;i<q.nb;i++){ const b=q.b[i]; if(bK[b]) continue; const dx=near2(bD[b]-r.D); if(dx>-1.5&&dx<bd){ bd=dx; bl=bL[b]-(r.lat||0); } } const a=bd<1e8?clamp(Math.atan2(bl,Math.max(1.5,bd)),-1.1,1.1):0; g.a+=(a-g.a)*Math.min(1,dt*5); }
      if(!st.ges&&!st.trk&&!st.home&&(g.e>0.002||g.rx>0.01)){ st.ges=g; st.toOK=false; }
      const slow=want?1-sstep(3.6,5.8,v):0; let f=0; if(slow>0){ if(v<2.6){ r.pft=(r.pft||0)+dt*(0.9+0.35*v); f=Math.sin(r.pft*Math.PI*1.1)>0?1:-1; } else f=r.pfs||(r.pfs=(r.lat||0)>0?-1:1); } else r.pfs=0;
      r.pfo=(r.pfo||0)+clamp(f*0.92*slow-(r.pfo||0),-3.4*dt,3.4*dt); if(Math.abs(r.pfo)>Math.abs(st.dab||0)){ st.dab=r.pfo; st.dabH=Math.max(st.dabH||0,0.9*Math.abs(r.pfo)); } },
    /* where he will be at the time T by his plan (false: he has none, or it is over by then) */
    where(r,T,o){ return PL.where(r,T,o); },
    /* where he will be dt seconds from now, as he rides now (false: he has no plan) */
    will(r,dt,o){ return PL.will(r,V.T(),dt,o); },
    info(){ return {on:on,nC:nC,runs:runs,tabs:tabs,g:cl.slice(0,nC).map(q=>({O:+q.O.toFixed(1),lo:+q.lo.toFixed(1),hi:+q.hi.toFixed(1),men:q.men,nb:q.nb,roll:q.ra.slice(0,q.nr).map(A=>Math.round(A.a)),ny:q.ny,cap:Array.from(q.cap).filter(v=>v<98).map(v=>+v.toFixed(1))}))}; },
    bodies(){ const o=[]; for(let b=0;b<nB;b++) o.push([+bD[b].toFixed(1),+bL[b].toFixed(2),+bA[b].toFixed(2),+bW[b].toFixed(2),bR[b],bK[b],+bP[b].toFixed(1),+bQ[b].toFixed(1)]); return o; }
  };
  return P; }
