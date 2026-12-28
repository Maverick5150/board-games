/* MOTOCROSS WAR 3D - TOO SLOW FOR A JUMP (N1, 2026-12-27, step 5: "Physics and motion. The natural flow of things"). VIEW ONLY: the race's order, times and falls are the model's.
   Measured on five courses: a man with nine tenths of the speed a jump was built for comes down on its far side as he should (the tyres meet the dirt at 1 to 3 m/s); one with three quarters of it was flown into the rising FACE of the next mound at 8 to 13 m/s, straight up and
   down: a fall from six metres, and he rode on. On the first lap half of the field was that slow at the big ones: the model lets a man lose his time evenly, metre by metre, the flights too.
   A RIDER DOES NOT LOSE HIS TIME IN THE AIR. He goes for the jump with the speed it needs and is slower where a slow man is slower: on the way into it and out of it, in the turns.
     askOf(c)          once, when the course is made: S, metre by metre: how the metres a slower man gains in every flight are given back between the flights, as evenly as it goes (least acceleration; 0 on the line and on the start road)
     ahead(c, D, p)    a man at the pace p (1 = the lap's own speed) at the distance D: how far (m) he is ahead of (+) or behind (-) an even loss of time: never more than about MOST metres, on the line 0
     softly(C,A,lat,p) what is still too slow does not try it: he soaks the lip up with his legs and arms (his own weight stays low while the bike comes up under him) and comes down where that hurts least */
import {clamp} from "./r3d-util.js";
const G=9.81, SOAK=0.40, GOOD=0.95, MOST=3.6, SOFT=3.2;   /* (SOFT: m/s across the dirt, what fork and shock take without a word) */
/* the smallest share of its speed (v, m/s) with which a jump can still be landed on the far side: with that, and all that is quicker, the tyres meet the dirt at less than about 3.6 m/s (a short hop over a low mound: any speed will do) */
function needOf(c,q,v){ const K=(typeof window!=="undefined"?window:globalThis).MXWar.Course, g=u=>K.ground(c,q.a+u,0), y0=g(0), m=q.tan, hit=f=>{ const V=v*f; let b=99; for(const t of [m,m-0.10,m*(1-SOAK)]){ let x=1.5; while(x<q.b-q.a+14&&y0+x*t-G*x*x/(2*V*V)>g(x)) x+=0.5; if(x>2.6) b=Math.min(b,V*((g(x+0.4)-g(x-0.4))/0.8-(t-G*x/(V*V)))); } return b; };
  const lim=Math.max(3.6,hit(1)+0.6); let f=0.95; while(f>0.7&&hit(f)<=lim) f-=0.05; return hit(f)<=lim?f:f+0.05; }
export function askOf(c){
  c.ask=null; const L=c.L, D1=c.D1||0, Ls=c.Ls||0, jo=c.join||0, k1=c.k1||1, arcs=c.arcs||[]; if(!arcs.length||!(D1>10)) return;
  const rt=c.rate||1, hurt=arcs.map(q=>needOf(c,q,q.vx*rt)>0.8); if(!hurt.some(x=>x)) return;
  const n=Math.ceil(D1+3*L)+2, W=new Float32Array(n), a0=new Float64Array(n), a1=new Float64Array(n), a2=new Float64Array(n), S=new Float64Array(n), T=new Uint8Array(n), lay=(a,b,h)=>{ for(let k=Math.max(0,Math.round(a-2.5));k<Math.min(n-1,Math.round(b+1.5));k++) if(h||!(W[k]>0)){ W[k]=0.1; T[k]=h?1:0; } };   /* (T: 1 = a jump that needs its speed, 0 = any other: there he keeps the pace he has) */
  arcs.forEach((q,i)=>{ const d=q.b-q.a, x=((q.a-jo)%L+L)%L/k1; if(Ls+x+d<D1+1) lay(Ls+x,Ls+x+d,hurt[i]); for(let a=D1+q.a-L;a<n;a+=L) if(a>D1-d) lay(a,a+d,hurt[i]); });
  for(let k=0;k<n;k++) a0[k]=k<Ls+3?1:3e-7; for(const D of [D1,D1+L,D1+2*L,D1+3*L]){ const i=Math.floor(D), u=D-i; if(i+1<n){ a0[i]+=10*(1-u)*(1-u); a1[i]+=10*u*(1-u); a0[i+1]+=10*u*u; } }
  for(let k=0;k<n-1;k++) if(W[k]>0){ a0[k]+=W[k]; a0[k+1]+=W[k]; a1[k]-=W[k]; if(T[k]){ S[k]-=W[k]; S[k+1]+=W[k]; } } for(let k=1;k<n-1;k++){ a0[k-1]+=1; a0[k]+=4; a0[k+1]+=1; a1[k-1]-=2; a1[k]-=2; a2[k-1]+=1; }
  /* (a band matrix, two off the diagonal: L D L') */
  for(let k=0;k<n;k++){ if(k>1) a0[k]-=a2[k-2]*a2[k-2]*a0[k-2]; if(k>0){ a0[k]-=a1[k-1]*a1[k-1]*a0[k-1]; a1[k]-=a2[k-1]*a1[k-1]*a0[k-1]; } a1[k]/=a0[k]; a2[k]/=a0[k]; }
  for(let k=0;k<n;k++) S[k]-=(k>0?a1[k-1]*S[k-1]:0)+(k>1?a2[k-2]*S[k-2]:0); for(let k=n-1;k>=0;k--) S[k]=S[k]/a0[k]-(k+1<n?a1[k]*S[k+1]:0)-(k+2<n?a2[k]*S[k+2]:0);
  /* (the most of it within 60 m, evened: where it is a lot a man takes less of it) */
  const M=new Float64Array(n), out=q=>{ const o=new Float32Array(q[1]*2); for(let i=0;i<q[1];i++){ const x=Math.min(n-1.001,q[0](i)), k=Math.floor(x), u=x-k; o[2*i]=S[k]+(S[k+1]-S[k])*u; o[2*i+1]=M[k]+(M[k+1]-M[k])*u; } return o; }; for(let k=0;k<n;k++){ let m=0; for(let j=Math.max(0,k-60);j<Math.min(n,k+61);j+=3) m=Math.max(m,Math.abs(S[j])); M[k]=m; } { const B=M.slice(); let s=0, w=0; for(let k=-30;k<n;k++){ if(k+30<n){ s+=B[k+30]; w++; } if(k-31>=0){ s-=B[k-31]; w--; } if(k>=0) M[k]=s/w; } }
  const nl=Math.ceil(L)+1; c.ask={one:out([i=>i,Math.ceil(D1)+1]),lap:out([i=>D1+L+i,nl])}; }
