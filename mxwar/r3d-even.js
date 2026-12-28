/* MOTOCROSS WAR 3D - A SPEED PLAN A BIKE CAN RIDE (N1, 2026-12-27; the CEO: "physics is the #1 important thing in this game. Physics and motion. The natural flow of things").
   The picture's own course keeps the race's lap time, but where a jump got a speed of its own the time that cost was won back in the next thirty metres: at Fox Raceway every rider was drawn at 113 km/h (31 m/s) right behind the finish line,
   up from 81 and down again within 40 m (16 m/s2: no bike has that). Here the time is spread over as long a stretch as it takes, corners and all, a hundredth here and there: nobody is drawn pulling harder than UP, braking harder than DN or faster
   than TOP. The line, the start's joint and everything outside the stretch keep their moment and their speed; nobody's place or time changes: every rider rides by the same table.
     evenSeam(c, q, rate, A)  a jump over the finish line of a measured track: one speed for it, an even run-in and run-out on either side of the line -> that speed (as the course counts), 0 = not possible (it stays as it was)
     evenJump(c, A, q, V, rate) a jump taken slower than the road comes there
     evenOut(c, A, rate)      every other place that asks too much; the flights in the stretch keep one speed each
     evenOne(c, rate)         the same on lap one's own table, from the gate to the line
     soften(c)                last: from the gas to the brakes in a fifth of a second, not at once
   c: the course (c.t / c.v the lap's times and speeds, node by node, ds metres apart), A: its jumps [{a, b, vx}], rate: how much faster than the course counts the picture runs. ES module, pure, once when a course is made. */
import {clamp} from "./r3d-util.js";
const UP=8.0, DN=9.2, TOP=28.5, RUN=[30,45,65,90,120,160,210];
/* the stretch k0..k1 (nodes) ridden in the time T from the speed u0 to the speed u1: the speeds it had, all a little quicker or slower (g), inside what a bike can do; hold: [[from, to]] nodes with one speed (flights), [from, to, V]: with this one -> {g, U} or null */
function ride(c,k0,k1,u0,u1,T,hold,cap,lift){
  const n=k1-k0, ds=c.ds, U=new Float64Array(n+1), B=new Float64Array(n+1), W=new Float64Array(n+1), M=new Float64Array(n+1), rr=(lift?5:12)/ds; if(!(n>4)||!(T>0)) return null;
  for(let i=0;i<=n;i++){ B[i]=c.v[(k0+i)%c.N]; const e=Math.min(1,Math.min(i,n-i)/rr); W[i]=e*e*(3-2*e); }
  for(const h of hold){ let s=0; for(let k=h[0];k<=h[1];k++) s+=B[k-k0]; s=h[2]>0?h[2]:s/(h[1]-h[0]+1); for(let k=h[0];k<=h[1];k++){ B[k-k0]=s; if(h[2]>0) W[k-k0]=0; } }
  if(lift){ const H=new Uint8Array(n+1); for(const h of hold) for(let k=h[0];k<=h[1];k++) H[k-k0]=1; B[0]=u0; B[n]=u1;   /* (no way as it is: he opens the gas earlier for the fast place ahead, and brakes later behind one, as far as the turn he is in lets him: 11 m/s2 across, a lean of 48 degrees) */
    const up=(i,q)=>{ if(!(q>0)) return; const w=Math.sqrt(q); if(H[i]){ for(const h of hold) if((h[1]-k0===i||h[0]-k0===i)&&w>B[i]){ const x=Math.min(w,1.08*B[i]); for(let k=h[0];k<=h[1];k++) B[k-k0]=x; } return; } const k=c.kat?Math.abs(c.kat(k0+i)):0, m=Math.min(1.3*B[i],k>1e-3?Math.sqrt(11/k):99); if(w>B[i]) B[i]=Math.max(B[i],Math.min(w,m)); };
    for(let i=n-1;i>0;i--) up(i,B[i+1]*B[i+1]-2*0.9*UP*ds); for(let i=1;i<n;i++) up(i,B[i-1]*B[i-1]-2*0.9*DN*ds);
    /* (what the two ends need, whatever the rest gives back: he must be able to reach the speed at the far end, and to come down from the one at the near end) */
    let a=u1*u1, b=u0*u0; for(let i=n-1;i>0&&a>0;i--){ a-=2*0.96*UP*ds; if(H[i]) for(const h of hold) if(h[1]-k0===i){ i=h[0]-k0; for(let k=h[0];k<=h[1];k++) M[k-k0]=Math.sqrt(Math.max(0,a)); break; } if(a>0) M[i]=Math.max(M[i],Math.sqrt(a)); }
    for(let i=1;i<n&&b>0;i++){ b-=2*0.96*DN*ds; if(b>0) M[i]=Math.max(M[i],Math.sqrt(b)); } for(let i=0;i<=n;i++) if(M[i]>1.35*B[i]) M[i]=1.35*B[i]; }
  const run=g=>{ for(let i=0;i<=n;i++) U[i]=Math.min(cap,Math.max(M[i],B[i]*(1+(g-1)*W[i]))); U[0]=u0; U[n]=u1;
    for(let it=0;it<4;it++){ for(let i=1;i<=n;i++){ const m=Math.sqrt(U[i-1]*U[i-1]+2*UP*ds); if(U[i]>m) U[i]=m; } for(let i=n-1;i>=0;i--){ const m=Math.sqrt(U[i+1]*U[i+1]+2*DN*ds); if(U[i]>m) U[i]=m; }
      for(const h of hold){ let m=1e9; for(let k=h[0];k<=h[1];k++) if(U[k-k0]<m) m=U[k-k0]; for(let k=h[0];k<=h[1];k++) U[k-k0]=m; } }
    if(U[0]<u0-1e-3||U[n]<u1-1e-3) return -1; let s=0; for(let i=0;i<n;i++) s+=2*ds/(U[i]+U[i+1]); return s; };
  let lo=0.86, hi=1.16, a=run(lo); const b=run(hi); if(lift) for(let q=0;q<14&&a<0;q++){ lo+=0.02; a=run(lo); } if(a<0||b<0||!(a>=T&&b<=T)) return null; for(let q=0;q<30;q++){ const g=(lo+hi)/2; if(run(g)>T) lo=g; else hi=g; } const g=(lo+hi)/2; run(g); return {g:g,U:U}; }
