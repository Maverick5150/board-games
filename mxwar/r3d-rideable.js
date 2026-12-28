/* MOTOCROSS WAR 3D - GROUND ONE CAN RIDE (N1, 2026-12-27; the CEO: "physics is the #1 important thing in this game. Physics and motion. The natural flow of things").
   VIEW ONLY, part of the view's own course (race3d.js courseOf calls it once, before anything is built on the course); the race never reads it.
   The outdoor tracks stand on measured heights, a point every metre along the traced line. Where that line cuts a bank, a berm or the edge of a hillside the heights hold steps no track has: at Fox Raceway a wall of 70 cm within one
   metre taken at 76 km/h (the dirt would have to push with 36 g), at Spring Creek ten metres down at 52 degrees round a bend. No spring and no rider makes that look natural. A track crew drags such places flat.
   THE RULE, at the speed the picture rides there: the dirt pushes a bike up with PU g at most (a hollow or the foot of a face is filled until it does); where nobody jumps it falls away under him with PD g at most (an edge or a hilltop is
   rounded: he goes light, he is not thrown); a short face throws nobody up faster than UPV m/s (its foot is drawn out toward him, FILL m of dirt at most: a hill stays the hill it is); nothing falls away steeper than DOWN. What lies under a
   flight and the whoops stay as they are; the lips too, but for crest() below.
   ridden(c, p), hollows(c, p), berms(c), crest(..): see there.
   rideable(c, p): c = the course as built, p = the race's lap time (s): the picture runs c.Tlap / p times as fast as the course counts. */
import {clamp,sstep} from "./r3d-util.js";
const G=9.81, PU=2.6, PD=1.25, UPV=8.0, LEGS=2.2, CUT=0.9, FILL=0.7, DOWN=0.52, VMAX=28.5;
/* the smallest line over y (sg = 1) or the highest under it (sg = -1) that bends no more than k[i] upwards (downwards): a parabola rolled along it; W: how much of it counts at each place (0..1) */
function roll(y,k,sg,ds,W,open){   /* (open: the line has two ends, it does not close) */
  const N=y.length, d=new Float64Array(N), o=new Float64Array(N), w=open?k=>k<0?0:k>N-1?N-1:k:k=>((k%N)+N)%N;
  for(let i=0;i<N;i++){ const c=k[i]*ds*ds/2, R=Math.min(60,Math.ceil(Math.sqrt(6/c))); let m=-1e9; for(let j=-R;j<=R;j++){ const q=sg*y[w(i+j)]-c*j*j; if(q>m) m=q; } d[i]=m; }
  for(let i=0;i<N;i++){ if(!(W[i]>0)){ o[i]=y[i]; continue; } let m=1e9; for(let j=-60;j<=60;j++){ const q=w(i+j), v=d[q]+k[q]*ds*ds/2*j*j; if(v<m) m=v; } o[i]=y[i]+(sg*Math.max(m,sg*y[i])-y[i])*W[i]; }
  return o; }
