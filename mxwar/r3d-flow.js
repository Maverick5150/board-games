/* MOTOCROSS WAR 3D - THE MOTION THAT IS SEEN (the CEO, 2026-12-27: "physics is the #1 important thing in this game. Physics and motion. The natural flow of things.")
   VIEW ONLY: nothing here changes a place, a time, a fall or a result; it changes only the way a bike is drawn going from one place to the next.
   What one whole lap at 60 pictures a second on ten tracks showed (every rider, every picture):
     - A FLIGHT LEFT THE LIP AT AN ANGLE: the line through the air was laid from the lip straight to the landing, wherever the bike was pointing. In a bend, or when the line
       to the landing moved across the track, the bike turned 15 to 43 degrees in one picture as its wheels left the lip (the worst 8 in 100 take-offs turned more than 14
       degrees), then its nose swung after it in the air. Now the way through the air starts EXACTLY where and how the bike is going on the lip (the same place, the same
       direction, the same speed) and bends only as much as it must to come down where the line asks: one even, gentle curve, and at the landing the bike rides on the
       way it came down (no snap back to the line).
     - (N1, 20:40) the way is the way of the WEIGHT of man and bike, r.e0 beside the tyres at the lip and r.e1 at the touch (r3d-lean.js lipLean, called before): the tyres stand f.g beside it, which goes evenly from the one to the other.
     - THE SPEED ALONG THE TRACK JUMPED: where a rider is drawn is the model's distance less the setback (the room he leaves the man ahead), and the setback braked and let go at
       once (nothing to 5 or 7 m/s^2 in one picture) and caught up at 5 m/s^2 on top of his schedule's own pull out of a turn (12 m/s^2 drawn, Anaheim). Now its pull and brake are
       eased in and out, and catching up uses only what the engine has left (sbStep).
     - A FLIGHT CHANGED SPEED AT THE LIP AND IN THE AIR: it was laid at its own speed, not the one he had (19% slower than he came, Budds Creek), and a rider who had come in a little
       ahead of his place was stopped dead in the air at 2.2 m (15 to 13 m/s in one picture). The flight is now laid at the speed he has on the lip (lipV), and in the air and coming out of
       it he is let be ahead of his place (up to 9 m) until he is back on the dirt, where he hands it back braking, eased like any other (race3d.js: the floors of the setback).
     - A SCRUB WAS THROWN THE WRONG WAY: its side was the rider's own chance, whatever the turn; half of the scrubs and whips off a lip in a bend laid the bike over against the turn (a 60 degree
       swing of the lean in 0.3 s, Budds Creek). A bike that leans into a turn on the lip now scrubs on into it (r3d-air.js airPick: the side only; what kind, how much and when are as they were).
   fly(r, C, K, s0, l0, s1, l1): at the lip (s0, l0 across) to the landing (s1, l1). on(r, C, K, fr, s): how far across he is at s in the air (null: the flight is over); r.fl.lw = how far across his weight is, r.fl.th: which way he goes at the touch.
   sbStep(r, sbv, want, lo, hi, dt, inside): the setback's speed this picture (want: what the plan asks of it; lo, hi: its old limits, m/s^2); sbDone(r, sbv) once the plan is through.
   lipV(r, v0): the speed a flight is laid at (v0: the course's own). No allocation per picture.
   cornerGrip(c): once, when a course is made (race3d.js shapeOf): the turns of the lap's own speed plan ridden at what the dirt holds (see there). */
const FA={}, FB={};
function clamp(x,a,b){ return x<a?a:x>b?b:x; }

/* the way through the air: Q(w) = P0 + V w + E w^2 (w 0..1), V along the way he leaves the lip, E what is left to reach the landing (square to V: one even bend) */
export function fly(r,C,K,s0,l0,s1,l1){
  const S=K.wrap(C,s1-s0); if(!(S>2&&S<70)) return r.fl=null;
  const a=K.frame(C,s0,FA), ax=a.x, az=a.z, at=a.th, ak=a.k||0, b=K.frame(C,s1,FB);
  const e0=r.e0||0, e1=r.e1||0, x0=ax-Math.sin(at)*(l0+e0), z0=az+Math.cos(at)*(l0+e0), x1=b.x-Math.sin(b.th)*(l1+e1), z1=b.z+Math.cos(b.th)*(l1+e1);
  const vf=Math.max(2,(r.vi!=null?r.vi:(r.v||0))*(1-ak*l0)), ps=Math.atan2(r.vlD!=null?r.vlD:(r.vl||0),vf), h=at+ps, dx=Math.cos(h), dz=Math.sin(h);   /* where the bike is going on the lip, as drawn */
  const cx=x1-x0, cz=z1-z0, L=Math.max(cx*dx+cz*dz,0.5*Math.hypot(cx,cz));
  return r.fl={x0:x0,z0:z0,vx:dx*L,vz:dz*L,ex:cx-dx*L,ez:cz-dz*L,s0:s0,S:S,l0:l0,l1:l1,w:0,t:0,e0:e0,e1:e1,g:e0,lw:l0+e0,th:Math.atan2(2*cz-dz*L,2*cx-dx*L)}; }