function put(c,k0,U,T){ const n=U.length-1, N=c.N, ds=c.ds; let s=0; for(let i=0;i<n;i++) s+=2*ds/(U[i]+U[i+1]); const f=T/s, t0=c.t[k0], te=c.t[k0+n]; let x=t0; for(let i=0;i<n;i++){ x+=f*2*ds/(U[i]+U[i+1]); if(i+1<n){ c.t[k0+i+1]=x; c.v[(k0+i+1)%N]=U[i+1]; } } c.t[k0+n]=te; }
/* the flights inside k0..k1 as node pairs; and k moved out of any flight (dir -1: down, 1: up) */
const holds=(c,A,k0,k1)=>{ const o=[]; for(const q of A){ const a=Math.round(q.a/c.ds), b=Math.round(q.b/c.ds); if(a>k0&&b<k1) o.push([a,b]); } return o; };
const clear=(c,A,k,dir)=>{ for(let it=0;it<6;it++){ let hit=false; for(const q of A){ const a=Math.round(q.a/c.ds)-2, b=Math.round(q.b/c.ds)+2; if(k>=a&&k<=b){ k=dir<0?a-1:b+1; hit=true; } } if(!hit) break; } return k; };
export function evenSeam(c,q,rate,A,slow){ if(!c.kat&&c.k) c.kat=k=>c.k[((k%c.N)+c.N)%c.N];
  const N=c.N, ds=c.ds, L=c.L, cap=TOP/(rate||1), over=q.b>L, ia=Math.round((q.a-(slow?8:0))/ds), ib=Math.round((over?q.b-L:q.b)/ds), kA=over?ia:N, J0=c.join!=null?Math.round(c.join/ds):-1, O=A.filter(x=>x!==q&&x.a>=0&&x.b<L); let best=null;
  if(ib<1||ib>N/3||kA<N*2/3) return 0;
  const side=(before,V)=>{ let bst=null; for(let way=0;way<3&&!bst;way++) for(const R of RUN){ const J=way<2?J0:-1; const r=Math.round(R/ds); let k0, k1, T, u0, u1; if(before){ k0=clear(c,O,kA-r,-1); k1=kA; if(k0<2||J>=0&&k0<J+4&&k1>J) break; T=c.t[N]-c.t[k0]-(over?(N-ia)*ds/V:0); u0=c.v[k0]; u1=V; } else { k0=ib; k1=clear(c,O,ib+r,1); if(k1>N-3||J>=0&&k1>J-4&&k0<J) break; T=c.t[k1]-ib*ds/V; u0=V; u1=c.v[k1]; }
      const s=ride(c,k0,k1,u0,u1,T,holds(c,O,k0,k1),cap,way>0); if(!s) continue; const w=Math.abs(s.g-1)+R*0.00006+way*0.02; if(!bst||w<bst.w) bst={w:w,k0:k0,U:s.U,T:T,k1:k1}; } return bst; };
  for(const f of slow?[1,1.03,0.97,1.06]:[1,0.98,0.96,1.02,0.94,0.92,0.89,0.86]){ const V=Math.min(cap,(slow||q.vx)*f),   /* (slow: a finish jump taken at this speed: the brakes before its ramp, eight metres from the lip he has it, the time won back on the way there and behind it) */ a=side(true,V), b=a&&side(false,V); if(!a||!b) continue; const w=a.w+b.w+Math.abs(f-1)*0.6; if(!best||w<best.w) best={w:w,V:V,a:a,b:b}; }
  if(!best) return 0; const V=best.V, a=best.a, b=best.b, tb=c.t[b.k1];
  /* (the piece before the line: up to the lip, then the flight's own speed to the line) */
  { const te=c.t[N]; c.t[kA]=te-(over?(N-ia)*ds/V:0); put(c,a.k0,a.U,a.T); c.t[N]=te; if(over) for(let k=kA;k<N;k++){ c.v[k]=V; c.t[k]=te-(N-k)*ds/V; } }
  for(let k=0;k<=ib;k++){ c.v[k]=V; c.t[k]=k*ds/V; } c.t[b.k1]=tb; put(c,b.k0,b.U,b.T); return V; }
