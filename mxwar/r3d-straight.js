/* MOTOCROSS WAR 3D - A STRAIGHT IS STRAIGHT OUTDOORS TOO (N1, 2026-12-27; the CEO: "they got to stop zigzagging and go straight and move forward"). VIEW ONLY: the picture's own course; the race's course, its places and its times are not touched.
   The outdoor tracks were traced from above, point by point, each point good to a metre or two. Between two turns such a road's middle swings from one side to the other and back every 50 to 80 m, by 8 to 10 degrees either way (RedBud, the climb after the first
   corner of the bowl: 120 105 122 115 133 113 degrees in 150 m; Washougal 39 such swings a lap). Everybody who holds his lane rides that: the whole field weaved up the hill in step, dead straight in his own lane and a zigzag to anyone who watched.
   straighten(c), once, after evenLanes: what lies between two real turns (more than 20 degrees one way, tighter than 30 m) is drawn out into the straightest road that stays within MOST metres of the traced one, less where another lane runs beside it.
   The turns, the place where the start road joins, the jumps along the way, the ground's height and every metre's number stay; a real bend of a straight stays a bend, but one, not three. */
import {fair} from "./r3d-air.js";
const TAU=Math.PI*2, norm=a=>{ while(a>Math.PI) a-=TAU; while(a<-Math.PI) a+=TAU; return a; }, clamp=(x,a,b)=>x<a?a:x>b?b:x;
const MOST=2.2, LONG=250, HARD=400, SOFT=5, PULL=7, NEAR=12;   /* m off the traced middle; a bend longer than that is the road's own; how fast the turns are held; how far their hold fades; the pull sideways (m/s2) up to which a bend may get tighter than it was traced; how far round such a place the road keeps its own bend */
export function straighten(c){
  if(!c||c.kind!=="outdoor"||c.strt!=null||!c.asis||!(c.N>200)) return 0; c.strt=0;
  const N=c.N, ds=c.ds, q=i=>((i%N)+N)%N, M=x=>Math.max(1,Math.round(x/ds)), W=new Float64Array(N).fill(1), F=new Float64Array(N);   /* (W: the hold; F: how much of the road's own bend is kept: 0 = to be drawn straight, 1 = a turn) */
  const keep=(i,w,f)=>{ const j=q(i); if(W[j]<w) W[j]=w; if(F[j]<f) F[j]=f; };
  let i0=0; while(i0<N&&Math.abs(c.k[i0])>1/30) i0++; if(i0>=N) return 0; let mid=-1, best=0; const ends=M(SOFT);
  for(let a=0;a<N;a++){ const k0=c.k[q(i0+a)]; if(Math.abs(k0)<=1/30) continue; const sg=k0>0?1:-1; let e=a, gap=0, turn=0; for(let b=a;b<a+N;b++){ const k=c.k[q(i0+b)]*sg; if(k>1/30){ e=b; gap=0; } else if(k<-1/30||(gap+=ds)>3) break; turn+=Math.max(0,k)*ds; }
    if(turn>0.35){ for(let b=a;b<=e;b++) keep(i0+b,HARD,1); for(let b=1;b<=ends;b++){ const u=b/(ends+1), w=Math.pow(HARD,1-u), f=1-u*u*(3-2*u); keep(i0+a-b,w,f); keep(i0+e+b,w,f); } if(turn>best){ best=turn; mid=q(i0+((a+e)>>1)); } } a=Math.max(a,e); }
  if(mid<0) return 0;
  if(c.join!=null){ const j=Math.round(c.join/ds), w=M(16); for(let k=-w;k<=w;k++){ const u=clamp((Math.abs(k)-M(4))/(w-M(4)),0,1); keep(j+k,Math.pow(HARD,1-u),1-u*u*(3-2*u)); } }   /* (where the start road runs in) */
  /* how far a point may go: less where another lane lies beside it (both may move) */
  const st=M(3), lim=new Float64Array(N).fill(MOST); for(let i=0;i<N;i+=st){ let g=99; for(let k=0;k<N;k+=st){ let d=Math.abs(i-k); d=Math.min(d,N-d)*ds; if(d<45) continue; const e=Math.hypot(c.x[i]-c.x[k],c.z[i]-c.z[k])-c.hw[i]-c.hw[k]; if(e<g) g=e; } const l=clamp((g-0.6)/2,0.3,MOST); for(let k=-st;k<=st;k++) lim[q(i+k)]=Math.min(lim[q(i+k)],l); }
  /* the loop is laid out from the middle of its longest turn (held there), with some overlap at both ends (fair) */
  const X0=new Float64Array(N), Z0=new Float64Array(N), V=new Float64Array(N), Y=new Float64Array(N), B=new Float64Array(N).fill(Math.pow(LONG/TAU/ds,4)), SX=new Float64Array(N), SZ=new Float64Array(N), T=new Float64Array(N), K0=new Float64Array(N), KM=new Float64Array(N); for(let i=0;i<N;i++){ const j=q(mid+i), v=c.v[j]; X0[i]=c.x[j]; Z0[i]=c.z[j]; V[i]=W[j]; Y[i]=lim[j]; K0[i]=c.k[j]; T[i]=F[j]; KM[i]=Math.max(Math.abs(K0[i])*1.08,PULL/(v*v)); }
  const a=Math.pow(30/TAU/ds,6), nx=new Float64Array(N), nz=new Float64Array(N); for(let i=0;i<N;i++){ const th=c.th[q(mid+i)]; nx[i]=-Math.sin(th); nz[i]=Math.cos(th); } let X, Z, most=0; const h=M(2), nr=M(NEAR);
  for(let t=0;t<14;t++){ X=X0.slice(); Z=Z0.slice(); for(let i=0;i<N;i++){ const b=K0[i]*T[i]*ds*ds; SX[i]=nx[i]*b; SZ[i]=nz[i]*b; } fair(X,V,a,false,B,SX); fair(Z,V,a,false,B,SZ); let over=0; most=0; for(let i=0;i<N;i++){ const d=Math.abs((X[i]-X0[i])*nx[i]+(Z[i]-Z0[i])*nz[i]), r=d/Y[i]; if(d>most) most=d; if(r>1.02){ over++; V[i]=Math.min(1e7,V[i]*Math.min(40,r*r*r)); } }
    /* no bend tighter than it was: where the way into a turn had been drawn straight, all of its bending was left for the last few metres (RedBud, the end of the climb out of the bowl: 20 degrees in 6 m at 55 km/h). Round such a place the road keeps its own bend */
    for(let i=h;i<N-h;i++){ const ax=X[i]-X[i-h], az=Z[i]-Z[i-h], bx=X[i+h]-X[i], bz=Z[i+h]-Z[i], k=Math.atan2(ax*bz-az*bx,ax*bx+az*bz)/(h*ds); if(Math.abs(k)<=KM[i]*1.1) continue; over++; for(let e=Math.max(0,i-nr);e<=Math.min(N-1,i+nr);e++) if(K0[e]*k>0&&T[e]<1) T[e]=Math.min(1,T[e]+0.6/(2*h)); }
    if(!over) break; }
  if(!(most<MOST*1.6)) return 0;
  /* every metre stays where it was along the road and goes sideways only: point i of the new line is where it crosses the old road's cross line at i (so a jump, a rut and a second of the race lie where they lay) */
  for(let i=0;i<N;i++){ let g=i; for(let t=0;t<4;t++){ const e=Math.floor(g), f=g-e, a0=q(e), a1=q(e+1), px=X[a0]+(X[a1]-X[a0])*f-X0[i], pz=Z[a0]+(Z[a1]-Z[a0])*f-Z0[i]; g=clamp(g-(px*nz[i]-pz*nx[i])/ds,i-9,i+9); } const e=Math.floor(g), f=g-e, a0=q(e), a1=q(e+1), w=(X[a0]+(X[a1]-X[a0])*f-X0[i])*nx[i]+(Z[a0]+(Z[a1]-Z[a0])*f-Z0[i])*nz[i], j=q(mid+i); c.x[j]=X0[i]+nx[i]*w; c.z[j]=Z0[i]+nz[i]*w; }
  const w2=M(2), w3=M(3), K=new Float64Array(N); for(let i=0;i<N;i++) c.th[i]=Math.atan2(c.z[q(i+1)]-c.z[q(i-1)],c.x[q(i+1)]-c.x[q(i-1)]);
  for(let i=0;i<N;i++) K[i]=norm(c.th[q(i+w2)]-c.th[q(i-w2)])/(2*w2*ds); for(let i=0;i<N;i++){ let s=0, n=0; for(let k=-w3;k<=w3;k++){ const g=1-Math.abs(k)/(w3+1); s+=K[q(i+k)]*g; n+=g; } c.k[i]=s/n; }
  return c.strt=most; }
