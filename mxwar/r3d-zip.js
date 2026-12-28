/* MOTOCROSS WAR 3D - THE START CLOSES LIKE A ZIP (N1, 2026-12-28; the CEO: "the riders shouldn't be able to go through other riders ... physics is the #1 important thing in this game. Physics and motion. The natural flow of things"). VIEW ONLY: who is
   where at which time stays the race's; this says only which way each man gets there.
   Twenty-two men leave the gate side by side, 90 centimetres from the middle of one bike to the middle of the next, on a road that is half as wide four seconds later. Every rule the picture had for it looked at two men at a time, as they stood in that
   moment: each pair was kept apart, the next one paid for it, and in the first three seconds bikes stood 20 to 50 cm deep in each other. A real field sees the funnel from the gate: who has no road left beside his neighbour shuts the gas early and falls in
   behind him, and nobody has to jump aside.
   When the gate drops the race knows its first ten seconds: how far along the road every man will be at every moment. So the whole field is planned together, once, before it leaves (on a copy of the race; the race itself is not touched):
   1. files: as many men side by side as the road has room for, one file for every PR.SP metres; where it closes in, two neighbouring files become one, the two for whom it costs the least way; in a file they ride in the race's own order, wheel to wheel;
   2. along the road: who has to fall in behind falls back early and slowly (PR.FALL m/s at the most), and gets nothing for free: everything it costs him is his setback, made up later at the usual pace;
   3. across the road: one smooth line in time for every man, from his place at the gate to his place in the row, all of them at once: beside each other as far apart as their two bodies need there as they really stand (turned in the bend, steering
      across: r3d-solid.js has the same bodies), inside the road's edges.
   4. who still has no room beside his neighbour then (the road is too narrow for both as they stand there) falls back until he has it, and with him whoever rides behind him; and 3 once more.
   createZip(o) = that plan; createStart(o) = the race's side of it: it makes the plan while the riders stand at the gate, a few milliseconds of every picture; at the drop it looks whether the race really is the one it was made for (else it makes it anew,
   within the first two seconds); it leads every man until the road has its last width (then the lap's own rules take him over, with the speed and the direction he has), and lets go at once of who falls, of the man he falls with and of everybody
   behind a man on the ground. What the solid bikes (r3d-solid.js) move a man off his plan fades away in half a second. ES module; the plan is made once per race, nothing is allocated in a picture; the same start on every screen and at every frame rate.
   THE PLAN GOES ON (2026-12-28). On most tracks the field is still in the first or the second bend when those ten seconds are over, and there the plan stopped (Daytona: 22 men in a hairpin, a front wheel 26 cm deep in the next man's bike). One second
   before they are over the race decides the next 3.8 s, and so on; each time the plan gets another leg: it begins exactly on the path of the leg before (its first steps are that one's last, so nobody sees the join), with the places the race now really has,
   until the last man is through, and through means behind the bend, on straight ground (lastOf). A leg is the same whenever and however often it is made.
   A PLAN IS KEPT (the last few races of the day): a replay of a start, in the show after the race or before the next one, or a jump of the clock inside it, rides the plan the start was ridden by, from any moment on; only where there is none (the page was
   loaded anew) it is made, at the cut, in one go. */
