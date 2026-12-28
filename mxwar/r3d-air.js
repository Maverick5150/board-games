/* MOTOCROSS WAR 3D - HOW HE RIDES A JUMP (number 17; the CEO, 2026-12-25: "the riders going over the jumps looks ridiculous ... should look natural like in real life", "Fix the jumps").
   VIEW ONLY: the flight itself (where he leaves, how far, how long, how he lands) is r3d-jumps.js and race3d.js; nothing here changes a place, a time, a touch or a result. What was wrong: on the Fire TV every rider sat in the same frozen pose from
   the lip to the landing, his bike bolt upright, twenty of them side by side like toys on a string (the whip of brief 75 was switched off on the TV setting, turned the nose the wrong way and swung the man round the tyres).
   WHAT A REAL RIDER DOES, and what is drawn here:
     - before a real jump he sinks into the bike on the face (a third of a second) and lets it come up under him off the lip (preload);
     - he SCRUBS it: off the lip he lays the bike over, twenty to fifty degrees, its nose turned the way it leans, the bars turned against it so that the front wheel still looks down the track, himself low over it; the bike is upright again a
       quarter of a second before the dirt. The quicker riders do it more, everybody does it his own way and to his own side;
     - now and then, on a big one, he WHIPS it: slower, the back end swung out further, held through the top of the flight;
     - on a small one, in traffic, on the first lap or when the jump goes wrong, he only lets the bike move about a little under him: no two flights are the same.
     - The bike turns about the weight of bike and man together (HC over the tyres' line): the wheels swing out, the man stays on his arc.
   airStep(r, J, x, dt, o): once a frame for a rider in the air (J = his flight {A, a, d, v, H}, x = how far along it he is, m) or with something left of it (J null). o = {seed, rank 0..1 (0 = the leader), lap1, near: -1 / 0 / +1 = a man close on his
   left / nobody / on his right, big: is it allowed to be a big one}: read only when a new flight begins. It writes r.awr (roll, + = right), r.awy (the heading, + = the nose to the right), r.awn (the nose, + = up), r.awc (how much lower he is over it).
   airPre(tl, d): the sinking on the face, tl = seconds to the lip. No allocation after a rider's first flight. */
import {clamp,sstep} from "./r3d-util.js";
import {styleOf,digit} from "./r3d-riding.js";
import {traitsOf} from "./r3d-style.js";   /* number 19: how bold he is over a jump */   /* how the real riders rode (number 29) */
export const HC=0.95;
const TWO32=4294967296;
function rnd(w){ w.z=(Math.imul(w.z,1664525)+1013904223)>>>0; return ((w.z>>>8)&0xffff)/65536; }
export function airPick(r,J,o){
  const w=r.aw||(r.aw={z:1,J:null,k:0,s:1,ro:0,ya:0,no:0,cr:0,tr:0.3,tf:0.3,g:1}); w.J=J; w.g=1; r.whS=1; w.z=(o.seed>>>0)||1; rnd(w); rnd(w);
  const T=J.d/Math.max(4,J.v), H=J.H, bad=H&&H.sev>0, sty=styleOf(o.name), bd=traitsOf(o.name,o.dev).bd, d5=digit(sty,5), d6=digit(sty,6), me=d5?(d5-1)/9:((Math.imul((o.man>>>0)+77,2654435761)>>>0)/TWO32), sd=((Math.imul((o.man>>>0)+1913,2246822519)>>>0)/TWO32), me2=d6?(d6-1)/9:sd, a=rnd(w), b=rnd(w), c=rnd(w), e=rnd(w);   /* (me, me2: what kind of rider he is: how much he likes to scrub and to whip: what was written about the real one, else his own chance; sd: to which side) */
  /* the years: nobody scrubbed a jump before the early 2000s (James Stewart made it known); in the nineties the quick ones soaked it up and stayed low with little lean; in the eighties a rider with style threw a whip */
  const y=o.year||2020, eS=y<1990?0.02:y<1996?0.2:y<2003?0.45:1, eA=y<2003?0.6:1, eW=y<1990?0:y<1996?0.6:y<2000?1.0:1;   /* (the old seasons: no scrub and no whip before 1990, r3d-olddays.js era()) */
  const pack=(o.lap1?0.55:1)*(o.near?0.6:1), like=(0.45+0.95*me)*(1.15-0.45*clamp(o.rank,0,1))*(0.55+0.9*bd), pS=T<0.62||bad?0:clamp(0.52*like*sstep(0.62,0.95,T)*pack*eS,0,0.85), pW=T<1.05||bad||!o.big?0:clamp((0.05+0.26*me2*me2)*eW*pack*sstep(1.05,1.35,T),0,0.38);
  w.k=a<pW?2:a<pW+pS?1:0; w.s=o.near||(Math.abs(r.lean||0)>0.12?(r.lean>0?1:-1):b<0.22+0.56*sd?1:-1);   /* (a man beside him: he leans his way, so the wheels swing away from that man; leaning into a turn on the lip: on into it, never thrown the other way, r3d-flow.js) */
  if(w.k===1){ w.ro=(0.34+0.50*c)*(0.75+0.25*like)*eA; w.ya=w.ro*(0.28+0.20*e); w.no=-0.05-0.05*e; w.cr=(0.30+0.22*c)*(0.5+1.0*bd); w.tr=0.27; w.tf=0.30; }
  else if(w.k===2){ w.ro=0.42+0.34*c; w.ya=0.26+0.24*e; w.no=0.02+0.05*e; w.cr=0.10; w.tr=0.42; w.tf=0.36; }
  else { w.ro=(0.03+0.13*c*c)*(T>0.5?1:0.5); w.ya=0.015+0.055*e*e; w.no=(b-0.5)*0.05; w.cr=0.10*c; w.tr=Math.min(0.40,0.45*T); w.tf=Math.min(0.32,0.45*T); }
  if(o.near&&w.k) w.ro*=0.6; const f=clamp((T-0.06)/(w.tr+w.tf+0.05),0.3,1); w.ro=Math.min(0.80,w.ro*f); w.ya*=f; w.T=T; return w; }