/* 0 inside the stretches marked in D (D = 0 there), 1 from `far` metres on, smooth in between */
function away(D,ds,far){ const N=D.length; for(let t=0;t<2;t++){ for(let i=0;i<N;i++){ const j=(i+1)%N; D[j]=Math.min(D[j],D[i]+ds); } for(let i=N-1;i>=0;i--){ const j=(i-1+N)%N; D[j]=Math.min(D[j],D[i]+ds); } } for(let i=0;i<N;i++) D[i]=sstep(0,far,D[i]); return D; }
/* how sharply the ground may bend at each place (ku up, kd down), at the quickest he is within ten metres of it (the plan's speeds are still evened out after this) */
function bends(c,rate,ku,kd){ const N=c.N, st=Math.round(2/c.ds); for(let i=0;i<N;i++){ let v=0; for(let j=-5;j<=5;j++) v=Math.max(v,c.v[(((i+j*st)%N)+N)%N]); v=clamp(v*rate*1.03,8,VMAX); ku[i]=PU*G/(v*v); kd[i]=PD*G/(v*v); } }
/* the new heights y over the old ones y0 go into the course; returns the metres of road that changed by more than 3 cm */
function lay(c,y,y0){ let n=0; for(let i=0;i<c.N;i++){ const e=y[i]-y0[i]; if(Math.abs(e)<0.004) continue; const b=Math.min(c.y[i],y[i]); c.y[i]=b; c.F[i]=y[i]-b; if(Math.abs(e)>0.03) n++; } return n*c.ds; }
export function rideable(c,p){
  if(!c.arcs||!c.arcs.length||!c.arcs[0].real) return 0;
  const N=c.N, ds=c.ds, w=k=>((k%N)+N)%N, rate=p>0?clamp(c.Tlap/p,0.75,1.6):1, y0=new Float64Array(N), ku=new Float64Array(N), kd=new Float64Array(N), A=new Float64Array(N).fill(99), B=new Float64Array(N).fill(99);
  for(let i=0;i<N;i++) y0[i]=c.y[i]+c.F[i];
  bends(c,rate,ku,kd);
  /* how far it is to the next whoops (A), and to the next whoops or jump (B): the repair fades out toward them, no step where it ends */
  for(const f of c.feats||[]) if(f.k==="whoops") for(let s=f.from-2;s<=f.to+3;s+=ds) A[w(Math.round(s/ds))]=B[w(Math.round(s/ds))]=0;
  for(const q of c.arcs) for(let s=q.a-6;s<=q.b;s+=ds) B[w(Math.round(s/ds))]=0;
  away(A,ds,4); away(B,ds,6);
  /* the slopes first: a short face too steep for the speed starts earlier (as steep as it takes to stay under FILL metres of new dirt); a drop is dug off above and filled up below, half and half */
  let y=Float64Array.from(y0); const V=i=>Math.sqrt(PU*G/ku[i]);
  for(let i=N-1;i>=0;i--){ if(A[i]<0.5) continue; const m0=Math.min(0.62,UPV/V(i))*ds; if(y[w(i+1)]-m0<=y[i]) continue;
    for(let m=m0;m<1.2*ds;m*=1.06){ let q=y[w(i+1)], up=0, n=0; for(;n<80;n++){ q-=m; const k=w(i-n); if(q<=y[k]||A[k]<0.5) break; up=Math.max(up,q-y0[k]); }
      if(up<=FILL&&n<80){ q=y[w(i+1)]; for(let t=0;t<n;t++){ q-=m; y[w(i-t)]=q; } i-=n; break; } } }
  { const f=Float64Array.from(y), e=Float64Array.from(y), m=DOWN*ds; for(let i=1;i<2*N;i++){ const k=i%N; f[k]=Math.max(f[k],f[w(k-1)]-m); } for(let i=2*N-1;i>=0;i--){ const k=i%N; e[k]=Math.min(e[k],e[w(k+1)]+m); } for(let i=0;i<N;i++) y[i]+=((f[i]+e[i])/2-y[i])*A[i]; }
  for(let it=0;it<4;it++){ y=roll(y,kd,-1,ds,B); y=roll(y,ku,1,ds,A); }
  /* how the road leans, and its berms: the same steps lie in them (Southwick: 20 g for a man three metres out): drawn out over some six metres */
  for(const T of [c.tilt,c.bank]) if(T&&T.length>=N){ const o=Float64Array.from(T), R=Math.round(6/ds), g=[]; let S=0; for(let j=-R;j<=R;j++){ const q=Math.exp(-(j*ds)*(j*ds)/12.5); g.push(q); S+=q; } for(let i=0;i<N;i++){ let m=0; for(let j=-R;j<=R;j++) m+=o[w(i+j)]*g[j+R]; T[i]=o[i]+(m/S-o[i])*A[i]; } }
  c._y0=y0;   /* (the heights as measured: crest() takes no more than CUT off them) */
  return c.eased=lay(c,y,y0); }
/* when the flights are chosen (r3d-jumps.js): many a jump of the measured track is flown shorter than it was traced, and he rides on over what lay under it (Spring Creek: from a face of 62 % over its top at 70 km/h: the back wheel was thrown
   a metre into the air). Such ground follows the same rule; the lips, the landings and the whoops stay as they are now */
export function ridden(c,p){
  if(!c._y0) return 0; const N=c.N, ds=c.ds, rate=p>0?clamp(c.Tlap/p,0.75,1.6):1, ku=new Float64Array(N), kd=new Float64Array(N), D=new Float64Array(N).fill(99), y0=new Float64Array(N), w=k=>((k%N)+N)%N;
  for(let i=0;i<N;i++) y0[i]=c.y[i]+c.F[i]; bends(c,rate,ku,kd);
  for(const f of c.feats||[]) if(f.k==="whoops") for(let s=f.from-2;s<=f.to+3;s+=ds) D[w(Math.round(s/ds))]=0; for(const q of c.arcs) for(let s=q.a-7;s<=q.b+1.5;s+=ds) D[w(Math.round(s/ds))]=0; away(D,ds,5);
  let y=y0; for(let it=0;it<3;it++){ y=roll(y,kd,-1,ds,D); y=roll(y,ku,1,ds,D); } return lay(c,y,y0); }
/* THE HOLLOWS OF A BUILT TRACK (stadiums, laid out courses): a landing of 55 % ended on the flat within a metre, a mound between two jumps rose from it at 69 % just as suddenly: whoever came down there was struck with 15 to 30 g. A track
   crew's loader leaves a round hollow: the dirt pushes with PV g at most at the speed he rides there (under a flight: what a man rides who did not make it, SHORT of it). Lips, tops and whoops stay as they are. */