import {joinOn} from "./r3d-startroad.js";
export const PR={SP:1.0,FALL:1.8,IT:12,SW:3,WD:0.85,RE:3,LEN:2.50,LENV:0.03,END:3,GAS:9,BRK:10,GAR:10,BRR:11,RIDE:12,FIX:16,ITF:8,DEEP:0.05,SIDE:0.45,AH:2,ITL:8,UP:0.8,TOP:1.15,SOFT:0.08,HARD:5};   /* SP: metres of road a man needs beside the next; FALL: m/s; IT, SW, RE: rounds; WD: the room from middle to middle, side by side; LEN + LENV x speed: the same one behind the other; END: steps after the last man is through; GAS, BRK: m/s2, no bike pulls or brakes harder once it is off the gate (GAR, BRR: the same on the way it really has in the end), RIDE: rounds for it; FIX: rounds of step 4 at the most, ITF: and of step 3 after each, DEEP: m, what they may lack before it; SIDE: so much of his speed may go across the road; AH: so many seconds past what the race knows are planned too, that nobody runs into the bend behind it; ITL: rounds of step 3 for a further leg (it begins with the lines of the one before); UP: the room of two upper bodies, elbows out, TOP: how high they are over the dirt: a man who leans more than the one inside of him comes over him with his shoulders; SOFT: m, what they may lack of that; HARD: the last rounds of step 3 look at the bikes only */
const TAU=Math.PI*2, DT=0.2, KEEP=4, HA=0.78, BACK=1.5, RAMP=1.6, cl=(x,a,b)=>x<a?a:x>b?b:x;   /* (KEEP: the first 0.8 s everybody rides straight on; HA: half the straight part of a body) */
/* where the race will have him after the last moment it knows (pr(i,t): how much of the lap he has done): on with the pace of his last second, nobody much quicker or slower than the middle of the field */
export function onward(pr,n,know){ const T=know-0.02, a=[], r=[]; for(let i=0;i<n;i++){ a.push(pr(i,T)); r.push((a[i]-pr(i,T-0.8))/0.8); } const m=r.slice().sort((x,z)=>x-z)[n>>1]; return (i,t)=>t<=T?pr(i,t):a[i]+cl(r[i],0.8*m,1.15*m)*(t-T); }
/* where the plan ends (m): at l, or behind the bend l lies in or that begins within 12 m of it: on straight ground, and 2 m before the first jump */
export function lastOf(l,road,lip){ let D=l; for(let r=0;r<3;r++){ let a=-1; for(let u=D-1;u<=D+12;u++) if(Math.abs(road(u).k)>0.035){ a=u; break; } if(a<0) break; while(a<l+100&&Math.abs(road(a).k)>0.015) a++; D=a+2; } return Math.max(l,Math.min(D,lip-2)); }
/* o = {n, lat(i) his place at the gate, use = the row's half width, dl(i,t) where the race has him, lim(D,e) the road's edges, road(D) = its middle there {x, z, th, k}, know = the seconds the race knows, far = dl goes on after them (onward), end = where the plan ends (m); for a further leg: t0 = the time of its first step, from = the leg before (its steps from t0 on, KEEP of them, are this one's first)} */
export function createZip(o){
  const n=o.n, F=k=>new Float32Array(k), t0=o.t0||0, gv=o.from||null, HX=gv?KEEP:5; const know=o.know; let Q=Math.max(0,Math.min(75,Math.floor((know+(o.far?PR.AH:0)-0.25-t0)/DT+1e-6))), W=Q+1; if(!(Q>(gv?KEEP+4:12)&&n>1&&n<200)) return null; const IT=gv?PR.ITL:PR.IT, g0=gv?Math.round((t0-gv.t0)/DT):0, G0=gv?gv.Q:0; if(gv&&(gv.n!==n||g0+KEEP>G0)) return null;
  const y=F(n*W), b=F(n*W), R=F(n*W), p=F(n*W), fi=new Uint8Array(n*W), rank=new Uint8Array(n), S=[], U=F(n); let X=F(n*W), V=F(n*W), B=F(n*W), lo=F(n*W), hi=F(n*W), K=F(n*W), P=F(n*W), E=F(n*W), H=F(n*W), gx=F(n*W), gz=F(n*W), gh=F(n*W), tmp=F(W), ru=F(W), tmpM=F(n*W), ord=Array.from({length:n},(_,i)=>i), pa=null, pb=null, pq=null, pw=null, pd=null, pk=null, pz=null, np=0, na=0, thru=false;
  const at0=(A,i,q)=>A[i*(G0+1)+g0+q], seats=Array.from({length:n},(_,i)=>i).sort(gv?(a,c)=>at0(gv.y,a,KEEP)-at0(gv.y,c,KEEP)||a-c:(a,c)=>o.lat(a)-o.lat(c)||a-c);   /* (at0: what the leg before has at this one's step q; seats: from the left to the right) */
  /* a file at step q, the first man first: how far each has to stay behind his place (and the sum of the squares: what the file costs) */
  const queue=(L,q,yr,put)=>{ let h=1e9, c=0; for(let k=0;k<L.length;k++){ const i=L[k], x=X[i*W+q], g=cl(1-o.road(Math.max(0,Math.min(x,h-3))).k*yr,0.5,1.5), w=Math.min(x,h-(PR.LEN+PR.LENV*V[i*W+q]*g)/g), d=x-w; if(put){ B[i*W+q]=d; fi[i*W+q]=put-1; } c+=d*d; h=w; } return c; };
  const even=(i,D)=>{ const A=Math.max(-o.use,o.lim(D,0)), B=Math.min(o.use,o.lim(D,1)); return A+U[i]*(B-A); };   /* (his place in the row, the row squeezed evenly into the road) */
  for(let i=0;i<n;i++){ if(!gv) U[i]=(o.lat(i)+o.use)/(2*o.use); else { const D=Math.max(0,at0(gv.p,i,KEEP)), A=Math.max(-o.use,o.lim(D,0)), B=Math.min(o.use,o.lim(D,1)); U[i]=cl((at0(gv.y,i,KEEP)-A)/Math.max(0.5,B-A),0,1); } }
  const join=(A,B)=>{ const L=A.concat(B); L.sort((x,z)=>rank[x]-rank[z]); return L; };
  /* he falls back early, slowly and smoothly (B: how far behind the place where he could be he has to be, b: how far he is), and where that puts him */
  function easy(e){ for(let q=0;q<W;q++) b[e+q]=B[e+q]; for(let q=Q-1;q>=0;q--) b[e+q]=Math.max(b[e+q],b[e+q+1]-PR.FALL*DT); for(let q=1;q<W;q++) b[e+q]=Math.max(b[e+q],b[e+q-1]-BACK*DT); if(!gv) for(let q=0;q<W;q++){ const x=Math.max(0,q-KEEP+1.5)*DT; b[e+q]=Math.min(b[e+q],RAMP*x*x); }
    else { const i=e/W, c0=at0(gv.b,i,KEEP), v0=(c0-at0(gv.b,i,KEEP-1))/DT; for(let q=0;q<=KEEP;q++) b[e+q]=at0(gv.b,i,q); for(let q=KEEP+1;q<W;q++){ const x=(q-KEEP)*DT, m=c0+v0*x, h=RAMP*x*x; b[e+q]=Math.max(0,m-h,Math.min(b[e+q],Math.max(0,m+h))); } }   /* (a further leg: on from how far behind he is and how quickly that grows) */
    for(let k=0;k<2;k++){ for(let q=0;q<W;q++) tmp[q]=b[e+q]; for(let q=gv?KEEP+1:KEEP;q<W;q++){ let s=0; for(let d=-2;d<=2;d++) s+=tmp[Math.max(0,Math.min(Q,q+d))]*(3-Math.abs(d)); b[e+q]=s/9; } if(!gv) for(let q=0;q<KEEP;q++) b[e+q]=0; }
    for(let q=0;q<W;q++){ p[e+q]=X[e+q]-b[e+q]; const D=Math.max(0,p[e+q]); lo[e+q]=o.lim(D,0); hi[e+q]=o.lim(D,1); const f=o.road(D); K[e+q]=f.k; gx[e+q]=f.x; gz[e+q]=f.z; gh[e+q]=f.th; } }
  function *work(){
    for(let q=0;q<W;q++){ let m=1e9; for(let i=0;i<n;i++){ const x=X[i*W+q]=o.dl(i,t0+q*DT); m=Math.min(m,gv?x-at0(gv.b,i,KEEP)-at0(gv.R,i,KEEP):x); }   /* (a further leg knows how far behind the race's own place each of them rides: the last man of the queue in Daytona's second hairpin, 10 m behind it, was let go by the clock in the middle of the bend, at a walk) */
      if(m>o.end+3&&q>(gv?KEEP+2:14)&&t0+q*DT<o.know+0.3) thru=true; if(thru&&q+PR.END<Q){ const w=q+PR.END+1; for(let u=q+1;u<w;u++) for(let i=0;i<n;i++) X[i*W+u]=o.dl(i,t0+u*DT); for(let i=0;i<n;i++) for(let u=0;u<w;u++) X[i*w+u]=X[i*W+u]; W=w; Q=w-1; break; } if(thru) break; yield; }   /* (the last man is through: no more of it is needed) */
    for(let i=0;i<n;i++) for(let q=0;q<W;q++){ const a=Math.max(0,q-1), c=Math.min(Q,q+1); V[i*W+q]=(X[i*W+c]-X[i*W+a])/((c-a)*DT); }
    seats.slice().sort((a,c)=>X[c*W+Q]-X[a*W+Q]||a-c).forEach((i,k)=>{ rank[i]=k; });
    if(!gv) for(const i of seats) S.push([i]); else { let m=0; for(let i=0;i<n;i++) m=Math.max(m,at0(gv.fi,i,KEEP)); for(let l=0;l<=m;l++){ const L=seats.filter(i=>at0(gv.fi,i,KEEP)===l); if(L.length) S.push(join(L,[])); } }   /* (a further leg: the files as they are, each in the order the race has now) */
    /* what his bike can do: the race's pace steps up here and there (out of the first turn by 5 m/s in a fifth of a second): he pulls away and brakes as hard as a bike can (over the ground: round the outside of a bend his way is longer) and is that little behind (R; X: from here on where he can be, b: what that costs him) */
    for(let i=0;i<n;i++){ const e=i*W; let x1=gv?X[e]-at0(gv.R,i,0):X[e], u=0; for(let q=0;q<W;q++) R[e+q]=X[e+q]; X[e]=x1; for(let q=1;q<W;q++){ const D=Math.max(0,x1), g=tmp[q-1]=cl(1-o.road(D).k*(gv&&q<=KEEP+1?at0(gv.y,i,q-1):even(i,D)),0.6,1.6), x=q>HX?Math.min(R[e+q],x1+(u+PR.GAS*DT)/g*DT):gv?R[e+q]-at0(gv.R,i,q):R[e+q]; u=(x-x1)/DT*g; X[e+q]=x1=x; } tmp[Q]=tmp[Q-1];
      for(let q=0;q<W;q++) ru[q]=X[e+q]; soft(PR.GAS,PR.BRK); for(let q=0;q<W;q++) R[e+q]-=X[e+q]=ru[q]; yield; }
    /* 1: the files */
    for(let q=0;q<W;q++){ let f=0; for(let i=0;i<n;i++) f=Math.max(f,X[i*W+q]); const A=o.lim(f,0), B=o.lim(f,1), fit=Math.max(1,Math.min(n,Math.floor((B-A)/PR.SP+1))), at=(l,m)=>A+(B-A)*(m>1?l/(m-1):0.5);
      while(S.length>fit){ const m0=S.length; let l0=0, bst=1e9, J=null; for(let l=0;l+1<m0;l++){ const m=join(S[l],S[l+1]); let k=0; for(let z=0;z<3;z++){ const u=Math.min(Q,q+z*(3+2*z)); k+=queue(m,u,at(l,m0-1))-queue(S[l],u,at(l,m0))-queue(S[l+1],u,at(l+1,m0)); } if(k<bst){ bst=k; l0=l; J=m; } } S.splice(l0,2,J); }
      S.forEach((L,l)=>queue(L,q,at(l,S.length),l+1)); yield; }
    /* 2: along the road: early, slowly, smoothly; y starts as his place in the row, squeezed evenly */
    for(let i=0;i<n;i++){ const e=i*W; easy(e); for(let q=0;q<W;q++) y[e+q]=gv&&g0+q<=G0-(q>KEEP?3:0)?at0(gv.y,i,q):q<=KEEP?o.lat(i):even(i,Math.max(0,p[e+q])); yield; }
    /* 3: across it */
    yield* pairs(); yield* sides(IT);
    /* 4: along it once more */
    for(let f=0;f<PR.FIX;f++){ let c=false; for(let i=0;i<n;i++) if(ride(i*W)) c=true; yield; if(back()) c=true; if(!c) break; yield; yield* pairs(); yield* sides(PR.ITF); }
    X=V=B=lo=hi=K=P=E=H=gx=gz=gh=tmp=ru=tmpM=ord=pa=pb=pq=pw=pd=pk=pz=o=null; }   /* (what is left: y, b, R, p, the files) */
  /* a way along the road (ru, m at every step; tmp: metres of ground to a metre of it) with no more gas (G m/s2) and brakes (B) than a bike has: he is there later, never sooner; only at the beginning of a further leg, where the race slows down at once and
     his first steps are given, he rolls on a little further than it says */
  function soft(G,B){ const u=ru, g=tmp; let ch=false; G*=DT*DT; B*=DT*DT;
    if(gv){ let v=(u[HX]-u[HX-1])*g[HX-1], x=u[HX]; for(let q=HX+1;q<W;q++){ v-=B; if(!(v>0.3)) break; x+=v/g[q-1]; if(!(x>u[q])) break; u[q]=x; ch=true; } }
    for(let t=0;t<PR.RIDE;t++){ let c=false; for(let q=Q-2;q>=HX;q--){ const d=(u[q+1]-u[q])*g[q]-(u[q+2]-u[q+1])*g[q+1]-B; if(d>1e-4){ u[q+1]-=d/(g[q]+g[q+1]); c=true; } }   /* (brakes: the later he is there the softer) */
      for(let q=gv?HX-1:HX;q<Q-1;q++){ const d=(u[q+2]-u[q+1])*g[q+1]-(u[q+1]-u[q])*g[q]-G; if(d>1e-4){ u[q+2]-=d/g[q+1]; c=true; } } if(!c) break; ch=true; }   /* (gas) */
    return ch; }
  /* gas and brakes once more, on the way he really has now (inside the bend or out, and what falling back costs him): what is too much he does not get (R) */
  function ride(e){ let m=0, x0=0, z0=0; for(let q=0;q<W;q++){ const a=e+q, h=gh[a], x1=gx[a]-Math.sin(h)*y[a], z1=gz[a]+Math.cos(h)*y[a]; ru[q]=p[a]; if(q){ const D=p[a]-p[a-1], x=x1-x0, z=z1-z0; tmp[q-1]=D>0.25?cl(Math.sqrt(x*x+z*z)/D,0.4,1.8):1; } x0=x1; z0=z1; } tmp[Q]=tmp[Q-1];   /* (measured on the ground: the bend the lane says it has is a smoothed one) */
    if(!soft(PR.GAR,PR.BRR)) return false; for(let q=0;q<W;q++) m=Math.max(m,Math.abs(p[e+q]-ru[q])); if(m<0.02) return false; for(let q=0;q<W;q++){ const d=p[e+q]-ru[q]; X[e+q]-=d; R[e+q]+=d; } easy(e); return m>0.05; }
  /* who is beside whom (not two who have a third man between them: he keeps them apart) */
  function *pairs(){ let m=0; const cap=Math.min(n*(n-1)/2,n*10)*W, N=new Uint8Array(n*n); if(!pa){ pa=new Uint8Array(cap); pb=new Uint8Array(cap); pq=new Uint8Array(cap); pw=F(cap); pd=F(cap); pk=F(cap); pz=new Uint32Array(cap); }
    for(let q=KEEP+1;q<W;q++){ if(q%12===0) yield; for(let j=0;j<n;j++) for(let k=j+1;k<n;k++){ const d=Math.abs(p[seats[j]*W+q]-p[seats[k]*W+q]); N[j*n+k]=d<1.3?2:d<4.5?1:0; }
      for(let j=0;j<n;j++) for(let k=j+1;k<n;k++){ if(!N[j*n+k]) continue; let hid=false; for(let h=k-1;h>j&&!hid;h--) hid=N[j*n+h]===2&&N[h*n+k]===2; if(hid||m>=cap) continue; const u=seats[j]*W+q, v=seats[k]*W+q, g=p[u]-p[v], g1=(g+p[u-1]-p[v-1])*0.5, g2=q<Q?(g+p[u+1]-p[v+1])*0.5:g, f=g>0?cl(Math.min(g1,g2)/g,0,1):g<0?cl(Math.max(g1,g2)/g,0,1):0; pa[m]=seats[j]; pb[m]=seats[k]; pq[m]=q; if(g>1.2||g<-1.2){ let t=gh[u]-gh[v]; t-=TAU*Math.round(t/TAU); const x=gx[u]-gx[v], z=gz[u]-gz[v], l=Math.sqrt(x*x+z*z)*(1+t*t/24)*(g>0?1:-1); pd[m]=l*f; pk[m]=t/l; } else { pd[m]=g*f; pk[m]=(K[u]+K[v])*0.5; } m++; } } np=m; }   /* (pd: how far apart along the road on the ground, the least of it half a step before and after: one who flies past another is beside him between two steps; pk: the bend between them) */
  const heads=()=>{ for(let i=0;i<n;i++){ const e=i*W; for(let q=0;q<W;q++){ const a=Math.max(0,q-1), c=Math.min(Q,q+1), vy=(y[e+c]-y[e+a])/((c-a)*DT), g=cl(1-K[e+q]*y[e+q],0.4,1.8), v=Math.max(3,(p[e+c]-p[e+a])/((c-a)*DT)*g); P[e+q]=Math.atan(vy/v); H[e+q]=cl(Math.atan(v*v*K[e+q]/g/9.81)*0.84+cl((y[e+c]-2*y[e+q]+y[e+a])/(DT*DT)*0.06,-0.2,0.2),-1,1); if(q<Q) E[e+q]=DT*cl(PR.SIDE*(p[e+q+1]-p[e+q])/DT*cl(1-K[e+q]*y[e+q],0.4,1.8),0.3,6.5); } } };
  /* the room a pair needs across the road: two bodies pd metres apart along it (over the ground of the bend), turned the way they ride, more when they are turned against each other; round their ends less, past them none */
  const width=z=>{ const w=wide(z), d=Math.abs(pd[z]); if(d>1) return w; const s=H[pa[z]*W+pq[z]], t=H[pb[z]*W+pq[z]], m=(s+t)*0.5, m2=m*m, h=(PR.UP+PR.TOP*(s-t))/(1-m2*0.5+m2*m2/24)*(d<0.55?1:(1-d)/0.45); return h>w?h:w; };
  const wide=z=>{ const u=pa[z]*W+pq[z], v=pb[z]*W+pq[z], d=-pd[z]*cl(1-pk[z]*(y[u]+y[v])*0.5,0.4,1.8); if(d>3.2||d<-3.2) return 0; const h=(P[u]+P[v])*0.5, h2=h*h, s=h*(1-h2/6), c=1-h2*0.5+h2*h2/24, w=PR.WD+HA*Math.min(0.6,Math.abs(P[u]-P[v]+pk[z]*pd[z]));
    let y0=(w+d*s)/c; const a=d*c+y0*s, e=Math.abs(a)-2*HA; if(e>=w) return 0; if(e>0) y0=(Math.sqrt(w*w-e*e)+d*s)/c; return y0>0?y0:0; };
  function *sides(IT){ for(let t=0;t<IT;t++){
      for(let i=0;i<n;i++){ const e=i*W; for(let q=KEEP+1;q<W;q++){ const m1=y[e+q-1], m2=y[e+q-2], p1=q<Q?y[e+q+1]:2*y[e+q]-m1, p2=q+2<=Q?y[e+q+2]:2*p1-y[e+q]; y[e+q]+=((4*(m1+p1)-m2-p2)/6-y[e+q])*0.6; } } yield;   /* (as smooth as it may be ...) */
      if(t%PR.RE===0||t===IT-PR.HARD||t>=IT-2){ heads(); na=0; for(let z=0;z<np;z++){ const d=y[pb[z]*W+pq[z]]-y[pa[z]*W+pq[z]]; if(d>2) continue; const w=t<IT-PR.HARD?width(z):wide(z); if(w>0&&w-d>-0.5){ pw[z]=w; pz[na++]=z; } } yield; }   /* (pz: the pairs that are near each other) */
      for(let r=0;r<PR.SW;r++){ for(let z=0;z<na;z++){ const p=pz[r&1?na-1-z:z], u=pa[p]*W+pq[p], v=pb[p]*W+pq[p], g=(pw[p]-(y[v]-y[u]))*0.5; if(g>0){ y[u]-=g; y[v]+=g; } }   /* (... and as far apart as it must be) */
        for(let u=0;u<n;u++) for(let q=KEEP+1;q<Q;q++){ const e=u*W+q, d=y[e+1]-y[e], m=E[e]; if(d>m){ const g=(d-m)*0.5; y[e]+=g; y[e+1]-=g; } else if(d<-m){ const g=(-d-m)*0.5; y[e]-=g; y[e+1]+=g; } }   /* (a bike goes sideways only by riding forwards) */
        for(let u=0;u<n;u++) for(let q=KEEP+1;q<W;q++){ const e=u*W+q; if(y[e]<lo[e]) y[e]=lo[e]; else if(y[e]>hi[e]) y[e]=hi[e]; } yield; } } }
  /* how much further back each man has to be at every step so that everybody has his room; false: nobody */
  function back(){ let any=false; const M=tmpM, h=PR.DEEP, end=(o.know+0.4-t0)/DT; M.fill(0); heads();
    for(let z=0;z<np;z++){ const u=pa[z]*W+pq[z], v=pb[z]*W+pq[z], have=y[v]-y[u]; if(pq[z]>end||!(wide(z)-have>h||width(z)-have>PR.SOFT)) continue; const d0=pd[z], sg=d0>=0?1:-1; let e=0.1; for(;e<2;e+=0.1){ pd[z]=d0+sg*e; if(wide(z)-have<=0.5*h&&width(z)-have<=0.5*PR.SOFT) break; } pd[z]=d0; const w=sg>0?v:u; e+=0.05; if(e>M[w]){ M[w]=e; any=true; } }
    if(!any) return false;
    for(let q=KEEP+1;q<W;q++){ ord.sort((a,c)=>p[c*W+q]-M[c*W+q]-p[a*W+q]+M[a*W+q]); for(let k=1;k<n;k++){ const u=ord[k]*W+q; for(let j=k-1;j>=0;j--){ const v=ord[j]*W+q, g=p[v]-M[v]-p[u]+M[u]; if(g>4) break; if(Math.abs(y[u]-y[v])>0.6||p[v]<p[u]) continue; if(g<2.45) M[u]+=2.45-g; } } }   /* (whoever rides behind him makes room too) */
    for(let i=0;i<n;i++){ const e=i*W; let m=0; for(let q=0;q<W;q++) m=Math.max(m,M[e+q]); if(m>0){ for(let q=0;q<W;q++) B[e+q]+=M[e+q]; easy(e); } }
    return true; }
  let G=work();
  return { n, t0, b, y, R, p, fi, rank, files:S, get Q(){ return Q; }, know, get last(){ return Math.min(t0+(Q-2)*DT,know); }, get far(){ return t0+(Q-2)*DT; }, get thru(){ return thru; }, pairs:()=>np, ready:()=>!G,
    work(ms){ const c0=performance.now(); while(G&&performance.now()-c0<ms) if(G.next().done) G=null; return !G; },
    /* where he is at t: q.y, vy, ay across the road, q.x along it, q.b, vb behind his place (cubic splines through the plan's steps: position, speed and pull without a corner); false: past the plan's end */
    at(i,t,q){ if(G) return false; const x=(t-t0)/DT, k=Math.floor(x); if(k<0||k+2>Q) return false; const u=x-k, e=i*W+k, m=k>0?e-1:e, w0=(1-u)*(1-u)*(1-u)/6, w1=(3*u*u*u-6*u*u+4)/6, w2=(1+3*u+3*u*u-3*u*u*u)/6, w3=u*u*u/6, d0=-(1-u)*(1-u)/2, d1=(3*u*u-4*u)/2, d2=(1+2*u-3*u*u)/2, d3=u*u/2;
      q.y=w0*y[m]+w1*y[e]+w2*y[e+1]+w3*y[e+2]; q.vy=(d0*y[m]+d1*y[e]+d2*y[e+1]+d3*y[e+2])/DT; q.ay=((1-u)*y[m]+(3*u-2)*y[e]+(1-3*u)*y[e+1]+u*y[e+2])/(DT*DT); q.x=w0*p[m]+w1*p[e]+w2*p[e+1]+w3*p[e+2]; q.b=w0*(b[m]+R[m])+w1*(b[e]+R[e])+w2*(b[e+1]+R[e+1])+w3*(b[e+2]+R[e+2]); q.vb=(d0*(b[m]+R[m])+d1*(b[e]+R[e])+d2*(b[e+1]+R[e+1])+d3*(b[e+2]+R[e+2]))/DT; return true; } }; }