/* a jump ridden slower than the road comes there (r3d-jumps.js: he would fly past its landing): V (as the course counts) from lip to touch, the brakes on the way to it and the gas behind it; what that costs is won back a hundredth here and
   there over as long a stretch as it takes. Lap time, line and joint keep their moment. -> true, or false = not possible (nothing changed) */
export function evenJump(c,A,q,V,rate){ if(!c.kat&&c.k) c.kat=k=>c.k[((k%c.N)+c.N)%c.N];
  const N=c.N, ds=c.ds, a=Math.round(q.a/ds), b=Math.round(q.b/ds), O=A.filter(x=>x!==q), J=c.join!=null?Math.round(c.join/ds):-1, kept=(k0,k1)=>{ const o=[]; for(const x of O){ const i=Math.round(x.a/ds), j=Math.round(x.b/ds); if(i>k0&&j<k1) o.push(x.lift?[i,j,c.v[i]]:[i,j]); } return o; };   /* (a flight already chosen keeps its speed: it was chosen for it) */
  let best=null, from=4; for(const x of O) if(x.b<q.a) from=Math.max(from,Math.round(x.b/ds)+2);
  for(const u of [8,4,0]){ const a0=Math.max(from,a-Math.round(u/ds)); if(best||a0>a) break;   /* (the brakes before the ramp, not on it, where there is room for it) */
    for(const R of RUN){ const r=Math.round(R/ds), k0=clear(c,O,Math.max(3,a0-r),-1), k1=clear(c,O,Math.min(N-3,b+r),1); if(k0<3||k1>N-3||J>=0&&k0<J&&k1>J) continue;
      const T=c.t[k1]-c.t[k0], s=ride(c,k0,k1,c.v[k0],c.v[k1],T,kept(k0,k1).concat([[a0,b,V]]),TOP/(rate||1),false); if(!s) continue; const w=Math.abs(s.g-1)+R*0.00006; if(!best||w<best.w) best={w:w,k0:k0,U:s.U,T:T,k1:k1}; } }
  if(!best) return false; put(c,best.k0,best.U,best.T); for(const h of holds(c,A,best.k0,best.k1)) for(let m=h[0];m<=h[1];m++) if(c.fix[m]) c.fix[m]=c.v[m]; return true; }