/* where the way crosses the line square to the track at s: (Q(w) - F).t = 0, a quadratic in w; the root next to the one of last picture */
export function on(r,C,K,fr,s){ const f=r.fl, u=K.wrap(C,s-f.s0+2)-2; if(u<-0.5||u>f.S) return null;
  const st=Math.sin(fr.th), ct=Math.cos(fr.th), px=f.x0-fr.x, pz=f.z0-fr.z, A=f.ex*ct+f.ez*st, B=f.vx*ct+f.vz*st, Cc=px*ct+pz*st, w0=clamp(u/f.S,0,1);
  let w=w0;
  if(Math.abs(A)<1e-9){ if(Math.abs(B)>1e-6) w=-Cc/B; }
  else { const D=B*B-4*A*Cc; if(D>=0){ const q=-0.5*(B+(B>=0?Math.sqrt(D):-Math.sqrt(D))), w1=q/A, w2=Math.abs(q)>1e-12?Cc/q:w1; w=Math.abs(w1-f.w)<=Math.abs(w2-f.w)?w1:w2; } }
  if(!isFinite(w)||Math.abs(w-w0)>0.3) w=w0;
  w=clamp(w,-0.1,1.05); f.w=w;
  const qx=px+f.vx*w+f.ex*w*w, qz=pz+f.vz*w+f.ez*w*w; f.g=f.e0+(f.e1-f.e0)*clamp(w*f.S/Math.max(1,f.S-0.5),0,1); return -qx*st+qz*ct-f.g; }

/* the setback's own pull and brake (sbv: how much slower than his schedule he is drawn, m/s). It used to jump to its limit in one picture (nothing to 5 or 7 m/s^2: a kick) and to let go
   at 5 m/s^2 on top of whatever his schedule pulled (out of a turn 7.5 + 5). Now the change is eased in and out (JRK m/s^3, much quicker when he is already in the bike ahead) and the
   letting go (he is drawn catching up) is only what the engine has left over his schedule's own pull at this speed (7 m/s^2 low down, 3 at 25 m/s, at least LEFT) */
const JRK=70, JIN=600, TAU=0.12, LEFT=0.8;
export function sbStep(r,sbv,want,lo,hi,dt,inside){
  const u=Math.max(0,r.vi!=null?r.vi:(r.v||0)), aS=Math.max(0,r.aSc||0), rel=Math.min(lo,Math.max(LEFT,Math.max(3,7-0.16*u)-aS));
  const rd=clamp(want/TAU,-rel,hi), J=inside>0.05?JIN:JRK, a=r.sbA!=null&&r.sbAt===r.sbv?r.sbA:0, an=a+clamp(rd-a,-J*dt,J*dt);
  const n=sbv+an*dt; r.sbA=an; return n; }
export function sbDone(r,sbv){ r.sbAt=sbv; }

/* a flight is laid at the speed he has on the lip (r.vi, as drawn), within a third of the one the plan would give it */
export function lipV(r,v0){ const v=r.vi; return v>2&&isFinite(v)?clamp(v,0.7*v0,1.3*v0):v0; }   /* (exactly the speed he comes with: no step at the lip; what the flight puts him ahead of his place he hands back on the dirt, race3d.js) */

/* CORNER GRIP. The lap's own speed plan took turns quicker than dirt holds a bike: at Washougal one bend at 2.2 times what the tyres take across (8 m/s^2 on flat dirt, up to 11 in a berm), at Southwick
   500 half metres of turns over it; drawn, every rider went round as if on rails. Now such a turn is ridden at what the dirt holds, a tenth under it for the riders a little wide of the middle: he brakes
   for it before and drives out of it, never harder than the engine (7 m/s^2 low down, 3 at 25 m/s) or the brakes (GDN) give, never more than the grip left over from the turn, and up a hill or down
   one as gravity has it (where the lap already asked more of the bike, it still may, by as much: never worse than it was). What it costs is won back over the stretch around it, the straights before and
   after it all a little quicker, a hundredth here and there; the ends of the stretch, every flight, the line and the start's joint keep their moment and their speed, and inside the stretch the clock
   moves by less than GSH s. A turn right at a lip or a landing keeps what that flight needs (r3d-jumps.js). Every rider rides by the same table: no place, time or fall changes.
   c: the course (c.t / c.v the lap's times and speeds node by node as the course counts, c.rate: how much faster the picture runs) -> the number of turns ridden anew */