export function airStep(r,J,x,dt,o){
  let ro=0, ya=0, no=0, cr=0; const w0=r.aw;
  if(J){ const w=w0&&w0.J===J?w0:airPick(r,J,o()); if(!(r.whS>0)) w.g=Math.max(0,w.g-Math.max(0,dt)*8);   /* (number 12: the finish show has its own trick for the winner: it sets r.whS to 0) */
    const t=clamp(x/J.d,0,1)*w.T, end=w.T-0.07, up=sstep(0,w.tr,t+0.03), dn=1-sstep(end-w.tf,end,t), e=up*dn*w.g; ro=w.s*w.ro*e; ya=w.s*w.ya*(w.k===2?sstep(0.02,w.tr*1.15,t)*dn*w.g:e); no=w.no*e; cr=w.cr*sstep(0,0.18,t)*dn*w.g; }
  else if(w0) w0.J=null;
  const f=J?dt>0?Math.min(1,dt/0.035):0:dt>0?Math.min(1,dt/0.09):0; r.awr=(r.awr||0)+(ro-(r.awr||0))*f; r.awy=(r.awy||0)+(ya-(r.awy||0))*f; r.awn=(r.awn||0)+(no-(r.awn||0))*f; r.awc=(r.awc||0)+(cr-(r.awc||0))*f;
  if(!J&&Math.abs(r.awr)+Math.abs(r.awy)+Math.abs(r.awn)+Math.abs(r.awc)<0.004) r.awr=r.awy=r.awn=r.awc=0; }
/* he sets up for the FIRST jump of a lane, two to three bike lengths before its face, sinks into the bike without haste and stays there: the legs let go as he leaves the lip. (Point J: he ducked and rose within four tenths of a second before EVERY jump, eight times in one
   lane: between two jumps the landing has bent his legs already.) tl = seconds to the lip, d = the flight (m), run = the ground before it since the last touch (m) */
export function airPre(tl,d,run){ return tl>0&&tl<0.95?0.30*(1-sstep(0.42,0.95,tl))*sstep(8,15,d)*sstep(11,18,run==null?20:run):0; }

/* ---------------- STRAIGHT IS STRAIGHT (number 17). The Supercross maps were traced by hand from drawings: a lane between two corners came out with waves of half a metre to a metre, 8 to 18 degrees left and right. Riders who followed them swerved in the
   air (up to two g sideways while flying) and rocked from side to side down every rhythm lane. evenLanes(c), once, before the ramps and the ground are made: the real corners (a turn of more than 34 degrees one way) and the place where the start joins stay
   where they are, what lies between them is drawn out into a straight or one long gentle bend; nothing moves more than about a metre, less where two lanes run side by side. Stadiums only (outdoors the land was measured) ---------------- */
const TAU=Math.PI*2, norm=a=>{ while(a>Math.PI) a-=TAU; while(a<-Math.PI) a+=TAU; return a; };
/* (N1, 2026-12-27, the CEO: "they'll zigzag ... no, they just got to keep moving forward") one smooth line through the points X with the weights W: min sum W (x-X)^2 + a sum (third difference)^2 on the closed loop: the bend changes gently from one point to the next and
   nothing else moves. A banded solve (the loop laid out with some overlap at both ends; open: a road with two ends), a few milliseconds, once per course */
