/* MOTOCROSS WAR 3D - JUMPS THAT OBEY PHYSICS (the CEO, 2026-12-25: "the riders going over the jumps looks ridiculous ... it should follow physics... should look natural like in real life").
   THE VIEW'S OWN COURSE, made right once, when it is built (race3d.js courseOf): before the ground's mesh, so that what is seen, what is ridden and what is flown are the same dirt. The race itself never reads it: places, times, results and
   saved races stay the model's; every lip, touch, corner and the finish line keep their moment.
   WHAT WAS WRONG: a bike flies the way the ramp points. The stadium's jumps were boxes: a ramp two metres long that ends at 40 degrees, a flat top, the next box five metres on; the riders came at 48 km/h, ran up the wall and left it at 10 to
   16 degrees, box after box, the nose thrown up and down. Outdoors they rolled over the rounded top and hopped off its far side.
   WHAT IS DONE:
     1. TWO SMALL ONES BECOME ONE BIG ONE (merge): where two jumps follow each other and the speed would have to fly them flat, the riders take them in one flight, as in a real rhythm lane.
     2. THE RAMP HAS THE FLIGHT'S ANGLE (ramp): speed, gap and gravity give the one angle at which a bike gets from this lip to that landing; the face is a smooth curve that ends in exactly that angle (longer, or lower, never a wall).
     3. OUTDOORS (measured ground, never changed): he leaves the face where it points along his flight, before the top, not on it (lift).
     4. THE STRAIGHTS (his order of the same evening: "Riders should speed up on straight aways"): straights(), see there.
   shapeCourse(C, p) -> C: p = the race's own lap time (s): the picture runs C.Tlap / p times as fast as the course was laid out for, so that is the speed the flights are made for. flightOf(C, A, lat, v, target, pop): one flight. */
import {clamp,sstep} from "./r3d-util.js";
const G=9.81, GL=typeof window!=="undefined"?window:globalThis, Co=()=>GL.MXWar.Course;

/* ---------------- one flight: from the lip of A to the landing `target` metres on, at about v m/s (as drawn), `pop` = a little steeper (+) or flatter (-) than the ramp gives. The rider picks the speed the jump asks for (within 10 %) and works the
   lip with his legs (within about 5 degrees); after that gravity has it: {d: where it comes down, tan, v, ya} ---------------- */
export function flightOf(C,A,lat,v,target,pop,vlo,vhi){
  const K=Co(), g=u=>K.ground(C,A.a+u,lat), ya=g(0), m=A.tan, dy=g(target)-ya; let tn=m+(pop||0), den=2*(target*tn-dy), vF=den>0.05?Math.sqrt(G*target*target/den):v*1.1; vF=clamp(vF,v*(vlo||0.90),v*(vhi||1.12));
  tn=clamp(dy/target+G*target/(2*vF*vF),m-0.11,m+0.10); const ed=A.edge>1?Math.min(A.edge,target-0.1):target-1.4; for(let x=1;x<ed;x+=0.5){ const q=(g(x)+0.10-ya)/x+G*x/(2*vF*vF); if(q>tn&&q<m+0.22) tn=q; } if(A.edge>1&&target>A.edge-0.3){ const q=(g(ed)+0.05-ya)/ed+G*ed/(2*vF*vF); if(q>tn&&q<m+0.22) tn=q; }   /* (over whatever stands between, and over the landing's own top) */
  let x=Math.max(1.4,target*0.55); const e=target*1.7+8; while(x<e&&ya+x*tn-G*x*x/(2*vF*vF)>g(x)) x+=0.1; return {d:x,tan:tn,v:vF,ya:ya}; }