/* o = {MX, on(), G(), C(), rs(), n(), lat(k), back(k), use(), grid(), lim(D,e), last() where the start has its last width (m), dOf(pr,G), walk() the race's own walker, walker(G) a new one, limit(G) = the seconds the race G knows, win(G,k) = those it knows when it has
   decided k windows after its first one} */
export function createStart(o){
  const JOIN=2, LATE=18, TB=0.5, TL=0.4, TJ=1.4, CUT=250, KEPT=4, FP=[1,3.2,5.4,7.6,9.8], q={y:0,vy:0,ay:0,x:0,b:0,vb:0}, q2={y:0,vy:0,ay:0,x:0,b:0,vb:0}, fo={}, st={made:0,ms:0,wrong:0,on:0,left:0,legs:0,kept:0,over:0}, OLD=[], EN={C:null,v:0}, AH={G:null,W:null,z:null}; let Z=null, bad=null, none=null, lastT=-1, F=0, tG=0;   /* JOIN: until then a man may still get onto the plan (s); LATE: no plan is made for a replay that begins later; TB, TL: how fast what is not the plan's fades (s); TJ: a man who gets onto the plan while he rides (it was not ready when the gate fell) comes over to it in so many seconds, with the speed he has; CUT: so many ms the picture may stand still for a plan at a cut, no longer: what is not ready then is not used, the field rides by the rules without a plan; KEPT: so many races' plans are kept; FP: the moments that tell one race from another (s) */
  const ss=(a,b,x)=>{ x=cl((x-a)/(b-a),0,1); return x*x*(3-2*x); };
  const road=(C,D)=>{ const K=o.MX().Course, S=C.S&&C.S.n; if(S&&D<C.Ls) return K.startFrame(C,D,fo); K.frame(C,K.wrap(C,C.join+D-(S?C.Ls:0)),fo); if(D<C.jEnd) joinOn(C,D,fo); return fo; };
  const end=()=>{ const C=o.C(); if(EN.C!==C){ let lip=1e9; const Ls=C.S&&C.S.n?C.Ls:0; for(const A of C.arcs||[]) lip=Math.min(lip,o.MX().Course.wrap(C,A.a-C.join)+Ls); EN.v=lastOf(o.last(),D=>road(C,Math.max(0,D)),lip); EN.C=C; } return EN.v; };
  /* a leg of the plan z: k = 0 the first ten seconds; k > 0: on from the leg before, to the end of the window the race has decided since */
  function leg(z,k,G,W,know){ const C=z.C, n=z.n, u=k?z.legs[k-1]:null, t0=u?u.t0+(Math.floor((u.know-u.t0)/DT+1e-6)-KEEP)*DT:0, pr=onward((i,t)=>W.at(z.seat[i],t*1000),n,know), dl=(i,t)=>{ const d=o.dOf(pr(i,t),G); return d-z.back[i]*(1-ss(0,60,Math.max(0,d))); };
    return createZip({n:n,lat:i=>z.lat[i],use:z.use,dl:dl,lim:(D,e)=>o.lim(Math.max(0,D),e),road:D=>road(C,Math.max(0,D)),know:know,far:true,end:end(),t0:t0,from:u}); }
  const marks=(W,seat)=>{ const a=new Float64Array(seat.length*FP.length); seat.forEach((s,i)=>FP.forEach((t,j)=>{ a[i*FP.length+j]=W.at(s,t*1000); })); return a; };
  /* a new plan for the race G and the field that stands here; at the gate for a copy of it whose gate has dropped; null: it cannot be made */
  function make(G){ const C=o.C(), rs=o.rs(), n=o.n(); let g=G, W=null, know=0; if(!C||!(n>1)||!G.tm||rs.length!==n) return null;
    try{ if(G.phase==="gate"){ g=JSON.parse(JSON.stringify(G)); o.MX().Race.apply(g,{t:"drop"}); } W=o.walker(g); know=Math.min(10,o.limit(g)); }catch(e){ return null; } if(!(know>3)) return null;
    const z={G:G,C:C,n:n,seat:[],lat:[],back:[],use:o.use(),grid:o.grid(),legs:[],fp:null,ok:g===G,stop:!(know>FP[FP.length-1])}; for(let i=0;i<n;i++){ z.seat.push(rs[i].seat); z.lat.push(o.lat(i)); z.back.push(o.back(i)); }
    const P=leg(z,0,g,W,know); if(!P) return null; z.fp=marks(W,z.seat); z.legs.push(P); st.made++; OLD.unshift(z); if(OLD.length>KEPT) OLD.pop(); return z; }
  /* is the plan z one for the field that stands here now: the same track, the same places at the gate */
  const here=z=>{ const C=o.C(), n=o.n(); if(!C||n!==z.n) return false; if(z.C===C&&z.grid===o.grid()) return true; if(C.L!==z.C.L||C.Ls!==z.C.Ls||C.join!==z.C.join||o.use()!==z.use) return false; for(let i=0;i<n;i++) if(o.lat(i)!==z.lat[i]||o.back(i)!==z.back[i]) return false; z.C=C; z.grid=o.grid(); return true; };
  /* is the race W walks through the one the plan was made for (it was made on a copy, the race came anew over the line, or it is shown again) */
  function same(z,W){ const rs=o.rs(); if(!W||rs.length!==z.n) return false; try{ for(let i=0;i<z.n;i++){ if(rs[i].seat!==z.seat[i]) return false; for(let j=0;j<FP.length;j++) if(FP[j]<z.legs[0].know&&!(Math.abs(W.at(z.seat[i],FP[j]*1000)-z.fp[i*FP.length+j])<1e-7)) return false; } }catch(e){ return false; } return true; }
  const look=W=>{ for(const z of OLD) if(here(z)&&same(z,W)) return z; return null; };
  const drop=z=>{ const i=OLD.indexOf(z); if(i>=0) OLD.splice(i,1); };
  /* Z = the plan of the race G, if there is one */
  function find(G){ if(Z&&Z.G===G&&Z.ok&&here(Z)) return true; Z=null; if(none===G) return false; const z=look(o.walk()); if(z){ st.kept++; z.G=G; z.ok=true; Z=z; return true; }
    const own=OLD.find(x=>x.G===G&&!x.ok); if(own){ st.wrong++; drop(own); } none=G; return false; }
  /* ms of thinking for the plan z; false: it cannot be done */
  function run(z,ms){ const t=performance.now(), L=z.legs; let ok=true; try{ L[L.length-1].work(ms); }catch(e){ if(L.length>1){ L.pop(); z.stop=true; } else { drop(z); ok=false; } } const u=performance.now()-t; st.ms+=u; api.took+=u; return ok; }
  function gate(k){ const G=o.G(); if(!G||!o.on()||bad===G) return; if(!(Z&&Z.G===G&&here(Z))){ Z=OLD.find(z=>z.G===G&&here(z))||null; if(!Z){ none=null; Z=make(G); if(!Z) bad=G; return; } } if(!Z.legs[0].ready()){ const t=performance.now(), d=t-tG; tG=t; if(!run(Z,cl(d*(k||0.15),3,50))){ Z=null; bad=G; } } }   /* (every picture at the gate: a seventh of its time at most, nobody moves yet; k: a bigger share, while the race is still being got ready behind its loading picture) */
  /* the leg after the last one of z, if the race has decided so far (null) and T is near enough to need it */
  function next(z,T,W){ const L=z.legs, l=L[L.length-1]; if(l.thru||z.stop||T<l.know-1) return null; let P=null; try{ const w=o.win(z.G,L.length); if(!(o.limit(z.G)>=w-1e-6)) return null; if(w>l.know+1&&w<l.know+12) P=leg(z,L.length,z.G,W,w); }catch(e){} if(!P){ z.stop=true; return null; } L.push(P); st.legs++; return P; }
  /* the legs there have to be at T: the next one is begun a second before the last one's time is over; cut: the clock has just been put there, everything at once */
  function legs(T,dt,cut){ const c0=cut?performance.now():0; for(let r=0;r<40&&Z;r++){ const L=Z.legs, l=L[L.length-1], left=cut?CUT-performance.now()+c0:0; if(cut&&left<=0) return;
      if(!l.ready()){ if(!cut&&!(dt>0&&(L.length>1||T<JOIN))) return; if(!run(Z,cut?left:cl(dt*250,3,12))){ bad=Z.G; Z=null; } if(!cut) return; }
      else if(!cut&&T>JOIN&&!st.on||!next(Z,T,o.walk())||!cut) return; } }   /* (nobody left on it: no more legs) */
  /* a replay that will be shown soon, of the race G, from the moment T on (s): its plan a few milliseconds at a time; true: it is there, or there is nothing to do */
  function ahead(G,T,ms){ if(!G||!G.tm||!G.tm.lc||G.phase==="gate"||!(T<LATE)||bad===G) return true; try{ if(AH.G!==G){ AH.G=G; AH.W=o.walker(G); AH.z=null; } if(!AH.z||OLD.indexOf(AH.z)<0||!here(AH.z)) AH.z=look(AH.W)||make(G); }catch(e){ AH.z=null; } const z=AH.z; if(!z){ bad=G; return true; }
    if(!z.legs[z.legs.length-1].ready()){ if(!run(z,ms)) bad=G; return false; } if(z.G!==G){ if(!same(z,AH.W)) return true; z.G=G; z.ok=true; } return !next(z,T,AH.W); }
  /* the leg that counts at T: the last one that is made and whose own steps have begun; and how long there is a plan */
  const legAt=T=>{ const L=Z.legs; let k=L.length-1; while(k>0&&!(L[k].ready()&&T>=L[k].t0+(KEEP-1)*DT)) k--; return k; };
  const till=()=>{ const L=Z.legs; let k=L.length-1; while(k>0&&!L[k].ready()) k--; const l=L[k]; return l.thru||Z.stop?l.last:Math.min(l.far,l.last+0.8); };
  const off=r=>{ r.zp=false; r.zo=true; r.ly=r.lat; st.left++; };
  /* he comes over to the plan while he rides (T: the picture before this one, where he and r.Dl still are): what lies between him and it, along (m, m/s) and across, goes evenly to nothing in TJ seconds, and begins with the speed he has */
  function over(r,T,lg){ if(!lg.at(r.k,T,q2)) return; r.zj={t:T,b:(r.sb||0)-behind(r.Dl,T,q2),u:cl((r.sbv||0)-q2.vb,-4,4),y:r.lat-q2.y,v:cl((r.vl||0)-q2.vy,-3,3)}; r.zb=r.sb||0; r.zy=r.lat; st.over++; }
  const HB={p:0,v:0}, her=(j,T,x,v)=>{ const s=(T-j.t)/TJ; if(!(s<1)){ HB.p=HB.v=0; return HB; } const s2=s*s, s3=s2*s; HB.p=x*(2*s3-3*s2+1)+v*TJ*(s3-2*s2+s); HB.v=(x*(6*s2-6*s)/TJ+v*(3*s2-4*s+1)); return HB; };
  /* once a picture, before anybody is moved: is there a plan, who is on it, who has to leave it */
  function step(T,dt){ const G=o.G(), rs=o.rs(); api.on=api.all=false; F++; if(T<0||T<lastT-0.5) for(let i=0;i<rs.length;i++) rs[i].zp=rs[i].zo=false; const T1=lastT; lastT=T; if(T<0) return;
    if(!(G&&o.on()&&G.phase!=="gate"&&T<30&&rs.length===o.n()&&o.C())) Z=null; else { let cut=true, m=0; for(let i=0;i<rs.length;i++) if(!rs[i].gone){ m++; if(rs[i].init) cut=false; }   /* (cut: nobody is on the track yet: a race picked up again, a jump of the clock, the first picture of a replay; m: a man alone on the track, his qualifying ride, needs no plan) */
      if(!find(G)&&bad!==G&&m>2&&(T<1||cut&&T<LATE)){ none=null; Z=make(G); if(!Z) bad=G; } if(Z) legs(T,dt,cut); }
    if(!Z||!Z.legs[0].ready()){ for(let i=0;i<rs.length;i++) rs[i].zp=false; return; }
    let down=-1e9, on=0; for(let i=0;i<rs.length;i++){ const c=rs[i].crash; if(c) down=Math.max(down,c.bD!=null?c.bD:c.D||0,c.rD!=null?c.rD:-1e9); }   /* (somebody is on the ground: everybody behind him has to look for himself: r3d-pile.js) */
    const E=end(), t1=till(), lg=Z.legs[legAt(T)]; for(let i=0;i<rs.length;i++){ const r=rs[i], P=r.crashPlan; if(!r.init) r.zo=r.zp=false;
      const free=!(r.gone||r.crash||r.ex||r.rem||r.boot||r.ct||r.pm||r.prl||r.fx||P&&(P.D==null||P.D-r.D<28)||down>r.D-3&&down<r.D+45)&&T<t1&&(r.lapN==null||r.lapN<=1);
      if(r.zp){ if(!free||r.D>=E) off(r); } else if(free&&!r.zo&&(T<JOIN&&r.init||!r.init)&&!(r.init&&r.D>=E)){ if(lg.at(i,T,q)){ r.zp=true; r.zb=null; r.zy=q.y; r.zF=F-1; r.zl=lg; r.zj=null; if(r.init&&T1>=0&&T>T1) over(r,T1,lg); } } if(r.zp) on++; }
    api.on=on>0; api.all=on===rs.length; st.on=on; }
  /* along the road: his setback now (null: he is not on the plan). The plan says where he IS, not how far behind (off the gate the race's own place): the steps of the race's pace stay out of the picture */
  const behind=(Dl,T,q)=>q.b+(Dl-q.x-q.b)*ss(0.3,0.9,T);
  function along(r,T,dt){ if(!r.zp) return null; const lg=Z.legs[legAt(T)]; if(!lg.at(r.k,T,q)){ off(r); return null; }
    if(r.zl!==lg){ r.zl=lg; if(r.init&&dt>0&&lg.at(r.k,T-dt,q2)){ r.zb=behind(r.Dlp!=null?r.Dlp:r.Dl,T-dt,q2); r.zy=q2.y; } }   /* (another leg: one that came late lies a little beside the one before: that fades as well) */
    let B=behind(r.Dl,T,q); if(r.zj){ if(T>=r.zj.t+TJ) r.zj=null; else { her(r.zj,T,r.zj.b,r.zj.u); B+=HB.p; } }
    const e=r.init?(r.sb||0)-(r.zb==null?B:r.zb):0, f=dt>0?e*Math.exp(-dt/TB):e; if(!r.init&&r.Dl-B>=end()){ r.zp=false; r.zo=true; return null; } r.zb=B; if(dt>0||!r.init) r.sbv=dt>0&&r.init?(B+f-(r.sb||0))/dt:q.vb; return B+f; }
  /* across it: his place, his speed and his pull sideways (false: he is not on the plan) */
  /* (zF: after a flight, r3d-flow.js, what is left of it counts from here) */ function across(r,T,dt,hw){ if(!r.zp) return false; if(!Z.legs[legAt(T)].at(r.k,T,q)){ off(r); return false; } if(r.zj){ her(r.zj,T,r.zj.y,r.zj.v); q.y+=HB.p; q.vy+=HB.v; } const l0=r.lat, e=r.init?l0-(r.zF===F-1?r.zy:q.y):0, f=dt>0?e*Math.exp(-dt/TL):e, l=q.y+f; r.zy=q.y; r.zF=F; r.latP=r.init?l0:l; r.lat=r.latT=r.ly=l; r.vl=q.vy+(dt>0?(f-e)/dt:0); r.vlD=r.init&&dt>0?(l-l0)/dt:r.vl; r.al=r.alS=q.ay; r.czone=0;
    if(r.onStart){ r.l0=Math.max(-hw+0.55,o.lim(r.D,0)); r.l1=Math.min(hw-0.55,o.lim(r.D,1)); } return true; }
  const api={ on:false, all:false, took:0, gate, step, ahead, along, across, end, stat:()=>Object.assign({plan:!!Z,ready:!!(Z&&Z.legs[0].ready()),ok:!!(Z&&Z.ok),n:Z?Z.legs.length:0,thru:!!(Z&&Z.legs[Z.legs.length-1].thru),old:OLD.length},st), plan:()=>Z&&Z.legs[0], legsOf:()=>Z&&Z.legs };
  return api; }