const PV=3.0, SHORT=0.82;
export function hollows(c,p){
  if(!c.arcs||!c.arcs.length||c.arcs[0].real) return 0; const N=c.N, ds=c.ds, w=k=>((k%N)+N)%N, rate=p>0?clamp(c.Tlap/p,0.75,1.6):1, ku=new Float64Array(N), kd=new Float64Array(N), D=new Float64Array(N).fill(99), y0=new Float64Array(N), U=new Uint8Array(N);
  for(let i=0;i<N;i++) y0[i]=c.y[i]+c.F[i]; bends(c,rate,ku,kd); for(const q of c.arcs) for(let s=q.a+1;s<=q.b-1;s+=ds) U[w(Math.round(s/ds))]=1;
  for(let i=0;i<N;i++) ku[i]*=PV/PU/(U[i]?SHORT*SHORT:1); for(const f of c.feats||[]) if(f.k==="whoops") for(let s=f.from-2;s<=f.to+3;s+=ds) D[w(Math.round(s/ds))]=0; away(D,ds,4);
  return lay(c,roll(y0,ku,1,ds,D),y0); }
/* a berm stands on the outside of its turn; where a left hander follows a right hander it changed sides from one half metre to the next, still half a metre high (Anaheim, Glendale, Spring Creek: whoever was 3.5 m off the middle was
   lifted by 50 cm in one picture). It runs out before the change and grows again behind it. Every course; returns the number of changes. */
export function berms(c){
  const N=c.N, d=new Float64Array(N).fill(99), w=k=>((k%N)+N)%N; let n=0; if(!c.bank) return 0;
  for(let i=0;i<N;i++){ const j=w(i+1); if((c.k[i]>0)!==(c.k[j]>0)&&Math.max(c.bank[i],c.bank[j])>0.004){ d[i]=d[j]=0; n++; } }
  if(n){ for(let t=0;t<2;t++){ for(let i=0;i<N;i++) d[w(i+1)]=Math.min(d[w(i+1)],d[i]+c.ds); for(let i=N-1;i>=0;i--) d[w(i-1)]=Math.min(d[w(i-1)],d[i]+c.ds); } for(let i=0;i<N;i++) c.bank[i]*=sstep(0,5,d[i]); }
  return n; }
/* the crest before a lip (r3d-jumps.js asks for it when it has chosen a flight): a is the lip, v the drawn speed (m/s), tn the slope the flight begins with, from: no nearer to the last landing than this. Where the face throws him up faster
   than that flight begins and his legs can take (LEGS m/s), it is no lip but the top of a hill (Southwick: 40 % and then level within six metres, a flight that began level, and everybody was hauled down with 20 g): the ground before the lip is
   rounded, as a crew would drag it, so that it lets him down with PD g at most and he comes to the lip climbing the way the flight begins; CUT m come off at the most, and what comes off at the lip runs out within a few metres behind it.
   Returns the metres taken off (0 = a good lip). */
export function crest(c,a,v,tn,from){
  const N=c.N, ds=c.ds, w=k=>((k%N)+N)%N, Y=k=>c.y[w(k)]+c.F[w(k)], ia=Math.round(a/ds), h=Math.max(1,Math.round(0.6/ds)), sl=k=>(Y(k+h)-Y(k-h))/(2*h*ds); let up=-9;
  for(let u=0;u*ds<=8;u++) up=Math.max(up,sl(ia-u)-G*u*ds/(v*v)); if(up*v<=Math.min(UPV,tn*v+LEGS)) return 0;
  const g=Math.min(sl(ia),tn+0.05,UPV/v)*ds, n1=Math.round(22/ds), n2=Math.round(12/ds), M=n1+n2+1, t=new Float64Array(M), k=new Float64Array(M).fill(PD*G/(v*v)), W=new Float64Array(M).fill(1); for(let j=0;j<M;j++) W[j]=Math.min(1,j/8,(M-1-j)/8,from!=null&&j<=n1?clamp(((ia-n1+j)*ds-from)/3,0,1):1);
  for(let j=0;j<M;j++) t[j]=j<=n1?Y(ia-n1+j):Y(ia)+g*(j-n1); const o=roll(t,k,-1,ds,W,1); let cut=0;
  for(let j=0;j<M;j++){ const i=w(ia-n1+j), y=Y(i), q=Math.max(Math.min(y,(c._y0?c._y0[i]:y)-CUT),Math.min(y,o[j]+Math.max(0,j-n1)*ds*0.3*W[j])); if(y-q<0.004) continue; cut=Math.max(cut,y-q); const b=Math.min(c.y[i],q); c.y[i]=b; c.F[i]=q-b; }
  return cut; }