export function evenOut(c,A,rate){ if(!c.kat&&c.k) c.kat=k=>c.k[((k%c.N)+c.N)%c.N];
  const N=c.N, ds=c.ds, L=c.L, rt=rate||1, cap=TOP/rt, J0=c.join!=null?Math.round(c.join/ds):-1, w=Math.max(2,Math.round(3/ds)), w1=Math.max(1,Math.round(1/ds)), sp=k=>2*ds/Math.max(1e-6,c.t[Math.min(N,k+1)]-c.t[Math.max(0,k-1)])*(k<1||k>=N?0.5:1); let n=0;
  let lo=3, hi=N-3; for(const q of A) if(q.a<3||q.b>L-3){ if(q.b>L){ lo=Math.max(lo,Math.round((q.b-L)/ds)+1); hi=Math.min(hi,Math.round(q.a/ds)-1); } else if(q.a<3) lo=Math.max(lo,Math.round(q.b/ds)+1); else hi=Math.min(hi,Math.round(q.a/ds)-1); }
  const O=A.filter(q=>Math.round(q.a/ds)>=lo&&Math.round(q.b/ds)<=hi), bad=k=>{ const a=sp(k), b=sp(k+w), e=sp(k+w1), g=(b*b-a*a)/(2*w*ds), g1=(e*e-a*a)/(2*w1*ds); return g>UP*1.12||g<-DN*1.12||g1>UP*1.7||g1<-DN*1.7||a>cap*1.01; };   /* (over three metres, and no step within one) */
  for(let k=lo;k<hi-w;k++){ if(!bad(k)) continue; let e=k; for(let m=k;m<Math.min(hi-w,e+30/ds);m++) if(bad(m)) e=m; let done=null;
    for(let way=0;way<3&&!done;way++) for(const R of RUN){ const J=way<2?J0:-1, r=Math.round(R/ds); let k0=clear(c,O,Math.max(lo,k-r),-1), k1=clear(c,O,Math.min(hi,e+w+r),1); if(k0<lo) k0=lo; if(k1>hi) k1=hi; if(J>=0&&k0<J&&k1>J){ if(k>J+w) k0=J; else if(e+w<J) k1=J; else break; } if(k1-k0<8) continue; const T=c.t[k1]-c.t[k0], s=ride(c,k0,k1,c.v[k0],c.v[k1%N],T,holds(c,O,k0,k1),cap,way>0); if(!s) continue; const q=Math.abs(s.g-1)+R*0.00006; if(!done||q<done.q) done={q:q,k0:k0,k1:k1,U:s.U,T:T}; }
    if(done){ put(c,done.k0,done.U,done.T); n++; for(const h of holds(c,O,done.k0,done.k1)) for(let m=h[0];m<=h[1];m++) c.fix[m]=c.v[m]; } k=e+1; }
  c.evened=n; return n; }
/* LAP ONE rides by a table of its own from the gate to the line (course.js: C.traced / C.ridden {v, t}), and none of this ever saw it: out of the first turn at 30 km/h, and where the lap's first jump stands right behind it the table had his speed for
   the lip at once: 30 to 50 km/h within four metres (Daytona 23 m/s2, Houston 18, San Diego 17: a kick in the back no engine has). The same repair on the same road: he opens the gas on the way out of the turn, and all of it takes the time it took. */