export function shapeCourse(c,p){
  const K=Co(), L=c.L, ds=c.ds, N=c.N, F=c.F, g=s=>K.ground(c,s,0), rate=p>0?clamp(c.Tlap/p,0.75,1.6):1, tt=s=>s<L?K.tAt(c,s):c.Tlap+K.tAt(c,s-L), ix=s=>((Math.round(s/ds)%N)+N)%N; c.rate=rate; if(!c.arcs||!c.arcs.length) return c;
  let A=c.arcs.slice().sort((x,y)=>x.a-y.a); const real=!!A[0].real;
  /* the angle (its tangent) a bike has to leave a at to come down on b, in the time the race gives it */
  const need=(a,b)=>{ const d=b-a, v=d/Math.max(0.05,(tt(b)-tt(a))/rate); return {t:(g(b)-g(a))/d+G*d/(2*v*v),v:v}; }, turn=(a,b)=>{ let d=K.frame(c,K.wrap(c,b),{}).th-K.frame(c,K.wrap(c,a),{}).th; while(d>Math.PI) d-=2*Math.PI; while(d<-Math.PI) d+=2*Math.PI; return Math.abs(d); };
  if(!real){
    /* 1. which jumps are taken in one flight: over the whole lap the set of flights that asks least of nature: none too flat for its speed, none steeper than a ramp can be, room to land and to gather himself between two of them */
    const n=A.length, gap=k=>A[k+1]?A[k+1].a-A[k].b:99, cf=(t,d)=>Math.max(0,0.34-t)*3+Math.max(0,t-0.70)*5+(d<7?0.25:0), best=new Array(n+1).fill(1e9), pick=new Array(n).fill(1); best[n]=0;
    for(let k=n-1;k>=0;k--) for(let m=1;m<=3&&k+m<=n;m++){ const a=A[k], b=A[k+m-1], d=b.b-a.a; let c; if(m===1) c=cf(need(a.a,a.b).t,d); else { let ok=b.b<=L-1&&d<=33&&turn(a.a,b.b)<0.21; for(let q=k;ok&&q<k+m-1;q++) ok=gap(q)<8.5; if(!ok) continue; const w=need(a.a,b.b); if(!(w.t>0.28&&w.t<0.80)) continue; c=cf(w.t,d)+0.10*(m-1); }
        const g2=k+m<n?Math.max(0,5.2-gap(k+m-1))*0.28:0, tot=c+g2+best[k+m]; if(tot<best[k]-1e-9){ best[k]=tot; pick[k]=m; } }
    const out=[]; for(let k=0;k<n;k+=pick[k]){ const m=pick[k], a=A[k], b=A[k+m-1]; if(m===1){ out.push(a); continue; } const d=b.b-a.a; out.push({a:a.a,b:b.b,kind:d>=20?"triple":"double",vx:d/(tt(b.b)-tt(a.a)),tan:need(a.a,b.b).t,two:m}); } A=out;
    /* 2. the ramps: a smooth curve from the flat (slope 0) to the flight's own angle at the lip, as high as it was where that makes no hump, else lower, and the rest of the jump with it (never a bridge: its deck stays where it is) */
    const at=k=>F[((k%N)+N)%N], put=(k,y)=>{ F[((k%N)+N)%N]=y; }, base=k=>c.y[((k%N)+N)%N];
    /* (the landings first: a slope that lies along the end of the flight, up to 4 m longer where the ground behind it is free) */
    for(const q of A){ const ib=Math.round(q.b/ds); let e=ib, f=ib, n=0; while(n++<16/ds&&at(e-1)>at(e)+1e-4) e--; n=0; while(n++<16/ds&&at(f+1)<at(f)-1e-4) f++; q.edge=e*ds-q.a; const Hc=at(e), Le=(f-e)*ds; if(!(Hc>0.3)||Le<1||Math.abs(base(e)-base(f))>0.25||Math.abs(base(e)-base(ib))>0.1) continue; let fr=0; while(fr<9/ds&&at(f+1+fr)<0.03&&Math.abs(base(f+1+fr)-base(f))<0.25) fr++;
      const w=need(q.a,q.b), tl=Math.abs(w.t-G*(q.b-q.a)/(w.v*w.v)), ts=clamp(tl-0.05,0.30,0.62), Ln=clamp(1.5*Hc/ts,Le,Le+Math.min(4,fr*ds*0.45)); const m=Math.round(Ln/ds); if(m>f-e) for(let k=0;k<=m;k++) put(e+k,Hc*(1-sstep(0,1,k/m)));
      let b=q.b, bh=1e9; for(let u=0.4;u<Math.max(1,m*ds*0.72);u+=0.2){ const x=e*ds+u, wx=need(q.a,x), sl=(g(x+0.3)-g(x-0.3))/0.6, h=Math.abs(sl-(wx.t-G*(x-q.a)/(wx.v*wx.v)))+Math.max(0,0.8-u)*0.1; if(h<bh-0.003){ bh=h; b=x; } } if(b<L-1||q.b>=L) q.b=b; }
    for(const q of A){ const il=Math.round(q.a/ds), H0=at(il); { const o=q.a; q.a=il*ds; q.edge+=o-q.a; } if(!(H0>0.15)) continue; const bridge=Math.abs(base(il+1)-base(il))>0.12||Math.abs(base(il+3)-base(il))>0.2; let j=il; const far=(H0>2?14:10)/ds; while(il-j<far&&at(j-1)<at(j)-1e-4) j--; const s0=j; while(il-j<far&&at(j-1)<0.05&&Math.abs(base(j-1)-base(il))<0.25) j--; const room=Math.max(1.8,(il-j)*ds-0.4);
      let own=il; if(!bridge){ let last=1e9; for(let k=il+1;k<il+40/ds;k++){ const y=at(k); if(y>last+1e-3&&last<0.6*H0) break; last=Math.min(last,y); own=k; if(y<=0.02) break; } }   /* (own: how far this jump's own dirt goes: it is lowered with its lip) */
      const v=need(q.a,q.b).v, d=q.b-q.a, ib=Math.round(q.b/ds), yb0=g(q.b); let H=H0, m=0.3, Lr=2; const hh=(x,H)=>{ const k=il+Math.round(x/ds); return k<=own?base(k)+at(k)*H/H0:g(q.a+x); }; const slope=(t,H,m,Lr)=>H/Lr*6*t*(1-t)+m*(3*t*t-2*t);
      for(let it=0;it<4;it++){ const yb=ib<=own?base(ib)+at(ib)*H/H0:yb0; m=(yb-(base(il)+H))/d+G*d/(2*v*v); for(let x=1;x<=q.edge+0.01;x+=0.5) m=Math.max(m,(hh(x,H)+0.06-(base(il)+H))/x+G*x/(2*v*v)); m=clamp(m,0.12,0.82); Lr=clamp(2.05*H/m,1.8,room); if(!bridge) for(H=H0;H>0.12;H-=0.02){ let hump=0; for(let t=0.3;t<1;t+=0.05) hump=Math.max(hump,slope(t,H,m,Lr)-m); if(hump<0.03) break; } }
      const n=Math.max(3,Math.round(Lr/ds)); Lr=n*ds; for(let k=Math.min(s0,il-n);k<=il;k++){ const t=1-(il-k)/n; put(k,t<=0?0:Math.max(0,H*(3*t*t-2*t*t*t)+m*Lr*(t*t*t-t*t))); } const f=H/H0;
      if(f<0.995&&!bridge) for(let k=il+1;k<=own;k++) put(k,at(k)*f); q.ramp=+Lr.toFixed(1); }
  } else {
    /* 3. measured ground: he leaves where the face points along his flight, up to 6 m before the top */
    for(const q of A){ const sl=s=>(g(s+0.3)-g(s-0.3))/0.6; let best=null, ms=-9, mu=q.a; for(let s=q.a+0.6;s>=q.a-6;s-=0.1){ const m=sl(s), w=need(s,q.b); if(m>ms){ ms=m; mu=s; } if(m>=w.t-0.005){ let ok=true; for(let x=0.6;x<Math.min(7,q.b-s-1.5);x+=0.4) if(g(s)+x*m-G*x*x/(2*w.v*w.v)<g(s+x)-0.04){ ok=false; break; } if(ok){ best=s; break; } } if(s<q.a-1.5&&m<ms-0.2) break; }
      const s0=best!=null?best:need(mu,q.b).t<ms+0.35?mu:null; if(s0!=null&&s0<q.b-3){ q.a=s0; q.lift=1; } }
  }
  /* the flights as they are now: one speed from the lip to the touch, in the time the race gives them */
  for(const q of A){ const d=q.b-q.a, T=tt(q.b)-tt(q.a), v=d/T, i0=Math.round(q.a/ds), i1=Math.round(q.b/ds); q.vx=v; q.ya=g(q.a); q.yb=g(K.wrap(c,q.b)); const w=need(q.a,q.b); q.need=w.t; if(!real) q.tan=clamp(w.t,0.10,0.82); else q.tan=clamp((g(q.a+0.05)-g(q.a-0.55))/0.6,w.t-0.16,w.t+0.10); q.land=w.t-G*d/(w.v*w.v); q.peak=q.ya+w.v*w.v*q.tan*Math.abs(q.tan)/(2*G); q.jl=null;
    if(q.two||q.lift){ const t0=c.t[Math.min(N,i0)], t1=i1<=N?c.t[i1]:null; for(let i=i0;i<=i1;i++){ c.fix[i%N]=v; c.v[i%N]=v; if(t1!=null&&i>i0&&i<i1) c.t[i]=t0+(t1-t0)*(i-i0)/(i1-i0); } } }
  c.arcs=A; return c; }

