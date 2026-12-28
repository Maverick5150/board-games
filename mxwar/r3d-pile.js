/* MOTOCROSS WAR 3D - PAST A FALL, ON THE GROUND (2026-12-27; the CEO: "when there's a big pile up, the riders, they can't keep going fast and hopping over the bikes like bunny rabbits ... they need to slow down, maneuver their way around on the
   ground and not running people over ... It's gonna slow them down."). VIEW ONLY: where and how fast a rider is DRAWN while somebody lies on the road ahead of him; the order, the times and the falls are the model's.
   WHAT A MAN DOES who comes to a fall: he shuts the gas, sits up, looks and brakes (the speed table: from the fall back along the road, at brakes a rider really has), rolls over every jump that he could not land from in time or behind which somebody lies
   (nobody flies over a yellow flag), steers round the men and the bikes on the dirt (the way round: worked out from the far end back, a metre by a quarter of a metre: the side with room, over the edge of the road where there is none,
   never between a man and his bike), a foot out where he is slow, one behind the other through the gap; he stops in front of a body he is not clear of yet. Past it he opens the gas and rides a little quicker than his schedule until he has the metres back.
   WHY IT IS A THING OF ITS OWN: the race's plan (race3d.js) keeps a rider within 6 m of his place on the clock. To brake from 12 to 4 m/s, creep past and get going again costs 1 to 3 s = 15 to 35 m: a rider in here (r.pm) has his own speed plan.
   createPile(V) -> P: step(dt) once a frame before the speed plan, speed(...) his speed (-1: not a matter of this file), rolls(r) which jump he rolls over, line(...) where across the road (null: not here), hold(...) never inside a body, land(...) where a
   flight comes down, state(...) the pose. Nothing is allocated per frame. ES module. */
import {clamp,sstep,clear} from "./r3d-util.js";
import {BIKE} from "./r3d-bike.js";
const GL=typeof window!=="undefined"?window:globalThis, G=9.81, Co=()=>GL.MXWar.Course;
const X0=-80, NX=150;          /* the road round a fall: 1 m a step, from 80 m before the place where the first man went down to 70 m after it */
const NY=97, MAXC=5, MAXB=120, NS=4;
const FB=28;                   /* the way round begins this far before the first body */
const HALF=1.06, AXLE=0.66, BAR=0.42;   /* half a bike's length, half of it between the axles, half the width of its bars */
const A1=6.5, A2=7;            /* the brakes the speed table is made for, the gas after it (m/s2) */
const ROLL=1.7, GO=0.78;       /* how hard he rolls over a crest: this many g x its radius (his legs and the springs take half a metre out of it); a jump needs this share of its own speed */
const TU={ cw:0.7,             /* what the dirt behind a slow man costs in the way round (whoever comes next takes the room beside him) */
  zn:2.2, ga:10.2,             /* so far (m) before and behind a body it counts as "beside it"; the gas he opens after it (m/s2, less the faster he is) */
  wb:1.6,                      /* so long (s) before a man on foot sets off the dirt to his bike is his */
  lag:1.5, l0:12, l1:34,       /* who is drawn 12 to 34 m behind his place rides past up to 1.5 x as quick as the first ones */
  yv:1.5, ym:1.8,              /* who tucks in behind another one: so much slower than he, never slower than this (m/s) */
  pr:0.3,                      /* who goes first: a metre that a man has lost more than the other one counts as so many metres ahead */
  zf:2.6,                      /* a way narrower than this (m) is ridden one behind the other: they line up for it before they get there */
  sd:0.95,                     /* side by side at a fall: so far apart, middle to middle (m) */
  af:40, am:0.05 };            /* back to his own line: over this many metres, so much of his speed to the side at most */
