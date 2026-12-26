/* MOTOCROSS WAR 3D - THE RIDE HOME (number 13 of the user's list of 27, brief 86; the user, 2026-12-23: "When the race is over, the riders need to exit like in real life"). VIEW ONLY: the order, the times, the results and the
   moment they open are the model's; this is where a rider is DRAWN from his own flag on.
   WHAT HE DOES (seconds from his own flag): 0 to 3: the throttle shut, he sits up, brakes lightly down to a cool-down pace (25 to 35 km/h in a stadium, 30 to 45 outdoors) and moves over to the side the way out is on. A jump he is in, or whose lip is too
   near to brake for, he still flies; from then on he ROLLS: both wheels on the dirt, slowly over every lip (roadOf: how fast a bike can go over each half metre of the lap without leaving the ground). A hand comes off the bar now and then (gest: a wave, a fist,
   an arm shaken out, a look back, a hand resting on the thigh; one who lost a place late hangs his head; two who fought ride side by side and one reaches over; the pose itself: r3d-rider-pose.js gesture()). Then he turns off the track to the way out
   (V.exit.place, r3d-exitgate.js), one behind the other, and is gone where nobody can see him any more. The winner (his trick first: r3d-finish.js keeps him until F.tl) rides a lap of honour on the pegs, fist up, and goes out after it.
   HOW HE MOVES: one speed along the road (a car follower: never into the man ahead, never more than 6.8 m/s2 of brakes, never a step), one damped line across it (never across a rider level with him, never in front of a faster one). It runs on the race clock.
   createExit({view, fin, key, motion}) -> E: reset(), take(i, r, Rm, ct, jump) (true = he is mine), drop(i, r), step(dt), put(i, r) (his frame on the way out), ground(r, off), state(i, r, st), api (VIEW.exit: place, st(i), u(i), m(i), next()), info().
   roadOf(C, side), readyAt(C, side): pure. Nothing is allocated per frame. */
import {clamp,sstep} from "./r3d-util.js";
import {BIKE} from "./r3d-bike.js";
import {homeAct} from "./r3d-joy.js";   /* number 31: most men do nothing at all on their way home, the winner has his own way */
const GL=typeof window!=="undefined"?window:globalThis, PI=Math.PI, G=9.81, MAXN=48, Co=()=>GL.MXWar.Course;
const EDGE=1.2, FILE=0.6;  /* where the men who roll home ride: this far from the lane's edge, on the side of the way out (the way starts there: r3d-exitgate.js); in a crowd a second file 2 x FILE further in, and a third where many come together: loose files, never two men on one line */
const BC=2.8, BH=6.3;      /* the brakes: what is comfortable, and what he can do when he must (m/s2) */
const VMIN=2.0;            /* nobody who rolls home goes slower than this: nobody stands on the track, so nobody has to stand behind him */
const S0=2.65, TH=0.36;     /* centre to centre (m) behind another bike at a standstill, and the seconds more with speed */
const wrapPi=a=>{ while(a>PI) a-=2*PI; while(a<-PI) a+=2*PI; return a; };

/* ================ THE ROAD for a rider who rolls, for every half metre of the lap: LT where across the lane, VT the most he can go with both wheels on the dirt (the crest under the bike's two wheels, a steep face, the bend), VB / VH the same seen from
   behind with the comfortable and the hard brakes, CA the metres of calm road ahead (for a hand off the bar), VL the lip of every flight ================ */
export function roadOf(C,sd,D){
  const K=Co(), n=C.N, ds=C.ds, L=C.L, F=()=>new Float32Array(n), LT=F(), VT=F(), VB=F(), VH=F(), CA=F(), g=F(), Y=F(), l=F(), st=Math.max(1,Math.round(2/ds)), w=j=>((j%n)+n)%n;
  for(let j=0;j<n;j+=st){ const hw=C.hw[j], k=C.k[j], s=j*ds, kA=Math.abs(k), e=kA>1/26?(k>0?1:-1):sd; let q=Math.max(0.3,hw-EDGE); if(k*e>1/60) q=Math.min(q,Math.max(0.3,1/kA-4.2));   /* (in a turn the low line on the inside: the race goes round the outside, on the berm; but no radius under 4 m) */
    for(;q>0.3;q-=0.3) if(Math.abs(K.ground(C,s,e*(q+0.35))-K.ground(C,s,e*(q-0.35)))<0.2) break;   /* (not up on a berm's wall) */
    q=e*Math.max(q-FILE,-0.2); for(let i=0;i<st&&j+i<n;i++) l[j+i]=q; }   /* (the middle between the two files) */
  if(D>0) for(let e=-16;e<=11;e+=ds){ const j=w(Math.round((D+e)/ds)); l[j]=sd*(C.hw[j]-EDGE-FILE); }   /* (over to the way out before it, on whichever side of a turn it is) */
  const box=(A,B,h)=>{ let a=0; for(let i=-h;i<=h;i++) a+=A[w(i)]; for(let j=0;j<n;j++){ B[j]=a/(2*h+1); a+=A[w(j+h+1)]-A[w(j-h)]; } }; box(l,Y,Math.round(6.5/ds)); box(Y,LT,Math.round(3.5/ds));
  for(let j=0;j<n;j++) g[j]=K.ground(C,j*ds,LT[j]);
  const o=BIKE.WB/2/ds, o0=Math.floor(o), f=o-o0, G2=j=>g[w(j+o0)]*(1-f)+g[w(j+o0+1)]*f, G1=j=>g[w(j-o0)]*(1-f)+g[w(j-o0-1)]*f, q=Math.max(1,Math.round(0.8/ds)), e=q*ds;
  for(let j=0;j<n;j++) Y[j]=0.5*(G1(j)+G2(j));   /* (the middle of the bike, its two wheels on the dirt) */
  for(let j=0;j<n;j++){ const a=Y[w(j-q)], b=Y[w(j+q)], d2=(a+b-2*Y[j])/(e*e), d1=(b-a)/(2*e), c=Math.sqrt(1+d1*d1), kp=-d2/(c*c*c), kb=Math.abs(C.k[j])/Math.max(0.35,1-C.k[j]*LT[j]), tag=C.tag[j]||""; let v=60;
    if(kp>0.01) v=Math.sqrt(1.25*G/c/kp); else if(kp<-0.01) v=Math.sqrt(1.7*G/-kp);
    if(Math.abs(d1)>0.28) v=Math.min(v,8-6*(Math.abs(d1)-0.28)); if(kb>1/60) v=Math.min(v,Math.sqrt(5.0/kb)); v=Math.max(v,tag==="whoops"?4:2.9); VT[j]=v; CA[j]=Math.abs(d1)>0.26||v<4.6?0:1; }
  VB.set(VT); VH.set(VT); for(let j=2*n-1;j>=0;j--){ const a=w(j), b=w(j+1); VB[a]=Math.min(VT[a],Math.sqrt(VB[b]*VB[b]+2*BC*ds)); VH[a]=Math.min(VT[a],Math.sqrt(VH[b]*VH[b]+2*BH*ds)); }
  for(let r=0,j=2*n-1;j>=0;j--){ const a=w(j); r=CA[a]>0?Math.min(99,r+ds):0; if(j<n) CA[a]=r; else if(r===0) CA[a]=0; }
  const VL=C.arcs.map(A=>{ let m=60; for(let x=-1.5;x<=2.5;x+=ds) m=Math.min(m,VT[w(Math.round((A.a+x)/ds))]); return m; });
  return {C,sd,n,ds,L,LT,VT,VB,VH,CA,VL}; }
