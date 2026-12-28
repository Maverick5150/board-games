/* MOTOCROSS WAR 3D - A SPEED PLAN A BIKE CAN RIDE (N1, 2026-12-27; the CEO: "physics is the #1 important thing in this game. Physics and motion. The natural flow of things").
   The picture's own course keeps the race's lap time, but where a jump got a speed of its own the time that cost was won back in the next thirty metres: at Fox Raceway every rider was drawn at 113 km/h (31 m/s) right behind the finish line,
   up from 81 and down again within 40 m (16 m/s2: no bike has that). Here the time is spread over as long a stretch as it takes, corners and all, a hundredth here and there: nobody is drawn pulling harder than UP, braking harder than DN or faster
   than TOP. The line, the start's joint and everything outside the stretch keep their moment and their speed; nobody's place or time changes: every rider rides by the same table.
     evenSeam(c, q, rate, A)  a jump over the finish line of a measured track: one speed for it, an even run-in and run-out on either side of the line -> that speed (as the course counts), 0 = not possible (it stays as it was)
     evenOut(c, A, rate)      every other place that asks too much; the flights in the stretch keep one speed each
   c: the course (c.t / c.v the lap's times and speeds, node by node, ds metres apart), A: its jumps [{a, b, vx}], rate: how much faster than the course counts the picture runs. ES module, pure, once when a course is made. */
const UP=8.0, DN=9.2, TOP=28.5, RUN=[30,45,65,90,120,160,210];
/* the stretch k0..k1 (nodes) ridden in the time T from the speed u0 to the speed u1: the speeds it had, all a little quicker or slower (g), inside what a bike can do; hold: [[from, to]] nodes with one speed (flights) -> {g, U} or null */
function ride(c,k0,k1,u0,u1,T,hold,cap){
  const n=k1-k0, ds=c.ds, U=new Float64Array(n+1), B=new Float64Array(n+1), W=new Float64Array(n+1), rr=12/ds; if(!(n>4)||!(T>0)) return null;
  for(let i=0;i<=n;i++){ B[i]=c.v[(k0+i)%c.N]; const e=Math.min(1,Math.min(i,n-i)/rr); W[i]=e*e*(3-2*e); }
  for(const h of hold){ let s=0; for(let k=h[0];k<=h[1];k++) s+=B[k-k0]; s/=h[1]-h[0]+1; for(let k=h[0];k<=h[1];k++) B[k-k0]=s; }
  const run=g=>{ for(let i=0;i<=n;i++) U[i]=Math.min(cap,B[i]*(1+(g-1)*W[i])); U[0]=u0; U[n]=u1;
    for(let it=0;it<4;it++){ for(let i=1;i<=n;i++){ const m=Math.sqrt(U[i-1]*U[i-1]+2*UP*ds); if(U[i]>m) U[i]=m; } for(let i=n-1;i>=0;i--){ const m=Math.sqrt(U[i+1]*U[i+1]+2*DN*ds); if(U[i]>m) U[i]=m; }
      for(const h of hold){ let m=1e9; for(let k=h[0];k<=h[1];k++) if(U[k-k0]<m) m=U[k-k0]; for(let k=h[0];k<=h[1];k++) U[k-k0]=m; } }
    if(U[0]<u0-1e-3||U[n]<u1-1e-3) return -1; let s=0; for(let i=0;i<n;i++) s+=2*ds/(U[i]+U[i+1]); return s; };
  let lo=0.86, hi=1.16; const a=run(lo), b=run(hi); if(a<0||b<0||!(a>=T&&b<=T)) return null; for(let q=0;q<30;q++){ const g=(lo+hi)/2; if(run(g)>T) lo=g; else hi=g; } const g=(lo+hi)/2; run(g); return {g:g,U:U}; }