/* A BEND BEGINS AND ENDS GRADUALLY (N1, 2026-12-27). The built tracks' roads went from their tightest bend to straight within 3 or 4 m (Anaheim, the end of the hairpin at 166 m: a radius of 5 m, 3 m later 13 m, 2 m later straight). The middle's clock does not
   mind; but the way of a man 2 m inside is 40 % shorter in the hairpin and not at all 3 m later: over the ground he was shot from 20 to 43 km/h in 0.4 s, lap after lap, and everybody's lean had to be there at once. gradual(c), once, after straighten:
   the bend itself (how much the road turns in each half metre) is spread over WIDE metres either way, the turn keeps its place, its angle and nearly its radius; no point moves more than MAXG metres, less where another lane runs close by */
const WIDE=7, MAXG=0.45, HOLDG=80;
export function gradual(c){
  if(!c||c.grad!=null||!(c.N>200)||!c.x||!c.th) return 0; c.grad=0; const N=c.N, ds=c.ds, q=i=>((i%N)+N)%N, M=x=>Math.max(1,Math.round(x/ds)), X0=Float64Array.from(c.x), Z0=Float64Array.from(c.z), f=()=>new Float64Array(N), K=f(), T=f(), W=f().fill(1), SX=f(), SZ=f(), B=f().fill(Math.pow(HOLDG/TAU/ds,4)), nx=f(), nz=f(), lim=f().fill(MAXG), w=M(WIDE);
  for(let i=0;i<N;i++){ const a=q(i-1), b=q(i+1), ax=X0[i]-X0[a], az=Z0[i]-Z0[a], bx=X0[b]-X0[i], bz=Z0[b]-Z0[i]; K[i]=Math.atan2(ax*bz-az*bx,ax*bx+az*bz); nx[i]=-Math.sin(c.th[i]); nz[i]=Math.cos(c.th[i]); }
  for(let i=0;i<N;i++){ let s=0, n=0; for(let k=-w;k<=w;k++){ const g=1-Math.abs(k)/(w+1); s+=K[q(i+k)]*g; n+=g; } T[i]=s/n; }
  const st=M(2); for(let i=0;i<N;i+=st){ let g=99; for(let k=0;k<N;k+=st){ let d=Math.abs(i-k); d=Math.min(d,N-d)*ds; if(d<25) continue; const e=Math.hypot(X0[i]-X0[k],Z0[i]-Z0[k])-c.hw[i]-c.hw[k]; if(e<g) g=e; } const l=clamp((g-0.3)/2,0.12,MAXG); for(let k=-st;k<=st;k++) lim[q(i+k)]=Math.min(lim[q(i+k)],l); }
  const a=Math.pow(9/TAU/ds,6); let X=X0, Z=Z0, most=0; const mx=f(), mz=f(); mx.set(nx); mz.set(nz);
  for(let t=0;t<8;t++){ X=X0.slice(); Z=Z0.slice(); for(let i=0;i<N;i++){ SX[i]=mx[i]*T[i]*ds; SZ[i]=mz[i]*T[i]*ds; } fair(X,W,a,false,B,SX); fair(Z,W,a,false,B,SZ); let over=0; most=0;
    for(let i=0;i<N;i++){ const d=Math.abs((X[i]-X0[i])*nx[i]+(Z[i]-Z0[i])*nz[i]), r=d/lim[i]; if(d>most) most=d; if(r>1.03){ over++; W[i]=Math.min(1e7,W[i]*Math.min(40,r*r*r)); } const p=q(i-1), s=q(i+1), th=Math.atan2(Z[s]-Z[p],X[s]-X[p]); mx[i]=-Math.sin(th); mz[i]=Math.cos(th); } if(!over&&t>1) break; }
  if(!(most<MAXG*2)) return 0;
  const nX=f(), nZ=f(); for(let i=0;i<N;i++){ let g=i; for(let t=0;t<4;t++){ const e=Math.floor(g), u=g-e, a0=q(e), a1=q(e+1), px=X[a0]+(X[a1]-X[a0])*u-X0[i], pz=Z[a0]+(Z[a1]-Z[a0])*u-Z0[i]; g=clamp(g-(px*nz[i]-pz*nx[i])/ds,i-5,i+5); } const e=Math.floor(g), u=g-e, a0=q(e), a1=q(e+1), v=(X[a0]+(X[a1]-X[a0])*u-X0[i])*nx[i]+(Z[a0]+(Z[a1]-Z[a0])*u-Z0[i])*nz[i]; nX[i]=X0[i]+nx[i]*v; nZ[i]=Z0[i]+nz[i]*v; }   /* (every metre stays where it was along the road) */
  const w2=M(2), w3=M(3); for(let i=0;i<N;i++){ c.x[i]=nX[i]; c.z[i]=nZ[i]; } for(let i=0;i<N;i++) c.th[i]=Math.atan2(nZ[q(i+1)]-nZ[q(i-1)],nX[q(i+1)]-nX[q(i-1)]);
  for(let i=0;i<N;i++) K[i]=norm(c.th[q(i+w2)]-c.th[q(i-w2)])/(2*w2*ds); for(let i=0;i<N;i++){ let s=0, n=0; for(let k=-w3;k<=w3;k++){ const g=1-Math.abs(k)/(w3+1); s+=K[q(i+k)]*g; n+=g; } c.k[i]=s/n; }
  return c.grad=most; }
