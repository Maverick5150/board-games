/* MOTOCROSS WAR 3D - THE START ROAD ENDS WHERE THE LAP BEGINS (N1, 2026-12-27; the CEO: "physics is the #1 important thing in this game. Physics and motion. The natural flow of things").
   A race with real lap times rides a course that is as long as that lap takes (layouts.js stretch: the built stadium of an old season is made up to 30 % larger). The lap grew, the start road did not: it still ended where the small lap's joint had
   been, 25 metres from the road and at 110 degrees to it. So in every stadium race of an old season the whole pack, one rider after the other, vanished 11 s after the gate and stood in another place, turned round.
   Here the start road keeps its length and its shape (the gate, the straight, turn 1: the race's own clock for them stays right) and is moved as a whole to the place where it runs into the larger lap.
   startRoad(L) -> the layout with its start road in place (L itself where nothing has to be done: traced and measured tracks, tracks that were not stretched). VIEW ONLY: the model's course is not touched. ES module; the last answer is kept. */
import {fair} from "./r3d-air.js";
let KEY="", OUT=null;
export function startRoad(L){
  const S=L&&L.start, m=S&&S.path&&S.x0!=null&&S.z0!=null?/~(\d+)$/.exec(String(L.id||"")):null; if(!m) return L;
  const key=L.id+"|"+(L.era||""); if(key===KEY&&OUT) return OUT;
  try{ const K=(typeof window!=="undefined"?window:globalThis).MXWar.Course, st=Object.assign({},S,{join:(S.join||0)*m[1]/100}), o=Object.assign({},L,{start:st}), c=K.build(o); if(!c.S||!c.S.n) return L;
    const e=K.startFrame(c,c.Ls-0.001,{}), ex=e.x, ez=e.z, q=K.frame(c,c.join,{}); st.x0+=q.x-ex; st.z0+=q.z-ez; KEY=key; OUT=o; return o; }catch(e){ return L; } }
/* THE ROAD CLOSES IN EVENLY. The traced start roads narrow in jumps (Anaheim: 5.3 m to 2.8 m of half width within 6 m), and the riders kept their lanes up to the narrow place: the outer half of the field was shoved in there at 5 m/s sideways, into
   the others. A field sees that from the gate and closes in all the way: closing(C, use) = the half width the lanes may use, node by node of the start road: never more than the road has, and it falls by the same slope all along, the gentlest one that
   still leaves the whole gate (use metres to either side) its width for the first 9 m. l, r = the same for the left and the right side alone: the inside of the first turn is no lane either (nobody rides a radius under 4 m: at Nashville, a turn of 6 m,
   five men stood still in each other a metre from its middle while the field swept round outside), the field moves out for it as evenly. What is drawn of the road stays as it is. Made once per course and gate */
export function closing(C,use){
  const S=C.S, n=S.n, ds=S.ds, lap=[0]; for(let d=1;d<=14;d++){ const o=(typeof window!=="undefined"?window:globalThis).MXWar.Course.frame(C,C.join+d,{}); joinOn(C,C.Ls+d,o); lap.push([o.hw,o.k]); }   /* (and what comes right after the joint) */
  const at=Math.min(n-1,Math.round(9/ds)), want=Math.min(S.hw[at],use+0.55)-0.05, f=()=>new Float32Array(n), w=f(), l=f(), r=f();
  const shut=(v,q)=>{ for(let i=n-2;i>=0;i--){ const m=v[i+1]+q*ds; if(v[i]>m) v[i]=m; } }, side=(v,e)=>{ for(let i=0;i<n;i++) v[i]=inner(S.hw[i],S.k[i]*e); for(let d=1;d<=14;d++){ const m=lap[d]?inner(lap[d][0],lap[d][1]*e)+0.3*d:99; if(m<v[n-1]) v[n-1]=m; } for(let i=1;i<n;i++) v[i]=Math.min(v[i],v[i-1]+0.12*ds); };
  for(const q of [0.12,0.15,0.18,0.21,0.25,0.29,0.33,0.38,0.44,0.52,0.65]){ w.set(S.hw); side(l,-1); side(r,1); shut(w,q); shut(l,q); shut(r,q); if(l[at]>=want&&r[at]>=want) break; }
  return {C:C,use:use,w:w,l:l,r:r}; }