function put(c,k0,U,T){ const n=U.length-1, N=c.N, ds=c.ds; let s=0; for(let i=0;i<n;i++) s+=2*ds/(U[i]+U[i+1]); const f=T/s, t0=c.t[k0], te=c.t[k0+n]; let x=t0; for(let i=0;i<n;i++){ x+=f*2*ds/(U[i]+U[i+1]); if(i+1<n){ c.t[k0+i+1]=x; c.v[(k0+i+1)%N]=U[i+1]; } } c.t[k0+n]=te; }
/* the flights inside k0..k1 as node pairs; and k moved out of any flight (dir -1: down, 1: up) */
const holds=(c,A,k0,k1)=>{ const o=[]; for(const q of A){ const a=Math.round(q.a/c.ds), b=Math.round(q.b/c.ds); if(a>k0&&b<k1) o.push([a,b]); } return o; };
const clear=(c,A,k,dir)=>{ for(let it=0;it<6;it++){ let hit=false; for(const q of A){ const a=Math.round(q.a/c.ds)-2, b=Math.round(q.b/c.ds)+2; if(k>=a&&k<=b){ k=dir<0?a-1:b+1; hit=true; } } if(!hit) break; } return k; };
export function evenSeam(c,q,rate,A){
  const N=c.N, ds=c.ds, L=c.L, cap=TOP/(rate||1), over=q.b>L, ia=Math.round(q.a/ds), ib=Math.round((over?q.b-L:q.b)/ds), kA=over?ia:N, J=c.join!=null?Math.round(c.join/ds):-1, O=A.filter(x=>x!==q&&x.a>=0&&x.b<L); let best=null;
  if(ib<1||ib>N/3||kA<N*2/3) return 0;
  const side=(before,V)=>{ let bst=null; for(const R of RUN){ const r=Math.round(R/ds); let k0, k1, T, u0, u1; if(before){ k0=clear(c,O,kA-r,-1); k1=kA; if(k0<2||J>=0&&k0<J+4&&k1>J) break; T=c.t[N]-c.t[k0]-(over?(N-ia)*ds/V:0); u0=c.v[k0]; u1=V; } else { k0=ib; k1=clear(c,O,ib+r,1); if(k1>N-3||J>=0&&k1>J-4&&k0<J) break; T=c.t[k1]-ib*ds/V; u0=V; u1=c.v[k1]; }
      const s=ride(c,k0,k1,u0,u1,T,holds(c,O,k0,k1),cap); if(!s) continue; const w=Math.abs(s.g-1)+R*0.00006; if(!bst||w<bst.w) bst={w:w,k0:k0,U:s.U,T:T,k1:k1}; } return bst; };
  for(const f of [1,0.98,0.96,1.02,0.94,0.92,0.89,0.86]){ const V=Math.min(cap,q.vx*f), a=side(true,V), b=a&&side(false,V); if(!a||!b) continue; const w=a.w+b.w+Math.abs(f-1)*0.6; if(!best||w<best.w) best={w:w,V:V,a:a,b:b}; }
  if(!best) return 0; const V=best.V, a=best.a, b=best.b, tb=c.t[b.k1];
  /* (the piece before the line: up to the lip, then the flight's own speed to the line) */
  { const te=c.t[N]; c.t[kA]=te-(over?(N-ia)*ds/V:0); put(c,a.k0,a.U,a.T); c.t[N]=te; if(over) for(let k=kA;k<N;k++){ c.v[k]=V; c.t[k]=te-(N-k)*ds/V; } }
  for(let k=0;k<=ib;k++){ c.v[k]=V; c.t[k]=k*ds/V; } c.t[b.k1]=tb; put(c,b.k0,b.U,b.T); return V; }
export function evenOut(c,A,rate){
  const N=c.N, ds=c.ds, L=c.L, rt=rate||1, cap=TOP/rt, J=c.join!=null?Math.round(c.join/ds):-1, w=Math.max(2,Math.round(3/ds)), sp=k=>2*ds/Math.max(1e-6,c.t[Math.min(N,k+1)]-c.t[Math.max(0,k-1)])*(k<1||k>=N?0.5:1); let n=0;
  let lo=3, hi=N-3; for(const q of A) if(q.a<3||q.b>L-3){ if(q.b>L){ lo=Math.max(lo,Math.round((q.b-L)/ds)+1); hi=Math.min(hi,Math.round(q.a/ds)-1); } else if(q.a<3) lo=Math.max(lo,Math.round(q.b/ds)+1); else hi=Math.min(hi,Math.round(q.a/ds)-1); }
  const O=A.filter(q=>Math.round(q.a/ds)>=lo&&Math.round(q.b/ds)<=hi), bad=k=>{ const a=sp(k), b=sp(k+w), g=(b*b-a*a)/(2*w*ds); return g>UP*1.12||g<-DN*1.12||a>cap*1.01; };
  for(let k=lo;k<hi-w;k++){ if(!bad(k)) continue; let e=k; for(let m=k;m<Math.min(hi-w,e+30/ds);m++) if(bad(m)) e=m; let done=null;
    for(const R of RUN){ const r=Math.round(R/ds); let k0=clear(c,O,Math.max(lo,k-r),-1), k1=clear(c,O,Math.min(hi,e+w+r),1); if(k0<lo) k0=lo; if(k1>hi) k1=hi; if(J>=0&&k0<J&&k1>J){ if(k>J+w) k0=J; else if(e+w<J) k1=J; else break; } if(k1-k0<8) continue; const T=c.t[k1]-c.t[k0], s=ride(c,k0,k1,c.v[k0],c.v[k1%N],T,holds(c,O,k0,k1),cap); if(!s) continue; const q=Math.abs(s.g-1)+R*0.00006; if(!done||q<done.q) done={q:q,k0:k0,k1:k1,U:s.U,T:T}; }
    if(done){ put(c,done.k0,done.U,done.T); n++; for(const h of holds(c,O,done.k0,done.k1)) for(let m=h[0];m<=h[1];m++) c.fix[m]=c.v[m]; } k=e+1; }
  c.evened=n; return n; }
