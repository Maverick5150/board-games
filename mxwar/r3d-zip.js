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
   behind a man on the ground. What the solid bikes (r3d-solid.js) move a man off his plan fades away in half a second. ES module; the plan is made once per race, nothing is allocated in a picture; the same start on every screen and at every frame rate. */
import {joinOn} from "./r3d-startroad.js";
export const PR={SP:1.0,FALL:1.8,IT:12,SW:3,WD:0.85,RE:3,LEN:2.50,LENV:0.03,END:3,GAS:9,BRK:10,RIDE:12,FIX:10,ITF:6,DEEP:0.05,SIDE:0.45,AH:2};   /* SP: metres of road a man needs beside the next; FALL: m/s; IT, SW, RE: rounds; WD: the room from middle to middle, side by side; LEN + LENV x speed: the same one behind the other; END: steps after the last man is through; GAS, BRK: m/s2, no bike pulls or brakes harder once it is off the gate, RIDE: rounds for it; FIX: rounds of step 4 at the most, ITF: and of step 3 after each, DEEP: m, what they may lack before it; SIDE: so much of his speed may go across the road; AH: so many seconds past what the race knows are planned too, that nobody runs into the bend behind it */
const TAU=Math.PI*2, DT=0.2, KEEP=4, HA=0.78, BACK=1.5, RAMP=1.6, cl=(x,a,b)=>x<a?a:x>b?b:x;   /* (KEEP: the first 0.8 s everybody rides straight on; HA: half the straight part of a body) */
/* where the race will have him after the last moment it knows (pr(i,t): how much of the lap he has done): on with the pace of his last second, nobody much quicker or slower than the middle of the field */
export function onward(pr,n,know){ const T=know-0.02, a=[], r=[]; for(let i=0;i<n;i++){ a.push(pr(i,T)); r.push((a[i]-pr(i,T-0.8))/0.8); } const m=r.slice().sort((x,z)=>x-z)[n>>1]; return (i,t)=>t<=T?pr(i,t):a[i]+cl(r[i],0.8*m,1.15*m)*(t-T); }
/* o = {n, lat(i) his place at the gate, use = the row's half width, dl(i,t) where the race has him, lim(D,e) the road's edges, road(D) = its middle there {x, z, th, k}, know = the seconds the race knows, far = dl goes on after them (onward), end = where the plan ends (m)} */
export function createZip(o){
  const n=o.n, F=k=>new Float32Array(k); let Q=Math.max(0,Math.min(75,Math.floor((o.know+(o.far?PR.AH:0)-0.25)/DT))), W=Q+1; if(!(Q>12&&n>1&&n<200)) return null; const IT=PR.IT;
  const X=F(n*W), V=F(n*W), b=F(n*W), B=F(n*W), y=F(n*W), lo=F(n*W), hi=F(n*W), K=F(n*W), P=F(n*W), R=F(n*W), E=F(n*W), p=F(n*W), gx=F(n*W), gz=F(n*W), gh=F(n*W), tmp=F(W), tmpM=F(n*W), ord=Array.from({length:n},(_,i)=>i), rank=new Uint8Array(n), S=[]; let pa=null, pb=null, pq=null, pw=null, pd=null, pk=null, pz=null, np=0, na=0;
  const seats=Array.from({length:n},(_,i)=>i).sort((a,c)=>o.lat(a)-o.lat(c)||a-c);
  /* a file at step q, the first man first: how far each has to stay behind his place (and the sum of the squares: what the file costs) */
  const queue=(L,q,yr,put)=>{ let h=1e9, c=0; for(let k=0;k<L.length;k++){ const i=L[k], x=X[i*W+q], g=cl(1-o.road(Math.max(0,Math.min(x,h-3))).k*yr,0.5,1.5), w=Math.min(x,h-(PR.LEN+PR.LENV*V[i*W+q]*g)/g), d=x-w; if(put) B[i*W+q]=d; c+=d*d; h=w; } return c; };
  const even=(i,D)=>{ const A=Math.max(-o.use,o.lim(D,0)), B=Math.min(o.use,o.lim(D,1)); return A+(o.lat(i)+o.use)/(2*o.use)*(B-A); };   /* (his place in the row, the row squeezed evenly into the road) */
  const join=(A,B)=>{ const L=A.concat(B); L.sort((x,z)=>rank[x]-rank[z]); return L; };
  /* he falls back early, slowly and smoothly (B: how far behind the place where he could be he has to be, b: how far he is), and where that puts him */
  function easy(e){ for(let q=0;q<W;q++) b[e+q]=B[e+q]; for(let q=Q-1;q>=0;q--) b[e+q]=Math.max(b[e+q],b[e+q+1]-PR.FALL*DT); for(let q=1;q<W;q++) b[e+q]=Math.max(b[e+q],b[e+q-1]-BACK*DT); for(let q=0;q<W;q++){ const x=Math.max(0,q-KEEP+1.5)*DT; b[e+q]=Math.min(b[e+q],RAMP*x*x); }
    for(let k=0;k<2;k++){ for(let q=0;q<W;q++) tmp[q]=b[e+q]; for(let q=KEEP;q<W;q++){ let s=0; for(let d=-2;d<=2;d++) s+=tmp[Math.max(0,Math.min(Q,q+d))]*(3-Math.abs(d)); b[e+q]=s/9; } for(let q=0;q<KEEP;q++) b[e+q]=0; }
    for(let q=0;q<W;q++){ p[e+q]=X[e+q]-b[e+q]; const D=Math.max(0,p[e+q]); lo[e+q]=o.lim(D,0); hi[e+q]=o.lim(D,1); const f=o.road(D); K[e+q]=f.k; gx[e+q]=f.x; gz[e+q]=f.z; gh[e+q]=f.th; } }
  function *work(){
    for(let q=0;q<W;q++){ let m=1e9; for(let i=0;i<n;i++) m=Math.min(m,X[i*W+q]=o.dl(i,q*DT));
      if(m>o.end+3&&q>14&&q+PR.END<Q){ const w=q+PR.END+1; for(let u=q+1;u<w;u++) for(let i=0;i<n;i++) X[i*W+u]=o.dl(i,u*DT); for(let i=0;i<n;i++) for(let u=0;u<w;u++) X[i*w+u]=X[i*W+u]; W=w; Q=w-1; break; } yield; }   /* (the last man is through: no more of it is needed) */
    for(let i=0;i<n;i++) for(let q=0;q<W;q++){ const a=Math.max(0,q-1), c=Math.min(Q,q+1); V[i*W+q]=(X[i*W+c]-X[i*W+a])/((c-a)*DT); }
    seats.slice().sort((a,c)=>X[c*W+Q]-X[a*W+Q]||a-c).forEach((i,k)=>{ rank[i]=k; }); for(const i of seats) S.push([i]);
    /* what his bike can do: the race's pace steps up here and there (out of the first turn by 5 m/s in a fifth of a second): he pulls away and brakes as hard as a bike can (over the ground: round the outside of a bend his way is longer) and is that little behind (R; X: from here on where he can be, b: what that costs him) */
    for(let i=0;i<n;i++){ const e=i*W; let x1=X[e], u=0; for(let q=0;q<W;q++) R[e+q]=X[e+q]; for(let q=1;q<W;q++){ const D=Math.max(0,x1), g=tmp[q-1]=cl(1-o.road(D).k*even(i,D),0.6,1.6), x=q>5?Math.min(R[e+q],x1+(u+PR.GAS*DT)/g*DT):R[e+q]; u=(x-x1)/DT*g; X[e+q]=x1=x; } tmp[Q]=tmp[Q-1];
      for(let t=0;t<PR.RIDE;t++){ let c=false; for(let q=Q-2;q>4;q--){ const a=e+q, d=(X[a+1]-X[a])*tmp[q]-(X[a+2]-X[a+1])*tmp[q+1]-PR.BRK*DT*DT; if(d>1e-4){ X[a+1]-=d/(tmp[q]+tmp[q+1]); c=true; } }   /* (brakes: the later he is there the softer) */
        for(let q=5;q<Q-1;q++){ const a=e+q, d=(X[a+2]-X[a+1])*tmp[q+1]-(X[a+1]-X[a])*tmp[q]-PR.GAS*DT*DT; if(d>1e-4){ X[a+2]-=d/tmp[q+1]; c=true; } } if(!c) break; }   /* (gas) */
      for(let q=0;q<W;q++) R[e+q]-=X[e+q]; yield; }
    /* 1: the files */
    for(let q=0;q<W;q++){ let f=0; for(let i=0;i<n;i++) f=Math.max(f,X[i*W+q]); const A=o.lim(f,0), B=o.lim(f,1), fit=Math.max(1,Math.min(n,Math.floor((B-A)/PR.SP+1))), at=(l,m)=>A+(B-A)*(m>1?l/(m-1):0.5);
      while(S.length>fit){ const m0=S.length; let l0=0, bst=1e9, J=null; for(let l=0;l+1<m0;l++){ const m=join(S[l],S[l+1]); let k=0; for(let z=0;z<3;z++){ const u=Math.min(Q,q+z*(3+2*z)); k+=queue(m,u,at(l,m0-1))-queue(S[l],u,at(l,m0))-queue(S[l+1],u,at(l+1,m0)); } if(k<bst){ bst=k; l0=l; J=m; } } S.splice(l0,2,J); }
      S.forEach((L,l)=>queue(L,q,at(l,S.length),true)); yield; }
    /* 2: along the road: early, slowly, smoothly; y starts as his place in the row, squeezed evenly */
    for(let i=0;i<n;i++){ const e=i*W; easy(e); for(let q=0;q<W;q++) y[e+q]=q<=KEEP?o.lat(i):even(i,Math.max(0,p[e+q])); yield; }
    /* 3: across it */
    yield* pairs(); yield* sides(IT);
    /* 4: along it once more */
    for(let f=0;f<PR.FIX;f++){ if(!back()) break; yield; yield* pairs(); yield* sides(PR.ITF); } }
  /* who is beside whom (not two who have a third man between them: he keeps them apart) */
  function *pairs(){ let m=0; const cap=Math.min(n*(n-1)/2,n*10)*W, N=new Uint8Array(n*n); if(!pa){ pa=new Uint8Array(cap); pb=new Uint8Array(cap); pq=new Uint8Array(cap); pw=F(cap); pd=F(cap); pk=F(cap); pz=new Uint32Array(cap); }
    for(let q=KEEP+1;q<W;q++){ if(q%12===0) yield; for(let j=0;j<n;j++) for(let k=j+1;k<n;k++){ const d=Math.abs(p[seats[j]*W+q]-p[seats[k]*W+q]); N[j*n+k]=d<1.3?2:d<4.5?1:0; }
      for(let j=0;j<n;j++) for(let k=j+1;k<n;k++){ if(!N[j*n+k]) continue; let hid=false; for(let h=k-1;h>j&&!hid;h--) hid=N[j*n+h]===2&&N[h*n+k]===2; if(hid||m>=cap) continue; const u=seats[j]*W+q, v=seats[k]*W+q, g=p[u]-p[v]; pa[m]=seats[j]; pb[m]=seats[k]; pq[m]=q; if(g>1.2||g<-1.2){ let t=gh[u]-gh[v]; t-=TAU*Math.round(t/TAU); const x=gx[u]-gx[v], z=gz[u]-gz[v], l=Math.sqrt(x*x+z*z)*(1+t*t/24)*(g>0?1:-1); pd[m]=l; pk[m]=t/l; } else { pd[m]=g; pk[m]=(K[u]+K[v])*0.5; } m++; } } np=m; }   /* (pd: how far apart along the road on the ground, pk: the bend between them) */
  const heads=()=>{ for(let i=0;i<n;i++){ const e=i*W; for(let q=0;q<W;q++){ const a=Math.max(0,q-1), c=Math.min(Q,q+1), vy=(y[e+c]-y[e+a])/((c-a)*DT), v=Math.max(3,(p[e+c]-p[e+a])/((c-a)*DT)*cl(1-K[e+q]*y[e+q],0.4,1.8)); P[e+q]=Math.atan(vy/v); if(q<Q) E[e+q]=DT*cl(PR.SIDE*(p[e+q+1]-p[e+q])/DT*cl(1-K[e+q]*y[e+q],0.4,1.8),0.3,6.5); } } };
  /* the room a pair needs across the road: two bodies pd metres apart along it (over the ground of the bend), turned the way they ride, more when they are turned against each other; round their ends less, past them none */
  const width=z=>{ const u=pa[z]*W+pq[z], v=pb[z]*W+pq[z], d=-pd[z]*cl(1-pk[z]*(y[u]+y[v])*0.5,0.4,1.8); if(d>3.2||d<-3.2) return 0; const h=(P[u]+P[v])*0.5, h2=h*h, s=h*(1-h2/6), c=1-h2*0.5+h2*h2/24, w=PR.WD+HA*Math.min(0.6,Math.abs(P[u]-P[v]+pk[z]*pd[z]));
    let y0=(w+d*s)/c; const a=d*c+y0*s, e=Math.abs(a)-2*HA; if(e>=w) return 0; if(e>0) y0=(Math.sqrt(w*w-e*e)+d*s)/c; return y0>0?y0:0; };
  function *sides(IT){ for(let t=0;t<IT;t++){
      for(let i=0;i<n;i++){ const e=i*W; for(let q=KEEP+1;q<W;q++){ const m1=y[e+q-1], m2=y[e+q-2], p1=q<Q?y[e+q+1]:2*y[e+q]-m1, p2=q+2<=Q?y[e+q+2]:2*p1-y[e+q]; y[e+q]+=((4*(m1+p1)-m2-p2)/6-y[e+q])*0.6; } } yield;   /* (as smooth as it may be ...) */
      if(t%PR.RE===0||t>IT-3){ heads(); na=0; for(let z=0;z<np;z++){ const d=y[pb[z]*W+pq[z]]-y[pa[z]*W+pq[z]]; if(d>2) continue; const w=width(z); if(w>0&&w-d>-0.5){ pw[z]=w; pz[na++]=z; } } yield; }   /* (pz: the pairs that are near each other) */
      for(let r=0;r<PR.SW;r++){ for(let z=0;z<na;z++){ const p=pz[r&1?na-1-z:z], u=pa[p]*W+pq[p], v=pb[p]*W+pq[p], g=(pw[p]-(y[v]-y[u]))*0.5; if(g>0){ y[u]-=g; y[v]+=g; } }   /* (... and as far apart as it must be) */
        for(let u=0;u<n;u++) for(let q=KEEP+1;q<Q;q++){ const e=u*W+q, d=y[e+1]-y[e], m=E[e]; if(d>m){ const g=(d-m)*0.5; y[e]+=g; y[e+1]-=g; } else if(d<-m){ const g=(-d-m)*0.5; y[e]-=g; y[e+1]+=g; } }   /* (a bike goes sideways only by riding forwards) */
        for(let u=0;u<n;u++) for(let q=KEEP+1;q<W;q++){ const e=u*W+q; if(y[e]<lo[e]) y[e]=lo[e]; else if(y[e]>hi[e]) y[e]=hi[e]; } yield; } } }
  /* how much further back each man has to be at every step so that everybody has his room; false: nobody */
  function back(){ let any=false; const M=tmpM, h=PR.DEEP, end=(o.know+0.4)/DT; M.fill(0); heads();
    for(let z=0;z<np;z++){ const u=pa[z]*W+pq[z], v=pb[z]*W+pq[z], have=y[v]-y[u]; if(pq[z]>end||!(width(z)-have>h)) continue; const d0=pd[z], sg=d0>=0?1:-1; let e=0.1; for(;e<2;e+=0.1){ pd[z]=d0+sg*e; if(width(z)-have<=0.5*h) break; } pd[z]=d0; const w=sg>0?v:u; e+=0.05; if(e>M[w]){ M[w]=e; any=true; } }
    if(!any) return false;
    for(let q=KEEP+1;q<W;q++){ ord.sort((a,c)=>p[c*W+q]-M[c*W+q]-p[a*W+q]+M[a*W+q]); for(let k=1;k<n;k++){ const u=ord[k]*W+q; for(let j=k-1;j>=0;j--){ const v=ord[j]*W+q, g=p[v]-M[v]-p[u]+M[u]; if(g>4) break; if(Math.abs(y[u]-y[v])>0.6||p[v]<p[u]) continue; if(g<2.45) M[u]+=2.45-g; } } }   /* (whoever rides behind him makes room too) */
    for(let i=0;i<n;i++){ const e=i*W; let m=0; for(let q=0;q<W;q++) m=Math.max(m,M[e+q]); if(m>0){ for(let q=0;q<W;q++) B[e+q]+=M[e+q]; easy(e); } }
    return true; }
  let G=work();
  return { b, y, X, rank, files:S, get Q(){ return Q; }, get last(){ return Math.min((Q-2)*DT,o.know); }, pairs:()=>np, ready:()=>!G,
    work(ms){ const t0=performance.now(); while(G&&performance.now()-t0<ms) if(G.next().done){ G=null; pa=pb=pq=pw=pd=pk=pz=null; } return !G; },
    /* where he is at t: q.y, vy, ay across the road, q.x along it, q.b, vb behind his place (cubic splines through the plan's steps: position, speed and pull without a corner); false: past the plan's end */
    at(i,t,q){ if(G) return false; const x=t/DT, k=Math.floor(x); if(k<0||k+2>Q) return false; const u=x-k, e=i*W+k, m=k>0?e-1:e, w0=(1-u)*(1-u)*(1-u)/6, w1=(3*u*u*u-6*u*u+4)/6, w2=(1+3*u+3*u*u-3*u*u*u)/6, w3=u*u*u/6, d0=-(1-u)*(1-u)/2, d1=(3*u*u-4*u)/2, d2=(1+2*u-3*u*u)/2, d3=u*u/2;
      q.y=w0*y[m]+w1*y[e]+w2*y[e+1]+w3*y[e+2]; q.vy=(d0*y[m]+d1*y[e]+d2*y[e+1]+d3*y[e+2])/DT; q.ay=((1-u)*y[m]+(3*u-2)*y[e]+(1-3*u)*y[e+1]+u*y[e+2])/(DT*DT); q.x=w0*p[m]+w1*p[e]+w2*p[e+1]+w3*p[e+2]; q.b=w0*(b[m]+R[m])+w1*(b[e]+R[e])+w2*(b[e+1]+R[e+1])+w3*(b[e+2]+R[e+2]); q.vb=(d0*(b[m]+R[m])+d1*(b[e]+R[e])+d2*(b[e+1]+R[e+1])+d3*(b[e+2]+R[e+2]))/DT; return true; } }; }