export function evenOne(c,rate){
  const ds=c.ds, L=c.L, m=c.m1||0, Ls=m*ds, jo=c.join||0, ji=Math.round(jo/ds), A=c.arcs||[], one=k=>k<m?(c.S&&c.S.k?c.S.k[k]:0):c.k[((ji+k-m)%c.N+c.N)%c.N]; let n=0;
  for(const R of [c.traced,c.ridden]){ if(!R||!R.t||!R.v) continue; const tot=R.v.length-1, L1=tot*ds, B=[];
    for(const q of A){ const d=q.b-q.a, x=((q.a-jo)%L+L)%L; for(let a=Ls+x-L;a<L1;a+=L) if(a+d>Ls+0.5&&a>1) B.push({a:a,b:a+d,vx:q.vx}); }   /* (the jumps as lap one meets them; one that lies across the joint counts from its lip) */
    B.sort((x,y)=>x.a-y.a); const o={N:tot,ds:ds,L:L1,join:null,t:R.t,v:R.v,fix:new Float64Array(tot+1),kat:one}; n+=evenOut(o,B,rate);
    const q=B[B.length-1]; if(q&&q.b>L1-3&&q.a<L1-2){ const ia=Math.round(q.a/ds), w=Math.max(2,Math.round(3/ds)), sp=k=>2*ds/Math.max(1e-6,R.t[k+1]-R.t[k-1]), V=(tot-ia)*ds/Math.max(1e-3,R.t[tot]-R.t[ia]), va=sp(ia-w), O=B.filter(x=>x!==q); let best=null;   /* (the jump over the finish line ends lap one: its speed is the flying lap's; he comes to its lip with it) */
      if(Math.abs(V*V-va*va)/(2*w*ds)>UP*1.12) for(let way=0;way<2&&!best;way++) for(const r of RUN){ const k0=clear(o,O,ia-Math.round(r/ds),-1); if(k0<Math.round(5/ds)) break; const s=ride(o,k0,ia,R.v[k0],V,R.t[ia]-R.t[k0],holds(o,O,k0,ia),TOP/(rate||1),way>0); if(!s) continue; const e=Math.abs(s.g-1)+r*0.00006; if(!best||e<best.e) best={e:e,k0:k0,U:s.U,T:R.t[ia]-R.t[k0]}; }
      if(best){ put(o,best.k0,best.U,best.T); n++; } } }
  c.evened1=n; return n; }
/* GAS TO BRAKES: at the end of a straight the plan went from full gas to full braking from one half metre to the next; a hand and a foot need about a fifth of a second for it. Between two flights the speeds are evened over a tenth of a second
   of the way to either side (flights, the line and the gate stay as they are, and so does the time every stretch takes) -> the flying lap and lap one */
function soft(t,v,N,ds,H){ let k0=0; H.sort((a,b)=>a[0]-b[0]); H=H.concat([[N,N]]);
  for(const h of H){ const k1=Math.min(N,Math.max(k0,h[0])), n=k1-k0; if(n>=10){ const U=new Float64Array(n), W=new Float64Array(n), T=t[k1]-t[k0]; let ok=T>0; for(let i=0;i<n;i++){ const d=t[k0+i+1]-t[k0+i]; if(!(d>0)) ok=false; U[i]=ds/d; U[i]*=U[i]; }
      if(ok){ for(let q=0;q<2;q++){ for(let i=0;i<n;i++){ const r=Math.min(Math.round(clamp(0.075*Math.sqrt(U[i])/ds,1,6)),i,n-1-i); let s=0; for(let j=i-r;j<=i+r;j++) s+=U[j]; W[i]=s/(2*r+1); } U.set(W); }
        let s=0; for(let i=0;i<n;i++) s+=ds/Math.sqrt(U[i]); const f=T/s; let x=t[k0]; for(let i=0;i+1<n;i++){ x+=f*ds/Math.sqrt(U[i]); t[k0+i+1]=x; v[k0+i+1]=(Math.sqrt(U[i])+Math.sqrt(U[i+1]))/2/f; } } }
    k0=Math.max(k0,h[1]); if(k0>=N) break; } }
export function soften(c){ const ds=c.ds, L=c.L, m=c.m1||0, Ls=m*ds, jo=c.join||0, A=c.arcs||[], nd=(a,b,N)=>[Math.max(0,Math.round(a/ds)),Math.min(N,Math.round(b/ds))], fl=[]; if(!c.t||!c.v) return;
  for(const q of A) for(let a=q.a-L;a<L;a+=L) if(a+q.b-q.a>0) fl.push(nd(a,a+q.b-q.a,c.N)); soft(c.t,c.v,c.N,ds,fl);
  for(const R of [c.traced,c.ridden]){ if(!R||!R.t||!R.v) continue; const tot=R.v.length-1, L1=tot*ds, B=[[0,Math.round(4/ds)]]; for(const q of A){ const d=q.b-q.a, x=((q.a-jo)%L+L)%L; for(let a=Ls+x-L;a<L1;a+=L) if(a+d>Ls&&a>1) B.push(nd(a,a+d,tot)); } soft(R.t,R.v,tot,ds,B); } }