export function fair(X,W,a,open,B,S){ const n=X.length, E=open?0:Math.min(n-1,B?360:120), M=n+2*E, f=()=>new Float64Array(M), b0=f(), b1=f(), b2=f(), b3=f(), y=f(), q=i=>(((i-E)%n)+n)%n; for(let i=0;i<M;i++){ b0[i]=W[q(i)]; y[i]=W[q(i)]*X[q(i)]; }
  for(let j=0;j+3<M;j++){ b0[j]+=a; b0[j+1]+=9*a; b0[j+2]+=9*a; b0[j+3]+=a; b1[j]-=3*a; b1[j+1]-=9*a; b1[j+2]-=3*a; b2[j]+=3*a; b2[j+1]+=3*a; b3[j]-=a; }
  if(B) for(let j=0;j+2<M;j++){ const b=B[q(j+1)]; if(!(b>0)) continue; b0[j]+=b; b0[j+1]+=4*b; b0[j+2]+=b; b1[j]-=2*b; b1[j+1]-=2*b; b2[j]+=b; if(S){ const t=b*S[q(j+1)]; y[j]+=t; y[j+1]-=2*t; y[j+2]+=t; } }   /* (B, r3d-straight.js: + sum B (second difference - S)^2: the bend is drawn towards S, a straight where S is 0) */
  for(let i=0;i<M;i++){ let d=b0[i], l1=b1[i], l2=b2[i]; if(i>0){ const e=b0[i-1]; d-=b1[i-1]*b1[i-1]*e; l1-=b1[i-1]*b2[i-1]*e; l2-=b1[i-1]*b3[i-1]*e; y[i]-=b1[i-1]*y[i-1]; } if(i>1){ const e=b0[i-2]; d-=b2[i-2]*b2[i-2]*e; l1-=b2[i-2]*b3[i-2]*e; y[i]-=b2[i-2]*y[i-2]; } if(i>2){ d-=b3[i-3]*b3[i-3]*b0[i-3]; y[i]-=b3[i-3]*y[i-3]; }
    b0[i]=d; b1[i]=l1/d; b2[i]=l2/d; b3[i]/=d; }
  for(let i=M-1;i>=0;i--){ let v=y[i]/b0[i]; if(i+1<M) v-=b1[i]*y[i+1]; if(i+2<M) v-=b2[i]*y[i+2]; if(i+3<M) v-=b3[i]*y[i+3]; y[i]=v; } for(let i=0;i<n;i++) X[i]=y[i+E]; }
/* THE MEASURED ROADS OUTDOORS (N1, 2026-12-27). Traced from above, point by point, a road's middle wavers by 5 to 20 cm every 8 to 15 m: too little to see in the dirt, but every rider keeps his distance from it, and at 20 m/s his bike pointed 2 to 4 degrees left and
   right and rocked twice a second on every straight. One fair line through the same points: a wave shorter than about 30 m goes on the straights, shorter than 11 m in the turns, whose place and radius stay; nothing moves more than 40 cm. The road, its jumps, the
   ruts and the riders all lie on that line */
function evenRoad(c){ const N=c.N, ds=c.ds, q=i=>((i%N)+N)%N, M=x=>Math.max(1,Math.round(x/ds)); c.even=0; if(N<200) return 0;
  const W=new Float64Array(N).fill(1), hold=(i,w)=>{ const j=q(i); if(W[j]<w) W[j]=w; };
  let i0=0; while(i0<N&&Math.abs(c.k[i0])>1/30) i0++; if(i0>=N) return 0;
  for(let a=0;a<N;a++){ const k0=c.k[q(i0+a)]; if(Math.abs(k0)<=1/30) continue; const sg=k0>0?1:-1; let e=a, gap=0, turn=0; for(let b=a;b<a+N;b++){ const k=c.k[q(i0+b)]*sg; if(k>1/30){ e=b; gap=0; } else if(k<-1/30||(gap+=ds)>3) break; turn+=Math.max(0,k)*ds; }
    if(turn>0.35){ for(let b=a-M(2);b<=e+M(2);b++) hold(i0+b,400); for(let b=1;b<=M(8);b++){ const w=Math.pow(400,1-b/(M(8)+1)); hold(i0+a-M(2)-b,w); hold(i0+e+M(2)+b,w); } } a=Math.max(a,e); }   /* (the turns, soft at both ends) */
  if(c.join!=null){ const j=Math.round(c.join/ds), w=M(6); for(let k=-w;k<=w;k++) hold(j+k,1+400*(1-Math.abs(k)/(w+1))); }   /* (where the start road runs in) */
  const X=Float64Array.from(c.x), Z=Float64Array.from(c.z), a=Math.pow(30/(2*Math.PI)/ds,6); fair(X,W,a); fair(Z,W,a); let most=0;
  for(let i=0;i<N;i++){ let dx=X[i]-c.x[i], dz=Z[i]-c.z[i]; const d=Math.hypot(dx,dz); if(!(d<3)) return 0; if(d>most) most=d; }
  for(let i=0;i<N;i++){ c.x[i]=X[i]; c.z[i]=Z[i]; } bends(c,X,Z,q,M(2),M(3)); return c.even=most; }