export function ahead(c,D,p){ const K=c.ask; if(!K||!(p<GOOD)||D<=0) return 0; const g=GOOD/Math.max(0.6,p)-1; let x=D, T=K.one; if(D>=c.D1){ x=(D-c.D1)%c.L; T=K.lap; } const n=T.length/2, i=Math.min(n-2,Math.floor(x)), u=Math.min(1,x-i), s=T[2*i]+(T[2*i+2]-T[2*i])*u, m=(T[2*i+1]+(T[2*i+3]-T[2*i+1])*u)*g/MOST, q=m*m; return g*s/Math.sqrt(Math.sqrt(1+q*q)); }
/* p = the flight as it was planned {d, tan, v, ya}: the same, or, when it would come down hard or asks more of his legs than they have, the one that comes down softest.
   What a man can do at the lip: his legs and arms take up to TAKE m/s of the climb out of the bike, or give it up to GIVE more (never more than the steepest part of the ramp and a little): the ground under the flight is read once, every quarter of a metre */
const TAKE=2.6, GIVE=1.3, LEGS=16, LATE=7, GN=180, GY=new Float64Array(GN);
export function softly(C,A,lat,p){
  const K=(typeof window!=="undefined"?window:globalThis).MXWar.Course, V=p.v, m=A.tan, n=Math.min(GN-1,Math.ceil((Math.max(p.d,A.b-A.a)+14)*4)); for(let k=0;k<=n;k++) GY[k]=K.ground(C,A.a+k*0.25,lat);
  if(A.face==null){ let f=m; for(let u=-3;u<0.6;u+=0.25) f=Math.max(f,(K.ground(C,A.a+u+0.25,0)-K.ground(C,A.a+u-0.25,0))/0.5); A.face=f; }
  const g=u=>{ const x=clamp(u*4,0,n-0.001), k=Math.floor(x); return GY[k]+(GY[k+1]-GY[k])*(x-k); }, k2=G/(2*V*V), ya=p.ya, hard=(u,t)=>V*((g(u+0.4)-g(u-0.4))/0.8-(t-2*k2*u)), lo=m-Math.max(0.06,Math.min(TAKE/V,0.7*m)), hi=m+Math.max(0.10,Math.min(GIVE/V,A.face+0.05-m));
  const cost=(h,t,x)=>Math.max(0,h)+Math.max(0,h-SOFT)+Math.max(0,h-6)+2*Math.abs(t-m)-0.02*x, h0=hard(p.d,p.tan), out=Math.max(0,lo-p.tan,p.tan-hi); if(!(h0>SOFT)&&out<0.005) return p;
  let b=null, bc=out<0.005?cost(h0,p.tan,p.d)-0.25:1e9; for(let t=hi;t>=lo-1e-6;t-=0.01){ let x=1.5; while(x*4<n-2&&ya+x*t-k2*x*x>g(x)) x+=0.25; if(x<2.5) continue; for(let q=0;q<4;q++){ const y=ya+(x-0.05)*t-k2*(x-0.05)*(x-0.05); if(y>g(x-0.05)) break; x-=0.05; }
    const c=cost(hard(x,t),t,x); if(c<bc){ bc=c; b={d:x,tan:t,v:V,ya:ya}; } }
  /* (hard whatever he does at this lip: at RedBud a man at three quarters of the pace flew off the first top into the wall of the next, 8 m/s. He does not leave the ground here: his legs give way over the rounded top, the wheels stay on the dirt (he can follow what falls away under him with
     gravity and LEGS), and he leaves it further on, where it points lower, and comes down in front of the wall: then he rides up it) */
  if(!b||bc>SOFT+1){ let m0=A.face; for(let dx=0.5;dx<=LATE;dx+=0.5){ const m1=(g(dx+0.75)-g(Math.max(0,dx-0.75)))/(0.75+Math.min(0.75,dx)), y0=g(dx); if((m0-m1)*V*V/0.5>1.2*(G+LEGS)) break; m0=m1; if(m1<-0.12) break;
      for(let t=m1+0.02;t>=m1-1.3/V;t-=0.02){ let x=1; while((dx+x)*4<n-2&&y0+x*t-k2*x*x>g(dx+x)) x+=0.25; if(x<1.8) continue; const h=V*((g(dx+x+0.4)-g(dx+x-0.4))/0.8-(t-2*k2*x)), c=Math.max(0,h)+Math.max(0,h-SOFT)+Math.max(0,h-6)+2*Math.abs(t-m1)-0.02*x+0.12*dx+0.4; if(c<bc-0.6){ bc=c+0.6; b={d:x,tan:t,v:V,ya:y0,dx:dx}; bc=c; } } } }
  return b||p; }