export function inner(hw,k){ return k>1/40?Math.min(hw,Math.max(1.3,1/k-4)+0.55):hw; }   /* the half width of a side towards which the road bends with k: 4 m, the tightest radius a man rides (race3d.js: the same on the lap) */
/* THE START ROAD AS IT IS RIDDEN. A traced start road met its lap at an angle (Nashville 27 degrees, San Diego 23, Hangtown 19): the whole field turned on the spot there, in one picture. And a metre of it was not a metre over the ground: where its bend had been
   evened out (course.js evenStart) the clock's metre was only 71 to 90 cm long (Daytona, Nashville, Budds Creek): everybody slowed down by a quarter on the open straight and shot off again; its last metre was up to 22 cm short or long too, so every rider stood
   still for one picture at the joint. evenStep(c), once, for the picture's own course: the points of the start road lie at even steps, and one fair line (r3d-air.js) runs from the gate over the joint into the lap: the start road's points move onto it, and on the first
   14 metres of the lap the line runs beside the lap's own middle and closes in on it (c.jo: how far beside; joinOn puts it on the frame of a rider on his first lap: nobody has to swing through the lap's corner to meet its middle). The turns keep their place and
   their radius. The metres of the race, its speeds and its times stay as they are */
export function evenStep(c){
  const S=c.S, n=S&&S.n; if(!(n>60)||S.evn||!(c.Ls>30)) return 0; const K=(typeof window!=="undefined"?window:globalThis).MXWar.Course, ds=c.ds, L=c.Ls, wr=a=>{ while(a>Math.PI) a-=2*Math.PI; while(a<-Math.PI) a+=2*Math.PI; return a; }, up=(a,b,x)=>{ const t=Math.min(1,Math.max(0,(x-a)/(b-a))); return t*t*(3-2*t); };
  const o={}, M=x=>Math.max(1,Math.round(x/ds)); let b=14; for(let d=2;d<=16;d++){ const t=K.frame(c,c.join+d,o).tag; if(t==="jump"||t==="bigjump"||t==="whoops"||t==="rhythm"){ b=Math.min(b,Math.max(6,d-2)); break; } }
  const m=Math.round(b/ds), n1=n-1, A=n+m, lx=new Float64Array(m+1), lz=new Float64Array(m+1), lt=new Float64Array(m+1); for(let k=0;k<=m;k++){ K.frame(c,c.join+k*ds,o); lx[k]=o.x; lz[k]=o.z; lt[k]=o.th; }
  /* lay(V, e) = the line through the points V[0], V[1] (and what lies on it: V[2], V[3]) with its points at even steps again; over its last 30 metres (e) they grow into steps of e */
  const lay=(V,N,e)=>{ const cum=new Float64Array(N), g=new Float64Array(N), G=Math.min(30/ds,0.4*N); let sg=0; for(let i=1;i<N;i++){ cum[i]=cum[i-1]+Math.hypot(V[0][i]-V[0][i-1],V[1][i]-V[1][i-1]); if(e) sg+=g[i]=up(N-1-G,N-1,i); } const T=cum[N-1], k=e?(T-e*sg)/(N-1-sg):T/(N-1), O=V.map(()=>new Float64Array(N)); let t=0, j=0;
    for(let i=0;i<N;i++){ if(i) t+=k+(e-k)*g[i]; const x=i===N-1?T:Math.min(T,t); while(j<N-2&&cum[j+1]<x) j++; const f=Math.min(1,Math.max(0,(x-cum[j])/Math.max(1e-9,cum[j+1]-cum[j]))); for(let q=0;q<V.length;q++){ const P=V[q], p1=P[j], p2=P[j+1]; if(q>1){ O[q][i]=p1+(p2-p1)*f; continue; } const p0=j>0?P[j-1]:2*p1-p2, p3=j+2<N?P[j+2]:2*p2-p1; O[q][i]=p1+0.5*f*(p2-p0+f*(2*p0-5*p1+4*p2-p3+f*(3*(p1-p2)+p3-p0))); } } O.T=T; return O; };
  const R0=lay([S.x,S.z,S.y,S.hw],n,0); if(!(R0.T>0.6*L&&R0.T<1.4*L&&Math.hypot(lx[0]-R0[0][n1],lz[0]-R0[1][n1])<3)) return 0;
  const X=new Float64Array(A), Z=new Float64Array(A), Y=new Float64Array(A), H=new Float64Array(A); for(let i=0;i<A;i++){ const k=i-n1; X[i]=k>0?lx[k]:R0[0][i]; Z[i]=k>0?lz[k]:R0[1][i]; Y[i]=R0[2][Math.min(n1,i)]; H[i]=R0[3][Math.min(n1,i)]; }
  const X0=X.slice(), Z0=Z.slice(), w=Math.max(1,Math.round(1.5/ds)), th=(P,Q,i)=>{ const u=Math.max(0,i-1), v=Math.min(A-1,i+1); return Math.atan2(Q[v]-Q[u],P[v]-P[u]); };
  const bend=(P,Q)=>{ const B=new Float64Array(A), R=new Float64Array(A), q=Math.max(1,Math.round(2.5/ds)); for(let i=0;i<A;i++){ const u=Math.max(0,i-w), v=Math.min(A-1,i+w); B[i]=wr(th(P,Q,v)-th(P,Q,u))/((v-u)*ds); } for(let i=0;i<A;i++){ let s=0, z=0; for(let e=-q;e<=q;e++){ const g=1-Math.abs(e)/(q+1); s+=B[Math.min(A-1,Math.max(0,i+e))]*g; z+=g; } R[i]=s/z; } return R; };
  /* what holds its place: the gate and its first straight, the turns, the lap at the end; not a bend under 5 m of radius (a kink of the trace, not a road), and at the joint nothing when the two roads meet at an angle there (J) */
  const dir=(i,j)=>Math.atan2(Z[j]-Z[i],X[j]-X[i]), u0=dir(n1-1-w,n1-1), u1=dir(n1+1,n1+1+w), J=Math.abs(wr(u1-u0)-0.5*(w+2)/w*(wr(u0-dir(n1-1-2*w,n1-1-w))+wr(dir(n1+1+w,n1+1+2*w)-u1))), soft=up(0.05,0.22,J), B=bend(X,Z), W=new Float64Array(A);
  for(let i=0;i<A;i++){ const k=Math.abs(B[i]), near=1-up(3,14,Math.abs(i-n1)*ds), t=up(0.17,0.25,k), q=up(1/45,1/26,k)*(1-soft*near)*(1-t); W[i]=Math.pow(400,q)*Math.pow(0.05,t); if(i*ds<14) W[i]=Math.max(W[i],Math.pow(1e4,1-up(9,14,i*ds))); if(i>A-6) W[i]=1e8; }
  const a=Math.pow(30/(2*Math.PI)/ds,6); let most=-1;
  for(let t=0;t<5;t++){ const x=X0.slice(), z=Z0.slice(); fair(x,W,a,true); fair(z,W,a,true); let d=0; for(let i=0;i<A;i++) d=Math.max(d,Math.hypot(x[i]-X0[i],z[i]-Z0[i])); if(!(d<3)) break; most=d; X.set(x); Z.set(z);
    const R=bend(X,Z); let e=0, b=0.2; for(let i=0;i<A-6;i++) if(Math.abs(R[i])>b){ b=Math.abs(R[i]); e=i; } if(!e) break; for(let i=Math.max(0,e-M(10));i<=Math.min(A-7,e+M(10));i++) if(i*ds>=14) W[i]*=0.1; }   /* (where it still bends tighter than 5 m it is let go further; nothing moves 3 m) */
  if(most<0) return 0;
  const V=lay([X,Z,Y,H],A,Math.hypot(lx[m]-lx[m-1],lz[m]-lz[m-1])), P=V[0], Q=V[1], R=bend(P,Q), q=c.jo={n:m+1,x:new Float64Array(m+1),z:new Float64Array(m+1),h:new Float64Array(m+1),k:new Float64Array(m+1),e:new Float64Array(m+1)};
  for(let i=0;i<n;i++){ S.x[i]=P[i]; S.z[i]=Q[i]; S.y[i]=V[2][i]; S.hw[i]=V[3][i]; S.th[i]=th(P,Q,i); S.k[i]=R[i]; } S.ds=ds; S.L=L;
  for(let k=0;k<=m;k++){ const g=Math.min(1,(m-k)/6), i=n1+k; K.frame(c,c.join+k*ds,o); q.x[k]=(P[i]-o.x)*g; q.z[k]=(Q[i]-o.z)*g; q.h[k]=wr(th(P,Q,i)-lt[k])*g; q.k[k]=(R[i]-o.k)*g; q.e[k]=(-Math.sin(lt[k])*q.x[k]+Math.cos(lt[k])*q.z[k])*up(0,5,k*ds); }
  S.evn=1; c.jEnd=L+m*ds; return most; }
/* the frame of a rider on his first lap, D metres from the gate (past the joint): on the line of evenStep; f.je = how far that line runs to the right of the lap's middle (it comes in over 5 m: his room to that side ends at the lap's edge) */
export function joinOn(c,D,f){ const q=c.jo, u=(D-c.Ls)/c.ds, i=u|0; if(!q||u<0||i>=q.n-1) return f; const t=u-i, e=1-t; f.x+=q.x[i]*e+q.x[i+1]*t; f.z+=q.z[i]*e+q.z[i+1]*t; f.th+=q.h[i]*e+q.h[i+1]*t; f.k+=q.k[i]*e+q.k[i+1]*t; f.je=q.e[i]*e+q.e[i+1]*t; return f; }