/* the flight he has to take: the first lip that is too near to be slow enough at it (index in C.arcs, -1: none) */
function lipAhead(R,s,v){ const C=R.C, K=Co(); let b=-1, bd=1e9; for(let q=0;q<C.arcs.length;q++){ let d=K.wrap(C,C.arcs[q].a-s)-BIKE.WB/2; if(d>R.L-2.2) d-=R.L; if(d>75||d<-1.2) continue; const vl=R.VL[q]; if((v*v-vl*vl)/(2*Math.max(0.5,d-0.4))>6.2&&d<bd){ bd=d; b=q; } } return b; }
/* the gas and the brakes on an open road: s on the lap, v now, vc the pace he wants */
function roll(R,s,v,vc){ const j=Math.floor(s/R.ds)%R.n, vb=R.VB[j], vh=R.VH[j], d=vc-v; let a=d<0?Math.max(d*1.2,-(2.1+0.11*-d)):Math.min(d*0.9,2.1);
  if(v>vb) a=Math.min(a,-(BC+(BH-BC)*clamp((v*v-vb*vb)/Math.max(0.5,vh*vh-vb*vb),0,1.3))); else if(a>0) a=Math.min(a,(vb-v)*5); return a; }
/* a rider alone on the road after the line: {x: metres after the line, v, air} after t seconds, or (t null) where he has come down to a rolling pace for good */
function lone(R,v0,vc,t,O){ const C=R.C, K=Co(), h=1/30; let x=0, v=v0, a=0, land=-1, fly=-2, T=0; O=O||{};
  for(const A of C.arcs){ const d=A.a>C.L-60?A.a-C.L:A.a; if(d<=0&&d+(A.b-A.a)>0) land=d+(A.b-A.a); }   /* (over the line in the air) */
  for(;T<(t==null?40:t);T+=h){ if(x<land){ x+=v*h; fly=-2; continue; } if(fly===-2) fly=lipAhead(R,K.wrap(C,x),v);
    if(fly>=0){ const A=C.arcs[fly]; let d=A.a-x; if(d<-C.L/2) d+=C.L; if(d<=0.2){ land=x+(A.b-A.a); continue; } x+=v*h; continue; }
    if(t==null&&v<vc*1.12) break; const w=roll(R,K.wrap(C,x),v,vc); a+=(w-a)*0.25; v=Math.max(1.5,v+a*h); x+=v*h; }
  O.x=x; O.v=v; O.t=T; O.air=x<land; return O; }
const paceOf=(C,h)=>C.kind==="stadium"?7.9+1.7*h:9.4+2.8*h;   /* (h 0..1: his own: 28 to 35 km/h, 34 to 44) */
/* how many metres after the line a rider needs before he can turn off: the jumps he still flies, the brakes, the move to the side */
export function readyAt(C,sd){ const R=roadOf(C,sd), o=lone(R,Co().vAt(C,0)*1.05*(C.rate||1),7.2,null); return o.x+9; }