const G0=8, G1=11, GB=0.5, GDN=9.2, GTOP=28.5, GSH=0.45, GRUN=[30,45,65,90,120,160,210,270,340], GMG=[0.9,0.95,1,1.08,1.16,1.25];
const eng=v=>Math.max(3,7-0.16*v);   /* (what the engine has at v m/s, as drawn: a 110 kg bike with a 75 kg man on dirt) */
export function cornerGrip(c){
  const N=c.N, ds=c.ds, L=c.L, rt=c.rate||1, r2=rt*rt, A=c.arcs||[], v=c.v, t=c.t, K=c.k, Bk=c.bank, J0=c.join!=null?Math.round(c.join/ds):-1; c.gripped=0; if(!v||!t||!K||!Bk||!(N>40)) return 0;
  const H=new Uint8Array(N); for(const q of A){ const a=Math.round(q.a/ds), b=Math.round(q.b/ds); for(let k=a;k<=b;k++) H[((k%N)+N)%N]=1; }
  let lo=3, hi=N-3; for(const q of A) if(q.a<3||q.b>L-3){ if(q.b>L){ lo=Math.max(lo,Math.round((q.b-L)/ds)+2); hi=Math.min(hi,Math.round(q.a/ds)-2); } else if(q.a<3) lo=Math.max(lo,Math.round(q.b/ds)+2); else hi=Math.min(hi,Math.round(q.a/ds)-2); }   /* (a flight over the line: the stretches stay off it) */
  const Gs=new Float64Array(N), L2=new Float64Array(N), gy=i=>{ i=((i%N)+N)%N; return (c.y?c.y[i]:0)+(c.F?c.F[i]:0); };
  for(let i=0;i<N;i++){ const sl=(gy(i+2)-gy(i-2))/(4*ds), l=G0+(G1-G0)*clamp(Bk[i]/GB,0,1); Gs[i]=9.81*sl/Math.sqrt(1+sl*sl); L2[i]=l*l; }   /* (the hill under him, g sin of its slope; the grip all round, squared) */
  const gv=(i,m)=>{ const k=Math.abs(K[i]); return Math.min(GTOP,k>1e-4?Math.sqrt(Math.sqrt(L2[i])*m/k):99)/rt; }, bad=k=>!H[k]&&v[k]>gv(k,GMG[0])*1.01, off=(k,d)=>{ while(k>0&&k<N&&H[k]) k+=d; return k; };
  const fc=(i,u)=>{ const a=u*u*r2*Math.abs(K[i]); return Math.sqrt(Math.max(0,L2[i]-a*a)); }, upA=(i,u,e,f)=>Math.min(eng(u*rt)+e,fc(i,u)+f)-Gs[i], dnA=(i,u,e,f)=>Math.min(GDN+e,fc(i,u)+f)+Gs[i];   /* (m/s^2 as drawn he may gain or lose along the track at node i at u, as the course counts; e, f: what the lap already asked more there) */
  const U=new Float64Array(N+1), B=new Float64Array(N+1), W=new Float64Array(N+1), Cp=new Float64Array(N+1), M=new Float64Array(N+1), eF=new Float64Array(N+1), fF=new Float64Array(N+1), eD=new Float64Array(N+1), fD=new Float64Array(N+1), Hs=new Uint8Array(N+1);
  let k0r=0;
  /* the stretch's speeds, all g times quicker where they may be (W), never over the turn's own (Cp), then what the bike can do: the gas forward, the brakes backward -> its time, -1 = a flight or an end it cannot reach */
  function run(n,g,u0,u1){ for(let i=0;i<=n;i++) U[i]=Hs[i]?B[i]:Math.min(Cp[i],B[i]*(1+(g-1)*W[i])); U[0]=u0; U[n]=u1;
    for(let i=1;i<=n;i++){ const m=Math.sqrt(Math.max(0,U[i-1]*U[i-1]+2*upA(k0r+i-1,U[i-1],eF[i],fF[i])/r2*ds)); if(U[i]>m+1e-9){ if(Hs[i]||i===n){ if(U[i]>m+0.03) return -1; continue; } U[i]=m; } }
    for(let i=n-1;i>=0;i--){ const q=U[i+1]*U[i+1], f=u=>Math.sqrt(Math.max(0,q+2*dnA(k0r+i,u,eD[i],fD[i])/r2*ds)), m1=f(U[i]), m=Math.max(Math.min(m1,M[i]),f(f(m1)));   /* (the grip left at the speed he will have there) */
      if(U[i]>m+1e-9){ if(Hs[i]||i===0){ if(U[i]>m+0.03) return -1; continue; } U[i]=m; } }
    let s=0; for(let i=0;i<n;i++) s+=2*ds/(U[i]+U[i+1]); return s; }
  /* k0..k1 ridden in the time it took, its turns at m times what the dirt holds -> {g, U, T, s} or null */
  function ride(k0,k1,m){ const n=k1-k0, T=t[k1]-t[k0], u0=v[k0], u1=v[k1], rr=12/ds; if(!(n>8)||!(T>0)) return null; k0r=k0;
    let d=1e9; for(let i=0;i<=n;i++){ Hs[i]=H[k0+i]; d=Hs[i]?0:d+1; W[i]=Math.min(i,n-i,d); } d=1e9; for(let i=n;i>=0;i--){ d=Hs[i]?0:d+1; if(d<W[i]) W[i]=d; }   /* (from the ends and from every flight the change grows in over 12 m) */
    for(let i=0;i<=n;i++){ const e=Math.min(1,W[i]/rr); B[i]=v[k0+i]; W[i]=e*e*(3-2*e); Cp[i]=Math.max(gv(k0+i,m),0.5); M[i]=Hs[i]?B[i]:0; }
    for(let i=0;i<=n;i++){ eF[i]=fF[i]=eD[i]=fD[i]=0; if(i>0){ const a=(B[i]*B[i]-B[i-1]*B[i-1])/(2*ds)*r2+Gs[k0+i-1]; eF[i]=Math.max(0,a-eng(B[i-1]*rt)); fF[i]=Math.max(0,a-fc(k0+i-1,B[i-1])); } if(i<n){ const b=(B[i]*B[i]-B[i+1]*B[i+1])/(2*ds)*r2-Gs[k0+i]; eD[i]=Math.max(0,b-GDN); fD[i]=Math.max(0,b-fc(k0+i,B[i])); } }
    M[0]=u0; M[n]=u1; for(let i=n-1;i>0;i--) if(!Hs[i]) M[i]=Math.max(M[i],Math.sqrt(Math.max(0,M[i+1]*M[i+1]-2*upA(k0+i,M[i+1],eF[i+1],fF[i+1])/r2*ds)));   /* (the speed he needs for what comes: a flight, the end) */
    for(let i=1;i<n;i++) if(!Hs[i]) M[i]=Math.max(M[i],Math.sqrt(Math.max(0,M[i-1]*M[i-1]-2*Math.max(0,dnA(k0+i-1,M[i-1],eD[i-1],fD[i-1]))/r2*ds)));   /* (and to come down from what was) */
    for(let i=0;i<=n;i++) if(Cp[i]<M[i]) Cp[i]=M[i];
    let a=1, b=1.4, sa=run(n,a,u0,u1); if(sa>0&&sa<T){ a=0.97; sa=run(n,a,u0,u1); } const sb=run(n,b,u0,u1); if(!(sa>0)||!(sb>0)||sa<T||sb>T) return null;
    for(let q=0;q<18;q++){ const g=(a+b)/2, s=run(n,g,u0,u1); if(!(s>0)) return null; if(s>T) a=g; else b=g; } const g=(a+b)/2, s=run(n,g,u0,u1); return s>0?{g:g,U:U.slice(0,n+1),T:T,s:s}:null; }
  let n=0;
  for(let k=lo;k<hi;k++){ if(!bad(k)) continue; let e=k; for(let q=k;q<Math.min(hi,e+40/ds);q++) if(bad(q)) e=q; let best=null;
    for(const m of GMG){ if(best) break; for(let way=0;way<2&&!best;way++){ let left=99; for(const R of GRUN){ if(left--<=0) break; const r=Math.round(R/ds); let k0=Math.max(lo,off(Math.max(lo,k-r),-1)), k1=Math.min(hi,off(Math.min(hi,e+r),1));
        if(way===0&&J0>=0&&k0<J0&&k1>J0){ if(k>J0+8) k0=J0; else if(e+8<J0) k1=J0; else continue; } if(k1-k0<20||H[k0]||H[k1]) continue;
        const s=ride(k0,k1,m); if(!s) continue; let x=0, sh=0; const f=s.T/s.s; for(let i=0;i<s.U.length-1;i++){ x+=f*2*ds/(s.U[i]+s.U[i+1]); sh=Math.max(sh,Math.abs(x-(t[k0+i+1]-t[k0]))); } sh/=rt; if(sh>GSH) continue;   /* (how far the clock moves inside the stretch) */
        const q=Math.abs(s.g-1)+R*0.00006+sh*0.3; if(!best||q<best.q) best={q:q,k0:k0,s:s}; if(left>2) left=2; } } }   /* (after the first stretch that works, two longer ones at most) */
    if(best){ const U1=best.s.U, f=best.s.T/best.s.s, k0=best.k0, m1=U1.length-1; let x=t[k0]; for(let i=0;i+1<m1;i++){ x+=f*2*ds/(U1[i]+U1[i+1]); t[k0+i+1]=x; v[k0+i+1]=U1[i+1]; } n++; }
    k=e+1; }
  c.gripped=n; return n; }