/* the headings and the bend of a line that moved */
function bends(c,X,Z,q,w2,w3){ const N=c.N, ds=c.ds, K=new Float64Array(N); for(let i=0;i<N;i++) c.th[i]=Math.atan2(Z[q(i+1)]-Z[q(i-1)],X[q(i+1)]-X[q(i-1)]);
  for(let i=0;i<N;i++) K[i]=norm(c.th[q(i+w2)]-c.th[q(i-w2)])/(2*w2*ds); for(let i=0;i<N;i++){ let s=0, n=0; for(let k=-w3;k<=w3;k++){ const g=1-Math.abs(k)/(w3+1); s+=K[q(i+k)]*g; n+=g; } c.k[i]=s/n; } }
export function evenLanes(c){
  if(c&&c.kind==="outdoor"&&c.even==null&&c.x&&c.th&&c.k&&c.asis) return evenRoad(c);
  if(!c||c.kind==="outdoor"||c.even!=null||!c.x||!c.th||!c.k) return 0; const N=c.N, ds=c.ds, q=i=>((i%N)+N)%N, free=new Float64Array(N).fill(1), M=x=>Math.max(1,Math.round(x/ds)); c.even=0;
  /* the corners: a run of one-way curvature (tighter than 45 m, small gaps allowed) that turns more than 34 degrees */
  let i0=0; while(i0<N&&Math.abs(c.k[i0])>1/45) i0++; for(let a=0;a<N;a++){ const i=q(i0+a), sg=c.k[i]>0?1:-1; if(Math.abs(c.k[i])<=1/45) continue; let b=a, gap=0, e=a; while(b+1<N+1){ const kk=c.k[q(i0+b+1)]*sg; if(kk>1/45){ gap=0; e=b+1; } else if(++gap>M(2)) break; b++; } let turn=0; for(let k=a;k<e;k++) turn+=norm(c.th[q(i0+k+1)]-c.th[q(i0+k)]); if(Math.abs(turn)>0.6) for(let k=a-M(1);k<=e+M(1);k++) free[q(i0+k)]=0; a=Math.max(a,e); }
  if(c.join!=null){ const j=Math.round(c.join/ds); for(let k=-M(16);k<=M(16);k++){ const d=Math.abs(k)*ds; free[q(j+k)]=Math.min(free[q(j+k)],sstep(6,16,d)); } }
  { const f2=free.slice(), w=M(3); for(let i=0;i<N;i++){ let m=1; for(let k=-w;k<=w;k++) m=Math.min(m,free[q(i+k)]+Math.abs(k)/w); f2[i]=Math.min(1,m); } free.set(f2); }   /* (soft ends) */
  const X=Float64Array.from(c.x), Z=Float64Array.from(c.z); let nx=new Float64Array(N), nz=new Float64Array(N); const pass=(w,n)=>{ for(let t=0;t<n;t++){ for(let i=0;i<N;i++){ if(free[i]<=0){ nx[i]=X[i]; nz[i]=Z[i]; continue; } const a=q(i-w), b=q(i+w), a2=q(i-(w>>1)), b2=q(i+(w>>1)), f=free[i]*0.8; nx[i]=X[i]+f*((X[a]+X[b]+X[a2]+X[b2])/4-X[i]); nz[i]=Z[i]+f*((Z[a]+Z[b]+Z[a2]+Z[b2])/4-Z[i]); } X.set(nx); Z.set(nz); } };
  pass(M(12),60); pass(M(7),60); pass(M(4),40); pass(M(2),20); let most=0;
  /* (how far a point may move: 1.1 m, less where another lane runs close by) */
  const st=M(2), lim=new Float64Array(N).fill(1.1); for(let i=0;i<N;i+=st){ let b=99; for(let k=0;k<N;k+=st){ let d=Math.abs(i-k); d=Math.min(d,N-d)*ds; if(d<18) continue; const e=Math.hypot(c.x[i]-c.x[k],c.z[i]-c.z[k]); if(e<b) b=e; } const l=clamp(0.35+(b-8)*0.25,0.35,1.1); for(let k=-st;k<=st;k++) lim[q(i+k)]=Math.min(lim[q(i+k)],l); }
  for(let i=0;i<N;i++){ const dx=X[i]-c.x[i], dz=Z[i]-c.z[i], d=Math.hypot(dx,dz), l=lim[i]; if(d>0.6*l){ const g=(0.6*l+0.4*l*Math.tanh((d-0.6*l)/(0.4*l)))/d; X[i]=c.x[i]+dx*g; Z[i]=c.z[i]+dz*g; } } pass(M(1.5),6);
  /* (N1: where a corner that stays meets a lane that moved, and where a point held at its limit stood next to one that was not, the line jumped 10 to 70 degrees from one half metre to the next (34 stadium tracks: 502 such places, 425 zigzags): every rider who kept his
     distance from it was thrown sideways there, lap after lap. One smooth line over the whole loop takes them out: no place over 9 degrees left, 33 bends of the 425; the corners keep their place and get 4 to 5 m of radius instead of 3 to 3.5; the start's join is held) */
  { const W=new Float64Array(N).fill(1), a=6000/Math.pow(ds/0.5,6); if(c.join!=null){ const j=Math.round(c.join/ds), w=M(6); for(let k=-w;k<=w;k++) W[q(j+k)]=1+150*(1-Math.abs(k)/(w+1)); } fair(X,W,a); fair(Z,W,a); }
  for(let i=0;i<N;i++) most=Math.max(most,Math.hypot(X[i]-c.x[i],Z[i]-c.z[i]));
  const w2=M(2), K=new Float64Array(N); for(let i=0;i<N;i++){ c.x[i]=X[i]; c.z[i]=Z[i]; } for(let i=0;i<N;i++) c.th[i]=Math.atan2(Z[q(i+1)]-Z[q(i-1)],X[q(i+1)]-X[q(i-1)]);
  for(let i=0;i<N;i++) K[i]=norm(c.th[q(i+w2)]-c.th[q(i-w2)])/(2*w2*ds); const w3=M(3); for(let i=0;i<N;i++){ let s=0, n=0; for(let k=-w3;k<=w3;k++){ const g=1-Math.abs(k)/(w3+1); s+=K[q(i+k)]*g; n+=g; } c.k[i]=s/n; }
  return c.even=most; }