/* o = {MX, on(), G(), C(), rs(), n(), lat(k), back(k), use(), grid(), lim(D,e), end(), dOf(pr,G), walk() the race's own walker, walker(G) a new one} */
export function createStart(o){
  const JOIN=2, TB=0.5, TL=0.4, q={y:0,vy:0,ay:0,x:0,b:0,vb:0}, fo={}, st={made:0,ms:0,wrong:0,on:0,left:0}; let Z=null, bad=null, lastT=-1, F=0, tG=0;   /* JOIN: until then a man may still get onto the plan (s); TB, TL: how fast what is not the plan's fades (s) */
  const ss=(a,b,x)=>{ x=cl((x-a)/(b-a),0,1); return x*x*(3-2*x); };
  const road=(C,D)=>{ const K=o.MX().Course, S=C.S&&C.S.n; if(S&&D<C.Ls) return K.startFrame(C,D,fo); K.frame(C,K.wrap(C,C.join+D-(S?C.Ls:0)),fo); if(D<C.jEnd) joinOn(C,D,fo); return fo; };
  /* the plan for the race G; at the gate for a copy of it whose gate has dropped */
  function make(G){ Z=null; const C=o.C(), rs=o.rs(), n=o.n(); let g=G, W=null, know=0; if(!C||!(n>1)||!G.tm||rs.length!==n) return;
    try{ if(G.phase==="gate"){ g=JSON.parse(JSON.stringify(G)); o.MX().Race.apply(g,{t:"drop"}); } W=o.walker(g); know=Math.min(10,o.MX().Time.clockLimit(g)/1000); }catch(e){ return; } if(!(know>3)) return;
    const seat=[], back=[]; for(let i=0;i<n;i++){ seat.push(rs[i].seat); back.push(o.back(i)); } const pr=onward((i,t)=>W.at(seat[i],t*1000),n,know), dl=(i,t)=>{ const d=o.dOf(pr(i,t),g); return d-back[i]*(1-ss(0,60,Math.max(0,d))); };
    const P=createZip({n:n,lat:o.lat,use:o.use(),dl:dl,lim:(D,e)=>o.lim(Math.max(0,D),e),road:D=>road(C,Math.max(0,D)),know:know,far:true,end:o.end()}); if(!P) return;
    Z={G:G,g:g,W:g===G?null:W,C:C,n:n,seat:seat,grid:o.grid(),P:P,know:know,ok:g===G}; st.made++; }
  const mine=G=>!!Z&&Z.G===G&&Z.C===o.C()&&Z.n===o.n()&&Z.grid===o.grid();
  /* is the race that runs now the one the plan was made for (it was made on a copy, or the race came anew over the line) */
  function same(G){ const W=o.walk(), rs=o.rs(); if(!W||!Z.W&&Z.g===G) return true; try{ const V=Z.W||(Z.W=o.walker(Z.g)); if(rs.length!==Z.n) return false; for(let i=0;i<Z.n;i++){ if(rs[i].seat!==Z.seat[i]) return false; for(let t=1000;t<Z.know*1000;t+=2200) if(Math.abs(W.at(Z.seat[i],t)-V.at(Z.seat[i],t))>1e-7) return false; } }catch(e){ return false; } return true; }
  function run(ms){ const t=performance.now(); try{ Z.P.work(ms); }catch(e){ Z=null; bad=o.G(); } st.ms+=performance.now()-t; }
  function gate(){ const G=o.G(); if(!G||!o.on()||bad===G) return; if(!mine(G)){ make(G); if(!Z) bad=G; return; } if(!Z.P.ready()){ const t=performance.now(), d=t-tG; tG=t; run(cl(d*0.15,3,20)); } }   /* (every picture at the gate: a seventh of its time at most; nobody moves yet) */
  const off=r=>{ r.zp=false; r.zo=true; r.ly=r.lat; st.left++; };
  /* once a picture, before anybody is moved: is there a plan, who is on it, who has to leave it */
  function step(T,dt){ const G=o.G(), rs=o.rs(); api.on=api.all=false; F++; if(T<0||T<lastT-0.5) for(let i=0;i<rs.length;i++) rs[i].zp=rs[i].zo=false; lastT=T; if(T<0) return; if(!G||!o.on()||T>=11||G.phase==="gate"){ for(let i=0;i<rs.length;i++) rs[i].zp=false; return; }
    if(Z&&(Z.G!==G||!Z.ok)&&Z.C===o.C()&&Z.n===o.n()&&Z.grid===o.grid()){ if(same(G)){ Z.G=G; Z.ok=true; } else { if(Z.G===G) st.wrong++; Z=null; } }
    if(!mine(G)){ if(!(T<1)||bad===G){ for(let i=0;i<rs.length;i++) rs[i].zp=false; return; } make(G); if(!Z){ bad=G; return; } }
    if(!Z.P.ready()){ if(dt>0&&T<JOIN) run(6); if(!Z||!Z.P.ready()) return; }
    let down=-1e9, on=0; for(let i=0;i<rs.length;i++){ const c=rs[i].crash; if(c) down=Math.max(down,c.bD!=null?c.bD:c.D||0,c.rD!=null?c.rD:-1e9); }   /* (somebody is on the ground: everybody behind him has to look for himself: r3d-pile.js) */
    const end=o.end(), t1=Z.P.last; for(let i=0;i<rs.length;i++){ const r=rs[i], P=r.crashPlan; if(!r.init) r.zo=r.zp=false;
      const free=!(r.gone||r.crash||r.ex||r.rem||r.boot||r.ct||r.pm||r.prl||r.fx||P&&(P.D==null||P.D-r.D<28)||down>r.D-3&&down<r.D+45)&&T<t1&&(r.lapN==null||r.lapN<=1);
      if(r.zp){ if(!free||r.D>=end) off(r); } else if(free&&!r.zo&&(T<JOIN&&r.init||!r.init)&&!(r.init&&r.D>=end)){ if(Z.P.at(i,T,q)){ r.zp=true; r.zb=null; r.zy=q.y; r.zF=F-1; } } if(r.zp) on++; }
    api.on=on>0; api.all=on===rs.length; st.on=on; }
  /* along the road: his setback now (null: he is not on the plan). The plan says where he IS, not how far behind (off the gate the race's own place): the steps of the race's pace stay out of the picture */
  const behind=(r,T)=>{ const w=ss(0.3,0.9,T); return q.b+(r.Dl-q.x-q.b)*w; };
  function along(r,T,dt){ if(!r.zp) return null; if(!Z.P.at(r.k,T,q)){ off(r); return null; } const B=behind(r,T), e=r.init?(r.sb||0)-(r.zb==null?B:r.zb):0, f=dt>0?e*Math.exp(-dt/TB):e; if(!r.init&&r.Dl-B>=o.end()){ r.zp=false; r.zo=true; return null; } r.zb=B; if(dt>0||!r.init) r.sbv=dt>0&&r.init?(B+f-(r.sb||0))/dt:q.vb; return B+f; }
  /* across it: his place, his speed and his pull sideways (false: he is not on the plan) */
  /* (zF: after a flight, r3d-flow.js, what is left of it counts from here) */ function across(r,T,dt,hw){ if(!r.zp) return false; if(!Z.P.at(r.k,T,q)){ off(r); return false; } const l0=r.lat, e=r.init?l0-(r.zF===F-1?r.zy:q.y):0, f=dt>0?e*Math.exp(-dt/TL):e, l=q.y+f; r.zy=q.y; r.zF=F; r.latP=r.init?l0:l; r.lat=r.latT=r.ly=l; r.vl=q.vy+(dt>0?(f-e)/dt:0); r.vlD=r.init&&dt>0?(l-l0)/dt:r.vl; r.al=r.alS=q.ay; r.czone=0;
    if(r.onStart){ r.l0=Math.max(-hw+0.55,o.lim(r.D,0)); r.l1=Math.min(hw-0.55,o.lim(r.D,1)); } return true; }
  const api={ on:false, all:false, gate, step, along, across, stat:()=>Object.assign({plan:!!Z,ready:!!(Z&&Z.P.ready()),ok:!!(Z&&Z.ok)},st), plan:()=>Z&&Z.P };
  return api; }