const half=(d,L)=>{ d%=L; return d>L/2?d-L:d<-L/2?d+L:d; };
export function createPile(V){
  const F=n=>new Float32Array(n);
  const mk=()=>({on:false,C:null,O:0,sO:0,st0:false,lo:0,hi:0,men:0,hw:F(NX),k:F(NX),sch:F(NX),rl:F(NX),eL:F(NX),eR:F(NX),fL:F(NX),fR:F(NX),fr:F(NX),cap:F(NX),cm:new Uint8Array(NX),vT:F(NX),vA:F(NX),ro:new Uint8Array(NX),ra:[],nr:0,W:6,dy:0.25,ny:49,jA:0,jB:0,J:F(NX*NY),st:new Int8Array(NX*NY),bl:new Uint8Array(NX*NY),b:new Int16Array(MAXB),nb:0,sig:0,tF:-9,ok:false,tk:false});
  const cl=[]; for(let q=0;q<MAXC;q++) cl.push(mk());
  let nC=0, on=false, runs=0, tabs=0, mvA=0;
  /* the bodies: a lying bike, a lying or walking man, and where each of them will come to rest while he still slides: D along, L across, half their size A along and W across, H = nobody's middle line is ever nearer than this, S = nor than this where there
     is room, v how fast it moves along the road, whose, k: 0 the thing itself, 1 where it will lie, 2 a marshal, 3 where he is about to walk; bE where a thing that slides will stop, bT in how many seconds the walking man is there */
  const bD=new Float64Array(MAXB), bL=new Float64Array(MAXB), bX=new Float64Array(MAXB), bA=F(MAXB), bW=F(MAXB), bH=F(MAXB), bS=F(MAXB), bV=F(MAXB), bT=F(MAXB), bE=new Float64Array(MAXB), bR=new Int16Array(MAXB), bK=new Uint8Array(MAXB), ix=new Int16Array(MAXB); let nB=0;
  const o1={}, o2={}, o3={}, OUT={t:0,a:0,b:0}, near2=d=>half(d,V.C().L), rmC=new WeakMap();
  function put(D,L,A,W,S,v,i,k){ if(nB<MAXB){ bD[nB]=D; bL[nB]=L; bA[nB]=A; bW[nB]=W; bH[nB]=W+BAR+0.08; bS[nB]=Math.max(S,bH[nB]+0.15); bV[nB]=v; bR[nB]=i; bK[nB]=k; bE[nB]=D; bT[nB]=99; nB++; } }
  const gone=n=>bV[n]>4&&bE[n]-bD[n]>2.5;   /* (it still slides away from there: nobody rides round the place where it is now, but round the one where it will stop) */
  function frameAt(D,o){ const C=V.C(), l=Co().atD(C,Math.max(0,D),o3); return l.onStart?Co().startFrame(C,Math.max(0,D),o):Co().frame(C,l.s,o); }
  function add(i,r,dt){ const c=r.crash, P=c.P, t=V.T()-c.T, b0=c.bD!=null?c.bD:c.D, l0=c.bL!=null?c.bL:c.lat, m0=c.rD!=null?c.rD:b0, n0=c.rL!=null?c.rL:l0, fr=frameAt(b0,o2), hw=fr.hw;
    if(dt>0){ if(c.pbD!=null){ const vb=clamp((b0-c.pbD)/dt,-3,20), vm=clamp((m0-c.pmD)/dt,-3,20), e=Math.min(1,dt*12); c.pbV+=(vb-c.pbV)*e; c.pmV+=(vm-c.pmV)*e; mvA=Math.max(mvA,Math.abs(b0-c.pbD)/dt,Math.abs(m0-c.pmD)/dt,Math.abs(l0-c.pbL)/dt,Math.abs(n0-c.pmL)/dt); } else c.pbV=c.pmV=0; c.pbD=b0; c.pbL=l0; c.pmD=m0; c.pmL=n0; }
    /* where the bike will stop is in the plan of the fall from its first moment; where the man will, only a second or two later: until then he is expected three metres to the other side of the bike */
    const rd=!!P&&!!P.ready, still=!P||(rd?t>P.rest:P.slideEnd==null), lb=still?l0:c.lat+P.latEnd, lm=still?n0:rd?c.lat+P.rll:lb-(P.latEnd<0?-3.1:3.1); if(Math.min(Math.abs(l0),Math.abs(n0),Math.abs(lb),Math.abs(lm))>hw+1.2) return;   /* (off the road, all of it) */
    let A=0.95, W=0.75, S=1.85; const st=V.st(i), k=st&&st.crash; if(k&&k.fx!=null){ const ct=Math.cos(fr.th), sn=Math.sin(fr.th), fa=Math.abs(k.fx*ct+k.fz*sn), fc=Math.abs(k.fz*ct-k.fx*sn); A=HALF*fa+0.35*fc; W=HALF*fc+0.35*fa; S=AXLE*fc+1.38; }   /* (how the bike lies: along the road or across it) */
    if(Math.abs(l0)<hw+1.6) put(b0,l0,A,W,S,c.pbV||0,i,0); if(Math.abs(n0)<hw+1.6&&(Math.abs(m0-b0)>0.3||Math.abs(n0-l0)>0.3)){ put(m0,n0,0.6,0.5,1.42,c.pmV||0,i,0);
      /* he will walk to his bike (or off the road): the dirt he crosses in the next second and a half is his, also before he sets off: nobody rides across in front of him */
      const L=still&&P?P._l:null; if(L&&t>L.w0-TU.wb&&t<L.w1){ const off=L.end>1e8, xe=(off?c.D+P.ex:b0)-m0, ye=(off?c.lat+P.ez:l0)-n0, ds=Math.hypot(xe,ye), go=Math.max(t,L.w0), wk=Math.max(0.3,Math.min(L.w1,go+30)-go), to=Math.min(1,(TU.wb-go+t)/wk)*ds+0.6;
        for(let e=1.3;e<to&&e<ds-0.5&&e<7;e+=1.3){ put(m0+xe*e/ds,n0+ye*e/ds,0.5,0.5,1.2,0,i,3); bT[nB-1]=go-t+wk*e/ds; } } }
    if(!still){ const e=c.D+P.slideEnd, x=c.D+(rd?P.rdd:0.75*P.slideEnd); for(let n=nB-1;n>=0&&bR[n]===i;n--) if(!bK[n]) bE[n]=e; if(Math.abs(lb)<hw+1.6) put(e,lb,1,0.8,1.85,0,i,1);
      if(rd){ if(Math.abs(lm)<hw+1.6) put(x,lm,0.7,0.6,1.5,0,i,1); } else if(Math.abs(lm)<hw+0.6&&x>m0) put(x,lm,0.5,0.4,1.4,0,i,1); } }

  /* ---------------- the road round a group: once for each group ---------------- */
  function road(q,O){ const C=V.C(), K=Co(), rt=C.rate||1; q.O=O; q.C=C; q.tF=-9; q.sig=0; q.ok=q.tk=false; q.nr=0; { const l=K.atD(C,Math.max(0,O),o3); q.st0=!!l.onStart; q.sO=l.onStart?C.join-(C.Ls-O):l.s; }
    for(let j=0;j<NX;j++){ const D=Math.max(0,O+X0+j), f=frameAt(D,o1); q.hw[j]=f.hw; q.k[j]=f.k; q.sch[j]=K.vOfD(C,D)*rt; q.eL[j]=q.eR[j]=q.rl[j]=-1; q.fL[j]=q.fR[j]=0; q.cap[j]=99; } }
  /* how fast a racer rolls over the road at s with both wheels on the dirt: the crest under his wheels, a steep face, a hollow */
  function rollV(C,s){ const K=Co(), h=BIKE.WB/2, y=x=>0.5*(K.ground(C,s+x-h,0)+K.ground(C,s+x+h,0)); let v=60;
    for(let e=-0.5;e<0.6;e+=0.5){ const a=y(e-1), m=y(e), b=y(e+1), d2=a+b-2*m, d1=(b-a)/2, c=Math.sqrt(1+d1*d1), kp=-d2/(c*c*c); if(kp>0.01) v=Math.min(v,Math.sqrt(ROLL*G/c/kp)); else if(kp<-0.01) v=Math.min(v,Math.sqrt(4*G/-kp)); if(d1>0.3) v=Math.min(v,9.5-7*(d1-0.3)); else if(d1<-0.3) v=Math.min(v,12-6*(-d1-0.3)); }
    return Math.max(v,4); }
  function rollAt(q,j){ if(q.rl[j]>=0) return q.rl[j]; const l=Co().atD(V.C(),Math.max(0,q.O+X0+j),o3); return q.rl[j]=l.onStart?60:rollV(V.C(),l.s); }
  function rollMin(A){ let v=rmC.get(A); if(v==null){ v=60; for(let x=A.a-1;x<A.b+1;x+=1) v=Math.min(v,rollV(V.C(),x)); rmC.set(A,v); } return v; }   /* (the slowest place of a jump that is rolled) */
  /* how far beside the road a wheel may go here (m): not on another lane, not down a wall ... */
  function edge(q,j,sd){ const E=sd<0?q.eL:q.eR; if(E[j]>=0) return E[j]; const C=V.C(), D=Math.max(0,q.O+X0+j), l=Co().atD(C,D,o3), st=l.onStart, s=l.s, f=frameAt(D,o1), hw=f.hw; let e=0;
    for(let n=0;n<2;n++){ const g=n?0.9:1.75, lat=sd*(hw+g), x=f.x-Math.sin(f.th)*lat, z=f.z+Math.cos(f.th)*lat; let ok=clear(C,x,z,n?-0.2:0.7);
      if(ok&&!st){ const a=Co().ground(C,s,sd*(hw-0.3)), b=V.dirt(D,sd*(hw+g*0.6)), c=V.dirt(D,lat); if(Math.abs(b-a)>0.45||Math.abs(c-b)>0.45) ok=false; }
      if(ok){ e=g; break; } }
    return E[j]=e; }
  /* ... and nobody of the track crew stands there now */
  function edgeNow(q,j,sd){ const e=edge(q,j,sd); if(e<=0) return 0; const f=frameAt(Math.max(0,q.O+X0+j),o1), l=sd*(f.hw+0.6*e); return V.folk(f.x-Math.sin(f.th)*l,f.z+Math.cos(f.th)*l,1.5)?0:e; }

  /* ---------------- how fast past them: 3 men and more at a place 4 m/s, two 5, one 6 to 9 (the more air there is, the quicker); true: something has changed ---------------- */
  /* m men there, g metres of air between his bars and the nearest of them, s the race's speed there */
  const past=(m,g,s)=>m>=3?Math.min(3.1+2*g,5.9,Math.max(3,0.52*s)):m===2?Math.min(3.7+2.4*g,7.2,Math.max(3.5,0.58*s)):Math.min(4.3+2.9*g,9,Math.max(4.2,0.66*s));
  function caps(q){ let ch=!q.tk; const a=q.lo-4, b=q.hi+4, zn=TU.zn; for(let j=0;j<NX;j++){ const x=X0+j; let v=99, m=0; if(x>a&&x<b){ const s=q.sch[j], fr=q.fr[j];
        for(let i=0;i<q.nb;i++){ const n=q.b[i]; if(bK[n]===2||gone(n)||Math.abs(near2(bD[n]-q.O)-x)>bA[n]+zn) continue; let first=true; for(let e=0;e<i;e++){ const n2=q.b[e]; if(bR[n2]===bR[n]&&bK[n2]!==2&&Math.abs(near2(bD[n2]-q.O)-x)<=bA[n2]+zn){ first=false; break; } } if(first) m++; }
        if(m) v=past(m,0.08+0.5*fr,s); }   /* (fr: the room his own middle line has there, at the widest gap) */
      q.cm[j]=m; if(Math.abs(v-q.cap[j])>0.15) ch=true; q.cap[j]=v; } return ch; }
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

  /* ---------------- the way round: the cheapest way from every place across the road, worked out from the far end back ---------------- */
  const cn=F(NY), mvC=F(NS+1), PY=F(12), cX=F(64), cL=F(64), cW=F(64);
  function field(q){ let hm=0; const jA=q.jA=clamp(Math.floor(q.lo-FB-X0),0,NX-2), jB=q.jB=clamp(Math.ceil(q.hi+7-X0),jA+1,NX-1), J=q.J, st=q.st, bl=q.bl; for(let j=jA;j<=jB;j++) if(q.hw[j]>hm) hm=q.hw[j]; runs++; q.fr.fill(99);
    const W=q.W=hm+1.75, dy=q.dy=Math.max(0.25,2*W/(NY-1)), ny=q.ny=Math.min(NY,Math.ceil(2*W/dy)+1), ns=Math.min(NS,Math.floor(1/dy+0.01)); for(let e=0;e<=NS;e++) mvC[e]=0.35*e*dy+0.9*e*dy*e*dy;
    /* the men who ride there now, slowly: the dirt right behind each of them costs a little, so whoever comes next takes the room beside him, or the other way round (his own does not count: it lies behind him) */
    let nc=0; { const rs=V.rs(), L=V.C().L; for(let i=0;i<rs.length&&nc<64;i++){ const o=rs[i]; if(o.crash||o.gone||o.ex||!o.fr||!o.init) continue; const x=half(o.D-q.O,L); if(x<q.lo-15||x>q.hi+3) continue; const w=TU.cw*clamp((10-(o.v||0))/5,0,1); if(w>0){ cX[nc]=x; cL[nc]=o.lat||0; cW[nc++]=w; } } }
    for(let j=jB;j>=jA;j--){ const x=X0+j, hw=q.hw[j], k=q.k[j], lim=hw-0.55, R=Math.abs(k)>0.02?1/Math.abs(k):99, by=x>q.lo-13&&x<q.hi+6, eL=by?edgeNow(q,j,-1):0, eR=by?edgeNow(q,j,1):0, o=j*NY; q.fL[j]=eL; q.fR[j]=eR;
      for(let i=0;i<ny;i++){ const y=-W+i*dy, e=Math.abs(y)-lim; let c=0, m=0; if(e>0){ if(e>0.56+(y<0?eL:eR)){ c=900; m=2; } else c=0.45+1.1*e; } if(k*y>0&&R-Math.abs(y)<4){ const g=R-Math.abs(y); if(g<2.3){ c+=900; m=2; } else c+=(4-g)*0.8; } cn[i]=c; bl[o+i]=m; }
      for(let n=0;n<q.nb;n++){ const b=q.b[n]; if(gone(b)) continue; const dx=near2(bD[b]-q.O)-x, reach=bA[b]+HALF+0.15, H=bH[b], S=bS[b];
        if(dx>-reach&&dx<reach){ for(let i=0;i<ny;i++){ const g=Math.abs(-W+i*dy-bL[b]); if(g<H){ cn[i]+=900+40*Math.min(3,H-g); if(!bl[o+i]) bl[o+i]=1; } else if(g<S+0.6){ const u=(S+0.6-g)/(S+0.6-H); cn[i]+=4.6*u*u; } } }
        else if(dx>=reach&&dx<reach+17){ const w=0.30*(1-(dx-reach)/17); for(let i=0;i<ny;i++) if(Math.abs(-W+i*dy-bL[b])<S) cn[i]+=w; }   /* (over to the free side early, not at the last moment) */
        /* never between a man and his own bike */
        for(let n2=n+1;n2<q.nb;n2++){ const b2=q.b[n2]; if(bR[b2]!==bR[b]||bK[b]!==bK[b2]||Math.abs(bD[b2]-bD[b])>7||Math.abs(bL[b2]-bL[b])>6) continue; const x2=near2(bD[b2]-q.O)-x; if(Math.min(dx,x2)>1||Math.max(dx,x2)<-1) continue; const y0=Math.min(bL[b],bL[b2]), y1=Math.max(bL[b],bL[b2]), w=9*clamp((3.7-y1+y0)/0.7,0,1); if(w>0) for(let i=0;i<ny;i++){ const y=-W+i*dy; if(y>y0&&y<y1) cn[i]+=w; } } }   /* (unless they lie so far apart that he keeps well clear of both: 3.7 m) */
      for(let n=0;n<nc;n++){ const d=cX[n]-x; if(d<0.8||d>7) continue; const w=cW[n]*(1-(d-0.8)/9), a=Math.max(0,Math.ceil((cL[n]-0.9+W)/dy)), z=Math.min(ny-1,Math.floor((cL[n]+0.9+W)/dy)); for(let i=a;i<=z;i++) cn[i]+=w; }
      if(x>q.lo-1.2&&x<q.hi+1.2){ let run=0, best=0; for(let i=0;i<ny;i++){ if(!bl[o+i]&&Math.abs(-W+i*dy)<hw-0.3+(-W+i*dy<0?eL:eR)*0.6){ run+=dy; if(run>best) best=run; } else run=0; } q.fr[j]=best; }
      for(let i=0;i<ny;i++){ let b=1e9, bs=0; if(j===jB) b=0; else for(let e=0;e<=ns;e++){ const c1=i+e<ny?J[o+NY+i+e]+mvC[e]:1e9, c2=e&&i-e>=0?J[o+NY+i-e]+mvC[e]:1e9; if(c1<b-1e-6){ b=c1; bs=e; } if(c2<b-1e-6){ b=c2; bs=-e; } } J[o+i]=Math.min(1e6,b+cn[i]); st[o+i]=bs; } }
    q.ok=true; }
  /* does the strip of dirt he rides on end within the next second and a half (a body, the edge)? as long as it does not, two ride side by side */
  function ends(q,r){ const j0=clamp(Math.round(r.px-X0),q.jA,q.jB), j1=Math.min(q.jB,j0+Math.round(clamp(1.5*(r.v||0),4,10))), i=clamp(Math.round(((r.lat||0)+q.W)/q.dy),0,q.ny-1); for(let j=j0;j<=j1;j++) if(q.bl[j*NY+i]) return true; return false; }
  /* who goes first, o or r (dd: how far o is ahead): the one ahead, but who has lost more ground than the other one is let in; level (e) the one nearer to the middle of the road */
  const first=(o,r,n,dd,e)=>{ const l=dd+TU.pr*clamp((o.sb||0)-(r.sb||0),-8,8), a=Math.abs(o.lat||0)-Math.abs(r.lat||0); return l>e||l>-e&&(a<-0.05||a<0.05&&n<r.k); };
  /* they line up for a narrow way (r.pgx: where it begins on his way, r.pgy: where across the road) like the teeth of a zip: who comes second eases off on the way there until he fits in behind the first one, instead of both of them stopping in front of it */
  function zip(r,q,lat){ let j=clamp(Math.round(r.px-X0),q.jA,q.jB-1), i=clamp(Math.round((lat+q.W)/q.dy),0,q.ny-1); while(j<q.jB&&!(q.fr[j]>0&&q.fr[j]<TU.zf)){ i=clamp(i+q.st[j*NY+i],0,q.ny-1); j++; } if(j>=q.jB) return;
    r.pgq=q; r.pgx=X0+j; r.pgy=-q.W+i*q.dy; const dr=Math.max(0.6,r.pgx-r.px-0.3), v=Math.max(0,r.v||0), rs=V.rs(); if(dr>22) return;
    for(let n=0;n<rs.length;n++){ const o=rs[n]; if(o===r||o.pgq!==q||!o.pm||o.crash||o.gone||o.ex||!o.fr||Math.abs(o.pgy-r.pgy)>0.9||Math.abs(o.pgx-r.pgx)>3||Math.abs((o.lat||0)-lat)<=0.8) continue; const dd=near2(o.D-r.D); if(dd<-3.5||dd>9||!first(o,r,n,dd,0.15)) continue;
      const need=2.3+0.08*v-dd; if(need>0) r.pyv=Math.min(r.pyv,Math.max(TU.ym,Math.max(3,o.v||0)*dr/(dr+1.5*need))); } }
  /* where he goes who wants to go to y: not into a man who rides level with him, he waits until that one is past (the speed: wall); and where that one rides whom he would cross (q: at a fall), the second one shuts the gas and tucks in behind him, one after
     the other through the gap (r.pyv) */
  function beside(r,q,lat,y){ const rs=V.rs(); let a=-99, b=99; for(let n=0;n<rs.length;n++){ const o=rs[n]; if(o===r||o.crash||o.gone||o.ex||!o.fr) continue; const dd=near2(o.D-r.D); if(dd>2.6||dd<-3.4) continue; const ol=o.lat||0, e=ol-lat;
      const yl=!!q&&(e>0.3&&y>ol-0.62||e<-0.3&&y<ol+0.62)&&first(o,r,n,dd,0.4)&&ends(q,r); if(dd<=2.3&&(dd>=-2.3||yl)){ if(e>0.3) b=Math.min(b,ol-TU.sd); else if(e<-0.3) a=Math.max(a,ol+TU.sd); }
      if(yl) r.pyv=Math.min(r.pyv,Math.max(TU.ym,Math.max(0,o.v||0)-TU.yv+0.8*Math.min(0,dd))); }
    return a<=b?clamp(y,a,b):lat; }
  /* is this group on his road (a fall on the start path is nobody's any more who has begun the lap) */
  const his=(q,r)=>q.on&&q.ok&&!(q.st0&&!r.onStart&&r.lapN>1);

  const P={ no:false, K:TU,   /* (tests: true = everybody rides as before) */
    get on(){ return on; }, get n(){ return nC; }, cl:cl,
    reset(){ nC=0; on=false; nB=0; for(const q of cl){ q.on=false; q.C=null; } },
    clean(r){ r.pm=0; r.pq=r.pq0=r.pgq=null; r.prl=r.pfl=null; r.pg=null; r.pfo=0; },
    /* once a frame, before the speed plan: who lies where */
    step(dt){ const C=V.C(), rs=V.rs(), T=V.T(); nB=0; mvA=0; if(C&&rs&&!P.no) for(let i=0;i<rs.length;i++){ const r=rs[i]; if(r.crash&&!r.fx) add(i,r,dt); }
      if(!nB){ if(nC) for(let n=0;n<MAXC;n++) cl[n].on=false; nC=0; on=false; return; }
      /* the groups, along the road: whoever lies within 12 m of the next one belongs to the same fall, and the place where a bike will stop to the bike that still slides (a group keeps its road as long as the man is down who went down first) */
      const L=C.L; for(let b=0;b<nB;b++){ bX[b]=half(bD[b]-bD[0],L); let j=b-1; while(j>=0&&bX[ix[j]]>bX[b]){ ix[j+1]=ix[j]; j--; } ix[j+1]=b; }
      nC=0; for(let s=0;s<nB;){ let f=ix[s], e=s+1, h=Math.max(bX[f]+bA[f],half(bE[f]-bD[0],L)-11.5); while(e<nB&&bX[ix[e]]-bA[ix[e]]<h+12){ const b=ix[e]; h=Math.max(h,bX[b]+bA[b],half(bE[b]-bD[0],L)-11.5); if(rs[bR[b]].crash.T<rs[bR[f]].crash.T) f=b; e++; }
        if(nC<MAXC){ const O=rs[bR[f]].crash.D; let g=-1; for(let n=nC;n<MAXC&&g<0;n++) if(cl[n].C===C&&Math.abs(cl[n].O-O)<1e-6) g=n; for(let n=nC;n<MAXC&&g<0;n++) if(!cl[n].on) g=n; if(g<0) g=nC; if(g!==nC){ const t=cl[g]; cl[g]=cl[nC]; cl[nC]=t; }
          const q=cl[nC++]; if(q.C!==C||Math.abs(q.O-O)>1e-6) road(q,O); q.on=true; q.nb=0; q.lo=1e9; q.hi=-1e9; for(let z=s;z<e;z++){ const b=ix[z], x=half(bD[b]-O,L); q.lo=Math.min(q.lo,x-bA[b]); q.hi=Math.max(q.hi,x+bA[b]); q.b[q.nb++]=b; } }
        s=e; }
      { const m=V.marshal(); if(m) for(let n=0;n<nC;n++){ const x=half(m.s-cl[n].sO,L); if(x>cl[n].lo-14&&x<cl[n].hi+10&&nB<MAXB){ put(cl[n].O+x,m.lat,0.35,0.35,1.1,0,-1,2); cl[n].b[cl[n].nb++]=nB-1; } } }
      for(let n=nC;n<MAXC;n++) cl[n].on=false;
      for(let n=0;n<nC;n++){ const q=cl[n]; let m=0, sig=q.nb; for(let i=0;i<q.nb;i++){ const b=q.b[i]; sig=(sig*31+bR[b]*7+bK[b]+8)%1000003; if(bK[b]===2) continue; let first=true; for(let e=0;e<i;e++) if(bR[q.b[e]]===bR[b]&&bK[q.b[e]]!==2) first=false; if(first) m++; }
        const age=T-q.tF; if(!q.ok||age<0||age>(mvA>0.5?0.1:0.33)||sig!==q.sig&&age>0.05){ q.tF=T; q.sig=sig; q.men=m; field(q); if(caps(q)) table(q); } }
      on=true; },
    /* the lowest speed the tables allow him where he is now; r.pq the nearest group ahead of (or beside) him, r.px where he is in it, r.pq0 the last one he crept past */
    ahead(r){ let v=99, bx=1e9; r.pq=null; const L=V.C().L; for(let n=0;n<nC;n++){ const q=cl[n]; if(!his(q,r)) continue; const x=half(r.D-q.O,L), past=x>q.hi+2.4; if(x<X0+1||x>X0+NX-3||past&&r.pq0!==q) continue; const u=x-X0, j=Math.floor(u), a=q.vT[j], b=q.vT[j+1], w=a>98||b>98?Math.min(a,b):a+(b-a)*(u-j); if(w<v){ v=w; r.pvm=q.vm; } if(!past&&q.lo-x<bx){ bx=q.lo-x; r.pq=q; r.px=x; } } if(r.pq&&r.pm) r.pq0=r.pq; else if(r.pq0&&!r.pq0.on) r.pq0=null; return v; },
    /* the road he has before the first body that he is not clear of, as he rides now (m; 99: clear), what he needs to steer round it at a walk taken off; r.pwn: the bare distance, r.pwv: how fast that body moves */
    wall(r){ const q=r.pq, lat=r.lat||0; r.pwv=0; r.pwn=9; r.pth=false; if(!q) return 99; let d=99, dw=99, nw=0, nb=99; for(let i=0;i<q.nb;i++){ const b=q.b[i]; if(bK[b]===2) continue; const dx=near2(bD[b]-r.D), n=dx-bA[b]-HALF; if(dx<-(bA[b]+HALF)||n>24) continue; const miss=bH[b]-0.06-Math.abs(lat-bL[b]); if(miss<=0) continue; const e=n-0.3-0.8*miss;
        if(bK[b]!==3) nb=Math.min(nb,n); else if(dx<9&&(dx+bA[b]+HALF+0.3)/Math.max(r.v||0,3)<bT[b]-0.2){ dw=Math.min(dw,e); nw=Math.max(nw,n); continue; }
        if(e<d){ d=e; r.pwv=bV[b]; r.pwn=n; } }
      if(dw<99){ if(nb>nw+7) r.pth=true; else if(dw<d){ d=dw; r.pwv=0; r.pwn=dw+0.3; } }   /* (he is through before the walking man gets there, and nothing lies behind: straight on) */
      return d; },
    /* his speed this frame, or -1: he is not one of mine. vl his schedule's speed, vr his own, sb0 how far he is drawn behind his place, vS what the men ahead of him allow, vB the speed of the one he follows, inside: how deep in his bike, lip the speed for the jump
       ahead (0: none), left: seconds to his flag or to his own fall */
    speed(r,vl,vr,sb0,vS,vB,inside,dt,lip,left){
      if(!on&&!r.pm) return -1; const cp=r.crashPlan, own=!!cp&&cp.D!=null&&cp.D-r.D<46&&cp.D-r.D>-8, skip=own||r.mst==="fin";   /* (a man who is about to go down himself rides into it) */
      if(r.ex||r.rem||!(dt>0)||skip&&(sb0<6.4||!r.pm)){ if(r.pm) P.off(r); return -1; }
      let vT=on&&!skip?P.ahead(r):99; const q=on&&!skip?r.pq:null; if(!on||skip) r.pq=r.pq0=null; if(r.prl) vT=Math.min(vT,rollMin(r.prl)+1.5);
      if(vT<14){ const kl=clamp(1-((r.fr&&r.fr.k)||0)*(r.lat||0),1,1.6); r.pvl=(r.pvl||0)+(Math.abs(r.vl||0)-(r.pvl||0))*Math.min(1,dt*6); vT=Math.max(0.5*vT,Math.sqrt(Math.max(0,vT*vT-r.pvl*r.pvl))/kl); } else r.pvl=0;   /* (the table is for the speed over the ground: he moves across the road too, and on the outside of a turn his way is longer than the road's middle) */
      if(!r.pm){ if(!q||!(vT<Math.max(vr,vl)+1.2||r.px>q.lo-FB-4||vB<0.55*vl&&vS<vl)) return -1; r.pm=1; r.pa3=0; r.psr=null; }
      else if(!q&&vT>98&&sb0<2.4&&!r.prl){ P.off(r); return -1; }
      const C=V.C(), K=Co();
      { const w=clamp(vl/Math.max(3,K.vOfD(C,Math.max(0,r.Dl))),0.8,1.25); r.psr=r.psr==null?(C.rate||1):r.psr+(w-r.psr)*Math.min(1,dt); }
      const sc=K.vOfD(C,Math.max(0,r.D))*r.psr, tight=sstep(1/45,1/16,Math.abs((r.fr&&r.fr.k)||0)), w=sstep(2,6,sb0), up=1+Math.min(0.24,0.04+0.02*sb0)*(1-0.6*tight);
      let goal=(vl+(sb0>0.25?Math.min(1.8,0.2+sb0*1.2):sb0<0?-Math.min(1.5,0.15-2*sb0):0))*(1-w)+sc*up*w; if(q&&r.px>q.lo-FB) goal=Math.min(goal,sc*(1-0.12*sstep(q.lo-FB,q.lo-FB+10,r.px))); if(lip>0) goal=Math.min(goal,lip);   /* (28 m before it he shuts the gas, before he brakes) */
      if(r.air&&!r.prl){ const J=r.jF||r.jR, va=J&&J.v>0?J.v:vr; if(r.vAir==null) r.vAir=va; if(inside>0.05) r.vAir=Math.max(Math.min(r.vAir,0.85*va),r.vAir-6*dt); r.pa3=0; return r.vAir; }
      r.vAir=null; if(q&&r.pvo<vT) vT=r.pvo;
      const d=P.wall(r), vw=d>90?99:d>0?Math.max(0.8,r.pwv+Math.sqrt(10*d)):r.pwn>0?Math.max(0.5,r.pwv):Math.max(1.8,r.pwv);   /* (he can stop before the body he is not clear of, and steer round it at a walk; one that has slid under his wheels: out of there) */
      const kl=1+(TU.lag-1)*sstep(TU.l0,TU.l1,sb0)*(r.prl?0.3:1), vc=Math.min(vT,r.pvm||0), vT2=vT>98?vT:Math.sqrt(vT*vT+(kl*kl-1)*vc*vc);   /* (who is far behind his place comes when the flags are out and the way round is known: he rides it quicker) */
      let t=Math.max(0,Math.min(goal,vT2,vw,vS)), bk=clamp(A1+3.0*(vr-t),A1,Math.min(vw,vS)<vT2?11.5:9.6);
      let v=t<vr?Math.max(t,vr-bk*dt):Math.min(t,vr+clamp(TU.ga-0.25*vr,TU.ga-4,TU.ga-1.2)*dt); if(q&&r.pyv<v) v=Math.min(v,Math.max(r.pyv,vr-4.5*dt));   /* (he lets the man beside him go first: line) */
      { const a=(v-vr)/dt, p=r.pa3||0, a1=a>p?Math.min(a,p+60*dt):Math.max(a,p-110*dt); r.pa3=a1; v=Math.max(0,vr+a1*dt); }   /* (the gas comes in a tenth of a second, the brakes bite at once) */
      if(left<40){ const room=5+2.4*Math.max(0,left-1.3)-sb0; if(room<9) v=Math.max(v,Math.min(vr+8*dt,vS<vl?Math.max(vS,2):99,vl-Math.max(0,room)*1.3)); }   /* (his flag, or his own fall, is near: only as far behind his place as he can still make up) */
      return v; },
    off(r){ r.pm=0; r.pq=r.pq0=r.pgq=null; r.pyv=r.pvo=99; },
    /* which of the jumps ahead he rolls over: asked before the wheels are put on the dirt. A man who comes too fast to brake for it any more flies it (and comes down beside the bodies: land) */
    rolls(r){ if(r.ex) return; const C=V.C(), L=C.L, s=r.s||0;
      if(r.prl){ const B=r.prl, d=half(B.a-s,L)-BIKE.WB/2; if(!r.crash&&!r.onStart&&d<9.5&&d>-(B.b-B.a)-1.6){ r.roll=true; return; } r.prl=null; r.roll=false; }
      if(r.pfl&&!(Math.abs(half(r.pfl.a-s,L))<r.pfl.b-r.pfl.a+4)) r.pfl=null;
      if(!r.pm||r.crash||r.onStart||r.air) return; let A=null; const v=Math.max(0,r.v||0);
      if(on) for(let n=0;n<nC&&!A;n++){ const q=cl[n]; if(!his(q,r)) continue; const x=half(r.D-q.O,L); if(x<X0||x>X0+NX-3||x>q.hi+3&&r.pq0!==q) continue; for(let i=0;i<q.nr;i++){ const B=q.ra[i], d=half(B.a-s,L)-BIKE.WB/2; if(d>9||d<-0.2||r.pfl===B) continue;
          const vl=rollAt(q,clamp(Math.round(half(B.a-q.sO,L)-X0),0,NX-1)); if((v*v-vl*vl*1.3)/(2*Math.max(0.4,d))>9.5){ if(d<1.2) r.pfl=B; continue; } A=B; break; } }
      if(!A) for(let i=0;i<C.arcs.length;i++){ const B=C.arcs[i], d=half(B.a-s,L)-BIKE.WB/2; if(d<1.4&&d>-0.2&&r.pfl!==B&&v<0.74*B.vx*(C.rate||1)){ A=B; break; } }   /* (held up by the others: too slow for this one) */
      if(A){ r.prl=A; r.roll=true; } },
    /* where across the road: {t the place he steers for, a, b how far he may go to the left and the right}, or null */
    line(r,hw,target,ia,ib){ const q=on&&r.pm?r.pq:null, lat=r.lat||0; OUT.t=target; OUT.a=ia; OUT.b=ib; if(r.l0==null){ r.l0=ia; r.l1=ib; } r.pyv=99; r.pvo=99; r.pgq=null;
      { const m=0.25+0.7*Math.max(0,r.v||0); if(r.vl>m) r.vl=m; else if(r.vl<-m) r.vl=-m; }   /* (wheels that stand do not go sideways) */
      if(!q){ const p=on&&r.pm?r.pq0:null, x=p&&p.on?near2(r.D-p.O)-p.hi:99;   /* past them: back to his line in one long curve, beside whoever rides there, not across him */
        if(x<TU.af){ const m=TU.am*Math.max(2,r.v||0)*(1+Math.max(0,x)/10), y=beside(r,null,lat,lat+clamp(target-lat,-m,m)); if(Math.abs(y-target)>0.02){ OUT.t=y; OUT.a=Math.min(ia,lat); OUT.b=Math.max(ib,lat); return OUT; } } }
      if(!q||r.px<q.lo-FB+0.5){ if(r.pm&&Math.abs(lat)>hw-0.56){ OUT.a=Math.min(ia,lat-0.05); OUT.b=Math.max(ib,lat+0.05); return OUT; } return null; }
      const u=r.px-X0, W=q.W, dy=q.dy, ny=q.ny, look=clamp(0.62*(r.v||0),2.2,7); let j=clamp(Math.round(u),q.jA,q.jB-1), i=clamp(Math.round((lat+W)/dy),0,ny-1);
      if(!r.init&&!r.rem){ let b=i, bc=1e9; for(let n=0;n<ny;n++){ const c=q.J[j*NY+n]+0.4*Math.abs(-W+n*dy-target); if(c<bc){ bc=c; b=n; } } OUT.t=-W+b*dy; }
      else { const y0=-W+i*dy; let n=0; PY[0]=lat; for(;n<look&&j<q.jB;n++,j++){ i=clamp(i+q.st[j*NY+i],0,ny-1); PY[n+1]=-W+i*dy; } let y=-W+i*dy; if(Math.abs(y-y0)<0.01) y=lat;
        for(let e=q.nb-1;e>=0;e--){ const b=q.b[e], dx=near2(bD[b]-r.D); if(dx<-(bA[b]+HALF)||dx>n+bA[b]) continue; const yb=PY[clamp(Math.round(dx),0,n)], g=yb-bL[b]; if(bK[b]!==2){ const jb=clamp(Math.round(r.px+dx-X0),0,NX-1), vo=past(Math.max(1,q.cm[jb]),Math.max(0,Math.abs(g)-bW[b]-BAR),q.sch[jb]), n0=Math.max(0,dx-bA[b]-HALF), v1=n0>0?Math.sqrt(vo*vo+2*A1*n0):vo; if(v1<r.pvo) r.pvo=v1; } if(g<0.2&&g>-0.2) continue; y=g>0?Math.max(y,Math.min(yb,bL[b]+bS[b])):Math.min(y,Math.max(yb,bL[b]-bS[b])); }   /* (he turns in again behind the body, not beside it; the nearest one has the last word) */
        OUT.t=r.pth?lat:y; }
      zip(r,q,lat); OUT.t=beside(r,q,lat,OUT.t);
      j=clamp(Math.round(u),0,NX-1); OUT.a=Math.min(-hw-0.01-q.fL[j],lat<-hw?lat:0); OUT.b=Math.max(hw+0.01+q.fR[j],lat>hw?lat:0);
      /* for the others (r3d-lanes.js: he is steered from here, not by his lane; r3d-solid.js: two bikes that touch push each other sideways, but never one of them onto a man or a bike on the ground: r.l0, r.l1 = the free dirt left and right of him) */
      { let a=OUT.a, b=OUT.b; for(let i=0;i<q.nb;i++){ const n=q.b[i]; if(Math.abs(near2(bD[n]-r.D))>bA[n]+HALF+0.35) continue; const c=bS[n]-0.15; if(bL[n]<lat) a=Math.max(a,Math.min(lat,bL[n]+c)); else b=Math.min(b,Math.max(lat,bL[n]-c)); } r.l0=a; r.l1=b; r.lf=-1; }
      return OUT; },
    /* the last word: level with a body he is never inside it: he is moved clear of it, no faster than a bike can be steered */
    hold(r,dt,a,b){ const q=r.pq; if(!q||!(dt>0)) return; const lim=Math.min(3.5,0.5+0.5*Math.max(0,r.v||0))*dt; for(let i=0;i<q.nb;i++){ const n=q.b[i]; if(bK[n]) continue; const dx=near2(bD[n]-r.D); if(Math.abs(dx)>bA[n]+HALF+0.1) continue; const c=bH[n]-0.05, e=(r.lat||0)-bL[n]; if(Math.abs(e)>=c) continue; const sd=e>0?1:e<0?-1:bL[n]>0?-1:1, g=clamp(bL[n]+sd*c,a,b); r.lat+=clamp(g-r.lat,-lim,lim); if(r.vl*sd<0) r.vl=0; return; } },
    /* a flight that comes down among them: where it lands across the road (y: where he would) */
    land(s,y,hw){ if(!on) return y; let best=y, bc=1e9, hit=false; for(let e=-hw;e<=hw;e+=0.25){ let c=Math.abs(e-y)*0.6; for(let n=0;n<nC;n++){ const q=cl[n]; for(let i=0;i<q.nb;i++){ const b=q.b[i], dx=near2(near2(bD[b]-q.O)+q.sO-s); if(dx<-3.2||dx>7) continue; hit=true; const g=Math.abs(e-bL[b])-bS[b]; if(g<0) c+=20-6*g; } } if(c<bc){ bc=c; best=e; } } return !hit||Math.abs(best-y)<0.3?y:best; },
    /* the pose: the gas shut, he sits up and looks at them; a foot out where he is slow, the other one when he paddles on */
    state(r,st,dt){ const q=on&&r.pm?r.pq:null, want=q&&!r.air&&r.px>q.lo-24&&r.px<q.hi+1.5&&!r.crash?1:0; let g=r.pg; if(!want&&!(g&&(g.e>0.01||g.rx>0.01||Math.abs(r.pfo||0)>0.02))) return;
      if(!g) g=r.pg={k:8,e:0,t:0,s:1,a:0,rx:0,hon:0}; const v=r.v||0; if(dt>0){ g.t+=dt; g.e+=clamp(want-g.e,-1.6*dt,2.2*dt); g.rx+=clamp((want?0.8:0)-g.rx,-1.8*dt,2.0*dt); }
      if(q&&dt>0){ let bd=1e9, bl=0; for(let i=0;i<q.nb;i++){ const b=q.b[i]; if(bK[b]) continue; const dx=near2(bD[b]-r.D); if(dx>-1.5&&dx<bd){ bd=dx; bl=bL[b]-(r.lat||0); } } const a=bd<1e8?clamp(Math.atan2(bl,Math.max(1.5,bd)),-1.1,1.1):0; g.a+=(a-g.a)*Math.min(1,dt*5); }
      if(!st.ges&&!st.trk&&!st.home&&(g.e>0.002||g.rx>0.01)){ st.ges=g; st.toOK=false; }
      const slow=want?1-sstep(3.6,5.8,v):0; let f=0; if(slow>0){ if(v<2.6){ r.pft=(r.pft||0)+dt*(0.9+0.35*v); f=Math.sin(r.pft*Math.PI*1.1)>0?1:-1; } else f=r.pfs||(r.pfs=(r.lat||0)>0?-1:1); } else r.pfs=0;
      r.pfo=(r.pfo||0)+clamp(f*0.92*slow-(r.pfo||0),-3.4*dt,3.4*dt); if(Math.abs(r.pfo)>Math.abs(st.dab||0)){ st.dab=r.pfo; st.dabH=Math.max(st.dabH||0,0.9*Math.abs(r.pfo)); } },
    info(){ return {on:on,nC:nC,runs:runs,tabs:tabs,g:cl.slice(0,nC).map(q=>({O:+q.O.toFixed(1),lo:+q.lo.toFixed(1),hi:+q.hi.toFixed(1),men:q.men,nb:q.nb,roll:q.ra.slice(0,q.nr).map(A=>Math.round(A.a)),ny:q.ny,cap:Array.from(q.cap).filter(v=>v<98).map(v=>+v.toFixed(1))}))}; },
    bodies(){ const o=[]; for(let b=0;b<nB;b++) o.push([+bD[b].toFixed(1),+bL[b].toFixed(2),+bA[b].toFixed(2),+bW[b].toFixed(2),bR[b],bK[b]]); return o; }
  };
  return P; }