export function createExit(o){
  const V=o.view, F8=()=>new Float64Array(MAXN), U1=()=>new Uint8Array(MAXN);
  const ph=U1(), X=F8(), v=F8(), a=F8(), m=F8(), lat=F8(), vl=F8(), u=F8(), DL=F8(), Xe=F8(), vc=F8(), own=F8(), rk=F8(), ft=F8(), fly=new Int16Array(MAXN).fill(-1), was=U1(), hon=U1(), sad=U1(), pr=new Int16Array(MAXN).fill(-1), pp=U1(), ps=new Int8Array(MAXN), pt=F8(), fl=U1(), dn=U1(), wf=U1(), v0=F8();
  let R=null, W=null, XP=null, XPm=null, C0=null, W0=null, nOn=0, nx=-1, nRk=0, sec=0, stand=false;
  const H=[], hN=12; for(let k=0;k<hN;k++) H.push(new Int16Array(MAXN)); let hK=0, hT=-1;   /* (every rider's place in the last 12 s: who lost one late) */
  import("./r3d-exitgate.js").then(q=>{ XP=q.exitPlace||null; if(V.C&&V.rs.length) reset(); },()=>{});

  /* ---------------- the place and the road: once a race ---------------- */
  function way(p){ const n=p.P.length, F=()=>new Float32Array(n), w={p,n,x:F(),y:F(),z:F(),t:F(),k:F(),v:F(),D:p.D,sd:p.side,L:(n-1)*0.5,hide:Math.min(p.hide>0?p.hide:1e9,(n-1)*0.5-0.3),gate:Math.max(0,(n-1)*0.5-6)};
    for(let i=0;i<n;i++){ const q=p.P[i]; w.x[i]=q.x; w.y[i]=q.y; w.z[i]=q.z; w.t[i]=i?w.t[i-1]+wrapPi(q.th-w.t[i-1]):q.th; } for(let i=0;i<n;i++){ const b=Math.min(n-1,i+2), c=Math.max(0,i-2); w.k[i]=(w.t[b]-w.t[c])/((b-c)*0.5||1); }
    if(p.gate){ let bd=1e9; for(let i=0;i<n;i++){ const d=Math.hypot(w.x[i]-p.gate.x,w.z[i]-p.gate.z); if(d<bd){ bd=d; w.gate=i*0.5; } } }
    const top=V.C.kind==="stadium"?7.0:8.0; for(let i=0;i<n;i++) w.v[i]=Math.min(top,Math.max(3.4,Math.sqrt(4.2/Math.max(1e-3,Math.abs(w.k[i]))))); for(let i=n-2;i>=0;i--) w.v[i]=Math.min(w.v[i],Math.sqrt(w.v[i+1]*w.v[i+1]+2*2.2*0.5)); return w; }
  function standIn(C){   /* (tests only, GL.__mxStandIn, until r3d-exitgate.js is there: a plain quarter turn off the track) */
    const K=Co(), f0={}, sd=1; for(const side of [sd,-sd]) for(let d=Math.max(30,readyAt(C,side));d<C.L*0.66;d+=2){ let ok=true; for(let q=-6;q<=12&&ok;q+=2){ const s=K.wrap(C,d+q), f=K.frame(C,s,f0); if(f.tag||Math.abs(f.k)>1/40||K.airAt(C,s)) ok=false; } if(!ok) continue;
      const f=K.frame(C,d,{}), l=side*(f.hw-EDGE), P=[]; let x=f.x-Math.sin(f.th)*l, z=f.z+Math.cos(f.th)*l, th=f.th; const y0=K.ground(C,d,l); for(let i=0;i<=70;i++){ const e=i*0.5, y=y0+((f.y||0)-0.1-y0)*sstep(0,8,e); P.push({x,y,z,th}); th+=side*(e<11?1/9:0)*0.5; x+=Math.cos(th)*0.5; z+=Math.sin(th)*0.5; }
      return {kind:"lane",s:d,D:d,side,P,L:35,hide:33,gate:{x:P[58].x,z:P[58].z,y:P[58].y,th:P[58].th,w:4.4,h:3.2},lenses:[]}; } return null; }
  function prep(){ const C=V.C; if(!C) return false; if(C0===C&&W0===V.world&&XPm===XP&&R) return true; C0=C; W0=V.world; XPm=XP; let p=null;
    try{ p=V.world&&V.world.exit!==undefined&&V.world.exit?V.world.exit:XP?XP(C,V.world):null; }catch(e){ p=null; if(GL.console) console.warn("mxwar: the way out",e); } if(!p&&GL.__mxStandIn) p=standIn(C);
    W=p&&p.P&&p.P.length>8?way(p):null; let sd=W?W.sd:-(C.finSide||1)||1; R=roadOf(C,sd,W?W.D:0); api.place=W?p:null; return true; }
  const hash=q=>{ const K=Co(); return (K.hash(o.key()+"|"+q)%10007)/10007; };

  /* ---------------- a race begins: nobody is home ---------------- */
  function reset(){ const rs=V.rs; for(let i=0;i<MAXN;i++){ if(rs[i]&&rs[i].ex){ if(rs[i].ex===3) rs[i].gone=false; rs[i].ex=0; rs[i].roll=false; } ph[i]=0; u[i]=0; m[i]=0; gk[i]=0; ge[i]=0; dn[i]=0; wf[i]=0; } nOn=0; nx=-1; nRk=0; hT=-1; hK=0; api.on=false; if(V.C&&V.rs.length) try{ prep(); }catch(e){ R=null; if(GL.console) console.warn("mxwar: the ride home",e); } }
  function drop(i,r){ if(!r.ex) return; if(r.ex===3) r.gone=false; r.ex=0; r.roll=false; r.init=false; ph[i]=0; gk[i]=0; ge[i]=0; nOn=Math.max(0,nOn-1); }

  /* ---------------- his flag: from here on he is mine (the winner when his trick is over) ---------------- */
  function take(i,r,Rm,ct,jump){
    if(ph[i]&&!jump) return true; if(i>=MAXN||!prep()||!R) return false; const F=o.fin(); if(F&&F.keeps&&F.keeps(i)&&!jump) return false; if(r.gone&&r.ex!==3) return false; if(r.crash){ dn[i]=1; return false; }   /* (still on the ground at his flag: when he rides again he goes on from there) */
    const C=V.C, K=Co(), t0=(ct-Rm.fin.t)/1000, tm=o.tm(), late=jump||!r.init&&!dn[i]||t0>1.5&&!dn[i]&&!(F&&F.tl!=null&&tm&&r.seat===tm.win); if(r.ex===3) r.gone=false;
    if(!ph[i]) nOn++; ph[i]=1; r.ex=1; api.on=true; hon[i]=tm&&r.seat===tm.win?1:0; ft[i]=Rm.fin.t; rk[i]=0; for(const s in tm.r) { const q=tm.r[s]; if(q&&q.fin&&(q.fin.laps>Rm.fin.laps||q.fin.laps===Rm.fin.laps&&q.fin.t<Rm.fin.t)) rk[i]++; }
    DL[i]=K.lapStartD(C,Rm.fin.laps+1); u[i]=Math.max(0,t0); const h=hash(r.seat+"|home"); vc[i]=hon[i]?(C.kind==="stadium"?8.8:11.8):paceOf(C,h); own[i]=(hash(r.seat+"|line")-0.5)*0.2; Xe[i]=W?W.D+(hon[i]?C.L:0):1e9; m[i]=0; pr[i]=-1; pp[i]=0; pt[i]=0; fl[i]=0;
    r.crashPlan=null; r.livePlan=null; r.ct=null; r.wb=null; r.rmt=null; r.sb=0; r.sbv=0; gestNew(i,r);
    if(late){   /* a race picked up again: he is where he would be by now (and gone, if he would be) */
      const q=lone(R,K.vAt(C,0)*(C.rate||1),vc[i],Math.min(t0,90),LO); X[i]=q.x; v[i]=q.v; a[i]=0; lat[i]=lineAt(K.wrap(C,q.x))+R.sd*FILE+own[i]; vl[i]=0; r.init=false; r.air=false; r.jF=r.jR=null; fly[i]=-1; was[i]=0; let od=0; for(const s in tm.r){ const z=tm.r[s]; if(z&&z.fin&&(z.fin.t<Rm.fin.t||z.fin.t===Rm.fin.t&&+s<r.seat)) od++; } fl[i]=hon[i]?0:od&1; lat[i]-=R.sd*2*FILE*fl[i]; put1=true; if(q.x>=Xe[i]){ m[i]=Math.max(0,t0-(q.t*Xe[i]/Math.max(1,q.x)))*5.5; ph[i]=2; lat[i]=0; if(W&&m[i]>=W.hide||t0>60) out(i,r); } }
    else { X[i]=r.D-DL[i]; { const vs=K.vAt(C,K.wrap(C,X[i]))*(C.rate||1); v[i]=clamp(r.v>0?r.v:vs,hon[i]||dn[i]?3:0.6*vs,1.1*vs+0.5); if(hon[i]&&JO()&&JO().holding()) v[i]=Math.max(3,r.vi||r.v||3); }   /* (r.v, not r.vi: one frame's speed jitters with the clocks of a slow device) */ a[i]=clamp(r.aS||0,-4,4); lat[i]=r.lat||0; vl[i]=clamp(r.vlD||0,-3,3); fly[i]=-1; was[i]=r.air?1:0; if(!r.air) fly[i]=lipAhead(R,K.wrap(C,X[i]),v[i]); }
    if(!hon[i]&&!late) file(i,true);
    v0[i]=v[i]; r.exD=DL[i]+X[i]; r.exL=lat[i]; r.exV=v[i]; r.exA=0; r.exVl=vl[i]; r.exAl=0; r.exS=r.stand||0.5; r.roll=fly[i]<0; return true; }
  /* which file: the one with room ahead and nobody level in it, better the one he is on; the third only where many are together and the lane is wide, and not near the way out (two abreast go in) */
  function file(i,first){ const C=R.C, L=C.L, on=ph[i]===1, s=Co().wrap(C,X[i]), room=W?Xe[i]-X[i]:99, e=on?R.sd*FILE:R.sd*0.54, b=on?lineAt(s):0; let c0=0, c1=0, c2=0, near=0;
    for(let j=0;j<MAXN;j++){ if(j===i||ph[j]!==1&&ph[j]!==2||hon[j]&&ph[j]===1) continue; const d=ahead(i,j,L); if(d<-8||d>(first?45:18)) continue; if(Math.abs(d)<9) near++; const q=Math.abs(d)<2.7?7:d>0?(first?Math.max(0,18-d)*0.22+0.6:(18-d)*0.22)*(v[i]>v[j]+1?1.5:1):v[j]>v[i]+0.5?1.6:0.3; if(fl[j]===0) c0+=q; else if(fl[j]===1) c1+=q; else c2+=q; }
    c0+=Math.abs(b+e-lat[i])*0.9; c1+=Math.abs(b-e-lat[i])*0.9+(first&&!near?0.8:0); c2+=Math.abs(b-3*e-lat[i])*0.9+(on&&near>3&&room>28&&C.hw[Math.floor(s/R.ds)%R.n]>=2.85?0.8:99); if(!first){ if(fl[i]===0) c0-=0.8; else if(fl[i]===1) c1-=0.8; else c2-=0.8; }
    fl[i]=c0<=c1&&c0<=c2?0:c1<=c2?1:2; }
  const LO={};
  const lineAt=s=>{ const f=s/R.ds, j=Math.floor(f)%R.n, b=(j+1)%R.n, q=f-Math.floor(f); return R.LT[j]+(R.LT[b]-R.LT[j])*q; };
  function out(i,r){ ph[i]=3; r.ex=3; r.gone=true; r.seam=null; gk[i]=0; ge[i]=0; }

  /* ---------------- once a frame, before the pack is placed ---------------- */
  let DT=0, tick=0, put1=false;
  /* (many placed at once: whoever would stand in the man before him in his file stands behind him) */
  function spread(N){ put1=false; const L=[], at=i=>ph[i]===2?Xe[i]+m[i]:X[i]; for(let i=0;i<N;i++) if((ph[i]===1||ph[i]===2)&&!hon[i]) L.push(i); L.sort((a,b)=>at(b)-at(a)||ft[a]-ft[b]);
    for(let a=1;a<L.length;a++){ const i=L[a]; let x=at(i); for(let b=0;b<a;b++) if(fl[L[b]]===fl[i]) x=Math.min(x,at(L[b])-2.9); if(x>=at(i)) continue; if(x<Xe[i]){ if(ph[i]===2){ ph[i]=1; lat[i]=lineAt(Co().wrap(R.C,x))+R.sd*FILE*(1-2*fl[i])+own[i]; } m[i]=0; X[i]=x; } else m[i]=x-Xe[i]; } }
  function step(dt){ DT=dt;
    const rs=V.rs, N=Math.min(rs.length,MAXN); if(o.tm()&&dt>0) places(dt,rs,N); if(!nOn||!(dt>0)||!R) return; if(put1) spread(N); if(dt>1.5) DT=dt=1/60;   /* (the clock has jumped: take() has just put everybody where he is by now) */ const n=Math.min(60,Math.max(1,Math.ceil(dt/0.035))), h=dt/n; for(let k=0;k<n;k++) move(h,rs,N);
    nx=-1; let nb=1e9; for(let i=0;i<N;i++){ const r=rs[i]; if(ph[i]===1){ r.exD=DL[i]+X[i]; r.exL=lat[i]; if(W){ const d=Xe[i]-X[i]+W.gate; if(d<nb&&(!hon[i]||d<W.D+W.gate+40)){ nb=d; nx=i; } } } else if(ph[i]===2){ r.exL=lat[i]; const d=W.gate-m[i]; if(d>=0&&d<nb){ nb=d; nx=i; } } else continue; r.exV=v[i]; r.exA=a[i]; r.exVl=vl[i]; r.roll=ph[i]===1&&fly[i]<0; } }
  function places(dt,rs,N){ sec+=dt; if(sec<1) return; sec=0; hK=(hK+1)%hN; const q=H[hK]; for(let i=0;i<N;i++) q[i]=rs[i].cr!=null?rs[i].cr:0; hT++; }   /* (one look a second at the model's order) */

  /* how far (m, along the way home) rider j is in front of rider i; 1e3: not on his road */
  const NONE=1e3, follow=(d,vi,vj,s)=>{ const g=d-s; return clamp(((g>0?Math.min(vj+Math.sqrt(6.4*g),Math.sqrt(vj*vj+11.5*(d-S0))):d>S0?vj+g*0.35:vj+(S0-s)*0.35+(d-S0)*1.7)-vi)*4,-6.6,3); };   /* (what a man does behind another, d m away, s m he wants: the fastest he can be and still be down to the other's speed there with easy brakes (3.2 m/s2), and stop behind him if he brakes hard himself; a bit too close: hardly slower than him, or the whole line behind him would stop and go; really close: slower) */
  /* will these two be level when both are slow (d = how far j is ahead of i)? The one behind comes faster and has no better brakes: then each keeps to his own side of the other from now on, not when it is too late */
  const level=(d,vi,vj)=>{ const b=d>0?vi:vj, f=d>0?vj:vi, g=Math.abs(d); return g<2.5||b>f&&g-(b-f)/6.2*Math.max(0,(b+f)/2-4)<2.8; };
  const over=(i,j)=>ph[i]===ph[j]?lat[j]:ph[j]===2?lat[j]+lat0():lat[j]-lat0();   /* (where j is across, in i's measure: on the way out it counts from the way's middle, on the track from the lane's) */
  function sideOf(i,j){ const e=lat[i]-over(i,j); if(e>0.2||e<-0.2) return e>0?1:-1; if(fl[i]!==fl[j]) return (fl[i]<fl[j]?1:-1)*R.sd; return rk[i]<rk[j]||rk[i]===rk[j]&&i<j?1:-1; }
  function ahead(i,j,L){
    if(ph[i]===2) return ph[j]===2?m[j]-m[i]:NONE;
    if(ph[j]===2){ const d=Xe[i]-X[i], q=hon[i]&&d>L*0.5?d-L:d; return q<-2?NONE:hon[i]&&d>L*0.5&&m[j]>4?NONE:q+m[j]; }
    let d=X[j]-X[i]; d-=L*Math.round(d/L); return d; }
  function frontV(i,hi,lo){ let q=hi; for(let j=0;j<MAXN;j++) if(j!==i&&ph[j]===1){ const d=X[j]-X[i]; if(d>-0.5&&d<13&&Math.abs(lat[j]-lat[i])<1.1) q=Math.min(q,v[j]); } return Math.max(q,lo); }
  const JO=()=>{ const F=o.fin(); return F&&F.joy||null; };   /* (what the winner does: r3d-joy.js) */
  function move(h,rs,N){ let men=0; const jy=JO(); for(let i=0;i<N;i++) if((ph[i]===1||ph[i]===2)&&!hon[i]) men++;
    const C=R.C, K=Co(), L=C.L;
    tick=(tick+1)%16; for(let i=0;i<N;i++){ const p=ph[i]; if(p!==1&&p!==2) continue; const r=rs[i]; u[i]+=h; let w, tl=0, s=0, amL=3.2, park=false; if((i+tick&15)===0&&!hon[i]&&pp[i]!==2&&!r.air&&(p===1||m[i]<14)) file(i,false);
      if(p===1){ s=K.wrap(C,X[i]);
        if(r.air&&(fly[i]>=0||was[i])){ was[i]=1; const J=r.jF||r.jR; w=J&&J.v>0&&v[i]>J.v?-6.4*clamp((v[i]-J.v)/1.5,0,1):0; amL=1.2; }   /* (over the line he often comes faster than the jump is made for: the race takes that off at the lip in one step, here it goes during the flight) */
        else { if(was[i]){ was[i]=0; fly[i]=lipAhead(R,s,v[i]); } else if(fly[i]>=0){ const d=K.wrap(C,C.arcs[fly[i]].a-s); if(d>90) fly[i]=lipAhead(R,s,v[i]); }
          if(fly[i]>=0){ const A=C.arcs[fly[i]], d=Math.max(0.6,K.wrap(C,A.a-s)-0.7), rt=C.rate||1, q=frontV(i,0.95*A.vx*rt,0.9*A.vx*rt), vr=K.vAt(C,s+v[i]*0.12)*1.03*rt; w=v[i]>q?-Math.min(6.5,(v[i]*v[i]-q*q)/(2*d)):clamp((q-v[i])*2.5,-0.4,3); if(v[i]>vr) w=Math.min(w,-Math.min(6.5,(v[i]-vr)*4)); }   /* (one more jump: at the slow end of the pace its flight is made for in the picture (C.rate: r3d-jumps.js), not into the man who is in the air before him, and round the bends as the race goes) */
          else { const k0=C.k[Math.floor(s/R.ds)%R.n], kq=Math.abs(k0)/Math.max(0.3,1-k0*lat[i]); const st=C.kind==="stadium"; w=roll(R,s,v[i],wf[i]?Math.min(vc[i],st?5.4:7):pp[i]===1||pp[i]===2?Math.max(vc[i],st?8.6:11):hon[i]&&!men&&u[i]>20?vc[i]*1.18:vc[i]); if(kq>0.11&&v[i]*v[i]*kq>6.2) w=Math.min(w,-1.5);
            if(W){ const d=Xe[i]-X[i], vi=W.v[0]; if(d>0&&v[i]>vi){ const q=(v[i]*v[i]-vi*vi)/(2*Math.max(0.4,d)); if(q>1.7) w=Math.min(w,-Math.min(6.5,q)); } } } }
        tl=lineAt(s); if(hon[i]&&X[i]>(W?W.D:20)&&X[i]<L-160) tl*=0.4; else tl+=R.sd*FILE*(1-2*fl[i])+own[i];
        if(v[i]>8.5&&u[i]<7&&!r.air){ const kk=C.k[Math.floor(K.wrap(C,s+5+v[i]*0.2)/R.ds)%R.n], k0=C.k[Math.floor(s/R.ds)%R.n], kq=Math.abs(k0)>Math.abs(kk)?k0:kk; if(Math.abs(kq)>1/30) tl+=((kq>0?-1:1)*C.hw[Math.floor(s/R.ds)%R.n]*0.5-tl)*sstep(8.5,11.5,v[i]); } }   /* (still fast: round the outside of a bend, as the race goes; the slow men are on its inside) */
      if(p===1&&hon[i]&&jy&&jy.holding()){ const d=jy.at-X[i], hw=C.hw[Math.floor(s/R.ds)%R.n]; if(d<-2.5) jy.giveUp(); else if(!r.air&&d<v[i]*v[i]/5.2+3.5){ park=true; tl=-R.sd*Math.max(0,hw-1.6); if(jy.standing||d<0.06||d<0.5&&v[i]<0.4){ w=-6; if(v[i]<0.4){ v[i]=a[i]=0; w=0; vl[i]=0; tl=lat[i]; jy.there(); } } else w=clamp((Math.sqrt(2*2.9*d)-v[i])*5,-6.4,1.5); } }   /* (number 31: he stops at the side the way out is not on, stands there a few seconds, rides on: r3d-joy.js) */
      if(p===2){ const f=m[i]*2, j=Math.min(W.n-1,Math.floor(f)); w=clamp((W.v[Math.min(W.n-1,j+1)]-v[i])*2,v[i]>W.v[j]+1.5?-6.2:-3.5,1.8); tl=own[i]+R.sd*(0.52-1.08*fl[i]); }
      /* the men ahead of him */
      let lo=-9, hi=9; const T=0.16+(TH-0.16)*sstep(0.3,4,u[i]), li=lat[i];
      for(let j=0;j<N;j++){ if(j===i) continue; const q=ph[j], b=rs[j];
        if(q!==1&&q!==2){ if(q===3||p!==1||b.gone&&!b.crash||b.onStart) continue;   /* somebody still racing, or down */
          if(b.crash){ const c=b.crash; for(let e=0;e<2;e++){ const D=e?(c.rD!=null?c.rD:c.D):(c.bD!=null?c.bD:c.D), l=e?(c.rL!=null?c.rL:c.lat):(c.bL!=null?c.bL:c.lat); let d=D-(DL[i]+X[i]); d-=L*Math.round(d/L); if(d<-2.5||d>24||Math.abs(l)>5) continue; if(li<l) hi=Math.min(hi,l-1.7); else lo=Math.max(lo,l+1.7); if(d>0&&v[i]>5) w=Math.min(w,-Math.min(4,(v[i]*v[i]-25)/(2*Math.max(1,d-3)))); } continue; }   /* (round a man on the ground, slowly) */
          let d=b.D-(DL[i]+X[i]); d-=L*Math.round(d/L); const vb=b.vi!=null?b.vi:b.v||0; if(d<2.2&&d>-Math.max(3,2.1*vb)){ if(b.lat>li+0.3) hi=Math.min(hi,Math.max(li,b.lat-1)); else if(b.lat<li-0.3) lo=Math.max(lo,Math.min(li,b.lat+1)); } if(d>0.3&&d<18){ const dl=Math.abs(b.lat-li); if(dl<0.95) w=Math.min(w,follow(d,v[i],vb,S0+v[i]*0.12)*(1-sstep(0.6,0.95,dl))); } continue; }   /* (never across in front of one who still races; and behind the winner while he does his trick) */
        let d=ahead(i,j,L); if(d>30||d<-8) continue; const lj=over(i,j), dl=Math.abs(lj-li), first=rk[j]<rk[i]||rk[j]===rk[i]&&j<i;
        if(level(d,v[i],v[j])){ const l=lj+vl[j]*0.2, z=hon[j]&&v[j]<1.6?1.9:p===1?1.1:1.0; if(dl>0.5&&d<4&&d>-4&&!hon[i]&&!hon[j]&&(li-lj)*R.sd*(fl[j]-fl[i])<0){ const f=fl[i]; fl[i]=fl[j]; fl[j]=f; }   /* (each on the other's line: they swap lines, not places) */
           if(sideOf(i,j)<0) hi=Math.min(hi,l-z); else lo=Math.max(lo,l+z); }   /* (level with him, now or soon: he stays on his side of him) */
        else if(q===1&&p===1&&d<=-2.4&&v[j]>v[i]+1&&-d/(v[j]-v[i])<2.5&&dl>0.5){ if(lat[j]>li) hi=Math.min(hi,Math.max(li,lat[j]-1)); else lo=Math.max(lo,Math.min(li,lat[j]+1)); }   /* (a faster one right behind him) */
        if(hon[j]&&!hon[i]&&v[j]<1.6&&dl>1.0) continue;   /* (number 31: the winner stands at the side: past him) */
        if(pr[i]===j&&pp[i]===2||pr[j]===i&&pp[j]===2) continue;   /* (the two who ride side by side) */
        if(d<-1.3||d<1.3&&!first) continue; if(d<0.05) d=0.05;   /* (level: the one who was home first goes first) */
        const s1=S0+v[i]*T, wl=1-sstep(0.55,0.95,dl), a1=fl[j]===fl[i]||hon[j]!==hon[i]?d>=2.3?Math.max(-6,follow(d,v[i],v[j],s1))*sstep(0.2,1.3,u[i]):v[i]<v[j]*0.7?0:-clamp((s1-d)*0.7,0,2.3)*sstep(0.3,2.2,u[i]):d<2.3&&v[i]>6?-clamp((2.3-d)*0.6,0,0.9)*sstep(1,3,u[i]):9;   /* (beside him: they will share one line soon, he lets him in, gently; two files: not wheel to wheel) */
        if(wl>0) w=Math.min(w,wl>0.999?follow(d,v[i],v[j],s1):follow(d,v[i],v[j],s1)*wl+Math.min(a1,1)*(1-wl)); else if(a1<8) w=Math.min(w,a1); }
      if(pp[i]&&p===1) w=Math.min(w,pairStep(i,rs,h,s)); if(pp[i]===2) tl=lat[pr[i]]+ps[i]*1.18;
      w=clamp(w,-6.6,3); if(!park&&v[i]<VMIN+0.1&&w<0) w=0; const ja=w<a[i]?30:14; a[i]+=clamp((w-a[i])*Math.min(1,h/0.10),-ja*h*2,ja*h*2); if(r.air&&p===1&&was[i]&&w>=0) a[i]=0;
      const v1=Math.max(park?0:Math.min(v[i],VMIN),v[i]+a[i]*h), dx=(v[i]+v1)*0.5*h; v[i]=v1; if(p===1){ const kq=C.k[Math.floor(s/R.ds)%R.n]; X[i]+=dx/Math.max(0.6,1-kq*li); } else m[i]+=dx;   /* (his own line is shorter inside a bend) */
      /* across */
      if(u[i]<0.25&&p===1&&!hon[i]) tl=li; tl=clamp(tl,Math.min(lo,hi),Math.max(lo,hi)); if(p===2) tl=clamp(tl,-1.55,1.55); { const e=tl-lat[i], mx=Math.min(2.5,0.3*v[i]), vd=Math.sign(e)*Math.min(mx,Math.abs(e)/0.5,Math.sqrt(2*amL*0.8*Math.abs(e))), ac=clamp((vd-vl[i])/0.12,-amL,amL); vl[i]+=ac*h; lat[i]+=vl[i]*h; r.exAl=ac; }
      if(p===1){ const hw=C.hw[Math.floor(s/R.ds)%R.n]-0.55; if(lat[i]>hw){ lat[i]=hw; if(vl[i]>0) vl[i]=0; } else if(lat[i]<-hw){ lat[i]=-hw; if(vl[i]<0) vl[i]=0; }
        if(W&&X[i]>=Xe[i]&&!r.air){ ph[i]=2; m[i]=X[i]-Xe[i]; lat[i]-=lat0(); pp[i]=0; pr[i]=-1; if(fl[i]>1) fl[i]=1; }   /* he turns off */
        else if(!W&&u[i]>14&&unseen(r)) out(i,r); }
      else { if(m[i]>6&&Math.abs(lat[i])>1.6) lat[i]+=clamp(Math.sign(lat[i])*1.6-lat[i],-1.5*h,1.5*h); if(m[i]>=W.hide) out(i,r); }
      gest(i,r,h,s); } }
  const lat0=()=>W.sd*(R.C.hw[Math.floor(W.p.s/R.ds)%R.n]-EDGE);
  /* (a course without a way out: nobody is taken off the track while a lens can see him) */
  function unseen(r){ const c=V.cam, p=r.pos; if(!c||!p) return false; const e=c.matrixWorldInverse.elements, z=-(e[2]*p.x+e[6]*p.y+e[10]*p.z+e[14]); if(z<-3) return true; const x=Math.abs(e[0]*p.x+e[4]*p.y+e[8]*p.z+e[12]), t=Math.tan(c.fov*PI/360)*c.aspect; return x>t*Math.max(0,z)*1.25+4; }

  /* ---------------- two who fought to the line: the one behind comes up beside the other, one of them reaches over, then he falls in behind again ---------------- */
  function alone(i,j){ for(let q=0;q<MAXN;q++) if(q!==i&&q!==j&&ph[q]===1&&Math.abs(X[q]-X[i])<5.5) return false; return true; }   /* (nobody else near them) */
  function pairStep(i,rs,h,s){ const j=pr[i]; if(j<0||ph[j]!==1){ if(j>=0) wf[j]=0; pp[i]=0; pr[i]=-1; return 9; } let d=X[j]-X[i]; pt[i]+=h; const room=W?Xe[i]-X[i]:99, calm=R.CA[Math.floor(s/R.ds)%R.n];
    if(pp[i]===1){ if(room<26||pt[i]>9||u[i]>14){ wf[j]=0; pp[i]=0; pr[i]=-1; return 9; } wf[j]=u[j]>1.5&&d>-1&&d<26?1:0; if(d>0&&d<14&&u[i]>2&&v[i]<10.5&&v[j]<10.5&&a[i]>-2.2&&a[j]>-2.2&&fly[i]<0&&fly[j]<0&&!rs[i].air&&alone(i,j)){ pp[i]=2; pt[i]=0; ps[i]=sideOf(i,j); } return 9; }
    if(pp[i]===2){ if(room<18||pt[i]>8||d<-1.2){ wf[j]=0; pp[i]=3; pt[i]=0; return -1.5; } if(d<0.9&&Math.abs(lat[i]-lat[j])>0.9&&!gk[i]&&!gk[j]){ const q=lat[i]>lat[j]?i:j, z=q===i?j:i; if(calm>2.5&&pt[i]<6){ gStart(q,6,1.9); gStart(z,4,1.9); gs[z]=1; pt[i]=6; } } const lim=Math.abs(lat[i]-lat[j])>0.92?0.15:2.7; return clamp((v[j]+clamp((d-lim)*1.1,-1.4,1.9)-v[i])*3,-3,2.6); }   /* (the one on the right has his left hand free) */
    if(pt[i]>1.6){ pp[i]=0; pr[i]=-1; } return 9; }

  /* ================ HIS HANDS AND HIS HEAD: what he does and when (r3d-rider-pose.js gesture() draws it): 1 a wave to the stands, 2 a fist, 3 the arm shaken out, 4 a look back over his shoulder, 5 he hangs his head, 6 a hand over to the man beside him,
     7 the left hand rests on his thigh. Only on a calm piece of road (no jump's face, no brakes, no turn), never everybody at once, seeded by race and rider ================ */
  const gk=U1(), ge=F8(), gt=F8(), gd=F8(), gn=F8(), gs=F8(), gc=U1(), sd32=new Uint32Array(MAXN), GS=[]; for(let i=0;i<MAXN;i++) GS.push({k:0,e:0,t:0,s:1,rx:0,hon:0});
  const rnd=i=>{ let t=sd32[i]=(sd32[i]+0x6D2B79F5)>>>0; let x=Math.imul(t^(t>>>15),t|1); x^=x+Math.imul(x^(x>>>7),x|61); return ((x^(x>>>14))>>>0)/4294967296; };
  function gestNew(i,r){ sd32[i]=(hash(r.seat+"|hands")*4294967295)>>>0; gk[i]=0; ge[i]=0; gc[i]=0; gn[i]=hon[i]?0.4:1.7+2.0*rnd(i); GS[i].rx=0;
    /* did he lose a place in his last seconds? and is there a man he fought with to the line? */
    const now1=r.cr!=null?r.cr:0; let b=now1; if(hT>=6) for(let q=1;q<=Math.min(hT,10);q++) b=Math.min(b,H[(hK-q+hN)%hN][i]); sad[i]=!hon[i]&&(dn[i]||b<now1&&rk[i]>0&&rk[i]<14)?1:0;
    if(!hon[i]&&rk[i]>0){ const rs=V.rs; for(let j=0;j<Math.min(rs.length,MAXN);j++) if(j!==i&&ph[j]===1&&!hon[j]&&rk[j]===rk[i]-1&&ft[i]-ft[j]<1500&&!pp[j]&&hash(r.seat+"|pair")<0.7){ pr[i]=j; pp[i]=1; pt[i]=0; break; } } }
  function gStart(i,k,d){ gk[i]=k; gt[i]=0; gd[i]=d; gs[i]=rnd(i)<0.5?-1:1; gc[i]++; }
  function gest(i,r,h,s){
    const p=ph[i]; if(p===3) return; const calm=p===2?20:R.CA[Math.floor(s/R.ds)%R.n], ok=!r.air&&calm>0.5&&a[i]>-3.2&&Math.abs(r.lean||0)<0.42&&v[i]>1.6;
    { const g=GS[i], t=u[i]>0.7||hon[i]?1:0; g.rx+=clamp(t-g.rx,-h/0.8,h/0.9); }
    r.exS=hon[i]?0.9:p===2?0:u[i]<0.9?0.45:(r.air||calm<1?0.72:0);
    if(hon[i]&&JO()){ const c=HC; c.t=u[i]; c.calm=r.air?0:p===2?9:calm/Math.max(2,v[i]); c.lean=Math.abs(r.lean||0); c.air=!!r.air; { const F=o.fin(), tm=o.tm(); c.ta=F.tl!=null&&tm&&tm.flag!=null?u[i]-(F.tl-tm.flag)/1000:9; } c.u=u[i]; c.v=v[i]; c.park=JO().holding()&&JO().at-X[i]<v[i]*2.3+4; JO().tick(h,c); r.exS=JO().holding()?0:r.air||calm<1?0.8:JO().stand; return; }   /* number 31: the winner's own way */
    if(gk[i]){ gt[i]+=h; if(!ok&&!(gk[i]===6&&!r.air&&a[i]>-3.2)&&gt[i]<gd[i]-0.4) gd[i]=gt[i]+0.4; const on=gt[i]<gd[i]-0.4; ge[i]=clamp(ge[i]+(on?h/0.42:-h/0.4),0,1); if(!on&&ge[i]<=0){ gk[i]=0; gn[i]=u[i]+(hon[i]?0.5+0.9*rnd(i):0.6+2.4*rnd(i)); } return; }
    if(!ok||u[i]<gn[i]||calm<Math.min(7,v[i]*0.9)) return; let act=0, all=0; for(let j=0;j<MAXN;j++) if(ph[j]===1||ph[j]===2){ all++; if(gk[j]&&gk[j]!==7) act++; } const q=rnd(i);
    if(pp[i]&&u[i]<9) return;
    if(act>Math.max(1,all*0.6)){ gn[i]=u[i]+0.4+0.6*q; return; }
    const g=homeAct(rk[i],q,rnd(i),gc[i],!!sad[i]); if(g) gStart(i,g[0],g[1]*(0.9+0.3*rnd(i))); else { gc[i]++; gn[i]=u[i]+2.5+3*rnd(i); } }   /* (number 31: waving is rare; it was a fist from every man on the podium and a wave from one in three) */
  const HC={fin:false,t:0,calm:0,lean:0,air:false,ta:-1,tj:0,X:0,wheel:false,u:0,v:0,park:false};

  /* ---------------- his frame on the way out (the start path's kind: race3d.js rider() rides on r.fr with r.onStart), and the dirt under a wheel off metres from him ---------------- */
  function put(i,r){ const f=clamp(m[i]*2,0,W.n-1.001), j=Math.floor(f), q=f-j, fr=r.fr||(r.fr={}), th=W.t[j]+(W.t[j+1]-W.t[j])*q, x=W.x[j]+(W.x[j+1]-W.x[j])*q, z=W.z[j]+(W.z[j+1]-W.z[j])*q, y=W.y[j]+(W.y[j+1]-W.y[j])*q;
    if(r.ex!==2){ const g1=r.gF, g2=r.gR; r.ex=2; r.exF=r.exB=0; if(r.init&&g1!=null&&g2!=null){ r.exF=clamp(g1-ground(r,BIKE.WB/2),-0.5,0.5); r.exB=clamp(g2-ground(r,-BIKE.WB/2),-0.5,0.5); } const c=Math.cos(r.th||th), n=Math.sin(r.th||th), d=v[i]*Math.max(0,DT); if(r.pos){ const ox=r.pos.x+c*d-(x-Math.sin(th)*lat[i]), oz=r.pos.z+n*d-(z+Math.cos(th)*lat[i]); if(ox*ox+oz*oz<6) r.seam={x:ox,z:oz,h:clamp(wrapPi((r.th||th)-th-(r.psi||0)),-0.5,0.5),T:0.3}; } }
    fr.x=x; fr.z=z; fr.th=th; fr.k=W.k[j]; fr.hw=2.2; fr.y=y; fr.tag=""; fr.sand=0; r.onStart=true; r.Dp=r.D; r.D=DL[i]+Xe[i]; r.P=r.D; r.s=W.p.s; r.latP=r.lat; r.lat=lat[i]; r.latT=lat[i]; r.vl=r.vlD=vl[i]; r.al=r.exAl||0; r.czone=0; r.exL=lat[i]; }
  function ground(r,off){ const q=(off>0?r.exF:r.exB)||0; return q?dirt(r,off)+q*(1-sstep(0,2.2,m[r.k])):dirt(r,off); }   /* (q: what the tyre stood on a frame ago against this: it fades out, no step) */
  function dirt(r,off){ const i=r.k, e=m[i]+off; if(e<0) return Co().ground(R.C,Co().wrap(R.C,W.p.s+e),lat0()+lat[i]); const f=Math.min(e*2,W.n-1.001), j=Math.floor(f), g=W.y[j]+(W.y[j+1]-W.y[j])*(f-j); if(e>2.5) return g; const c=Co().ground(R.C,Co().wrap(R.C,W.p.s+e),lat0()+lat[i]); return c+(g-c)*sstep(0,2.5,e); }

  /* what the pose, the hands and the engine read */
  function state(i,r,st){ const p=ph[i]; if(!p||p===3){ st.home=0; st.ges=null; return; } st.home=1; st.toOK=false; const g=GS[i]; g.k=gk[i]; g.e=ge[i]; g.t=gt[i]; g.s=gs[i]; g.hon=hon[i]; st.ges=st.trk?null:g; }

  const api={place:null,on:false,st:i=>ph[i],u:i=>u[i],m:i=>m[i],next:()=>nx};
  return {api,reset,take,drop,step,put,ground,state,get on(){ return nOn>0; },
    left:()=>{ let c=0; const N=Math.min(V.rs.length,MAXN); for(let i=0;i<N;i++) if(ph[i]===1||ph[i]===2) c++; return c; }, honour:i=>!!hon[i]&&ph[i]>0,play:(i,k,d)=>gStart(i,k,d||3),
    info:()=>({place:W?{kind:W.p.kind,D:+W.D.toFixed(1),side:W.sd,L:W.L,gate:W.gate,hide:W.hide}:null,on:nOn,next:nx,men:Array.from({length:Math.min(V.rs.length,MAXN)},(_,i)=>ph[i]?{i,st:ph[i],u:+u[i].toFixed(2),X:+X[i].toFixed(1),m:+m[i].toFixed(1),v:+v[i].toFixed(2),a:+a[i].toFixed(2),lat:+lat[i].toFixed(2),g:gk[i],e:+ge[i].toFixed(2),fly:fly[i],hon:hon[i],sad:sad[i],pr:pr[i],pp:pp[i],fl:fl[i],rk:rk[i],v0:+v0[i].toFixed(1)}:null).filter(Boolean)})}; }