/* ---------------- 4. THE STRAIGHTS (the CEO, 2026-12-25: "Riders should speed up on straight aways and adjust their speed to the track and to each jump"): course.js holds every rider at one top speed (87 km/h outdoors, 73 in a stadium): he was
   there 40 m out of the corner and then sat at it, for 100 m and more. Every such straight is ridden again: he keeps pulling all the way down it, gently at first and to a higher top speed, and brakes later, IN THE SAME TIME: the corner before, the
   corner after, the jumps, the whoops, the finish line and the start's joint keep their moment and their speed ---------------- */
export function straights(c){
  const K=Co(), N=c.N, ds=c.ds, v=c.v, vm=c.vmax, fx=c.fix, t=c.t; if(!v||!vm||!fx||!t) return; let top=0; for(let i=0;i<N;i++) if(!fx[i]&&v[i]>top) top=v[i]; const cap=top*0.985, hard=c.kind==="stadium"?25:32, an=new Uint8Array(N+1); an[0]=an[N]=1;
  const mark=x=>{ an[Math.round(K.wrap(c,x)/ds)%N]=1; }; if(c.join!=null) mark(c.join); (c.feats||[]).forEach(f=>{ if(f.k==="whoops"){ mark(f.from); mark(f.to); } }); let done=0;
  for(let a=0;a<N;a++){ if(fx[a]||v[a]<cap) continue; let b=a; while(b+1<N&&!fx[b+1]&&v[b+1]>=cap&&!an[b+1]) b++;
    if((b-a)*ds>=7){ let i0=a, i1=b; while(i0>0&&!an[i0]&&!fx[i0-1]&&v[i0-1]<=v[i0]+1e-6) i0--; while(i1<N&&!an[i1]&&!fx[(i1+1)%N]&&v[(i1+1)%N]<=v[i1%N]+1e-6) i1++;
      const n=i1-i0, T0=t[i1]-t[i0], u=new Float64Array(n+1), vE=v[i1%N], lim=k=>{ const q=vm[(i0+k)%N]; return q>=cap?hard:q; };
      const run=A=>{ u[0]=v[i0]; for(let k=1;k<=n;k++){ const w=u[k-1], ac=A*(1-(w/(hard*1.1))*(w/(hard*1.1))); u[k]=Math.min(Math.sqrt(w*w+2*Math.max(0,ac)*ds),Math.max(lim(k),v[(i0+k)%N])); } u[n]=Math.min(u[n],vE); for(let k=n-1;k>0;k--) u[k]=Math.min(u[k],Math.sqrt(u[k+1]*u[k+1]+2*8.2*ds)); let T=0; for(let k=0;k<n;k++) T+=ds/((u[k]+u[k+1])/2); return T; };
      if(n>8){ let lo=0.2, hi=10; if(run(hi)<T0&&run(lo)>T0){ for(let q=0;q<26;q++){ const m=(lo+hi)/2; if(run(m)>T0) lo=m; else hi=m; } const f=T0/run(hi); let x=t[i0]; const te=t[i1]; for(let k=1;k<=n;k++){ x+=f*ds/((u[k-1]+u[k])/2); if(i0+k<N) v[i0+k]=u[k]; t[i0+k]=k===n?te:x; } done++; } } a=Math.max(a,i1); }
    else a=b; }
  c.straights=done; }