/* ---------------- A FLIGHT IS A STRAIGHT LINE seen from above: from where he leaves the lip to where he comes down nobody can steer. flyLine(...) lays it when his front wheel leaves (r.fl), latOn(r, fr, s) = how far beside the middle of the road that line
   runs at s (null: the flight is over) ---------------- */
export function flyLine(r,C,K,s0,lat0,s1,lat1,vh){ const a=K.frame(C,s0,{}), b=K.frame(C,s1,{}), x0=a.x-Math.sin(a.th)*lat0, z0=a.z+Math.cos(a.th)*lat0, x1=b.x-Math.sin(b.th)*lat1, z1=b.z+Math.cos(b.th)*lat1, S=K.wrap(C,s1-s0); if(!(S>2&&S<70)) return r.fl=null;
  const m=K.frame(C,s0+S/2,{}), lm=((x0+x1)/2-m.x)*-Math.sin(m.th)+((z0+z1)/2-m.z)*Math.cos(m.th), sag=Math.abs(lm-(lat0+lat1)/2); const th=Math.atan2(z1-z0,x1-x0);
  return r.fl={x0:x0,z0:z0,x1:x1,z1:z1,s0:s0,S:S,l0:lat0,l1:lat1,th:th,dh:norm((vh!=null?vh:th)-th),b:sag>1.2?1.2/sag:1,w:0,t:0}; }
export function latOn(r,C,K,fr,s){ const f=r.fl; let u=K.wrap(C,s-f.s0+2)-2; if(u<-0.5||u>f.S) return null; const w=clamp(u/f.S,0,1), px=f.x0+(f.x1-f.x0)*w, pz=f.z0+(f.z1-f.z0)*w, l=(px-fr.x)*-Math.sin(fr.th)+(pz-fr.z)*Math.cos(fr.th), lc=f.l0+(f.l1-f.l0)*w; f.w=w; return lc+(l-lc)*f.b; }
export function flyHead(r,th,dt){ const f=r.fl; f.t+=Math.max(0,dt); return norm(f.th-th)*f.b+f.dh*Math.exp(-f.t/0.12); }
