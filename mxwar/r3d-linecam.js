/* MOTOCROSS WAR 3D - THE ACTION CAMERA AT THE FINISH LINE (the CEO, 2026-12-26: "Camera work on the finishes need to be better. I said you shouldn't be following the first place guy after. You just have to set up a camera near, an action camera near
   the finish line"; 2026-12-27: "The camera guy definitely needs to do a better job, especially at the end, the finish. Like you don't get to see the full bike trick at the finish line. Keep zooming in, zooming out, zooming in, zooming out").
   One planted lens beside the place where they land from the finish-line jump (r3d-finish.js pickLine() finds it), that looks back at everybody who comes: from under the banner, between the fires, through the air at the lens.
     THE LENS NEVER ZOOMS: its angle is worked out once, from the nearest a flying rider comes to it, so that the whole man with his bike and the biggest trick is in the picture from the lip to the landing (fovOf()).
     IT ONLY TURNS, and as little as it must: a man far away is left where he is in the picture (the line, the banner and the fires stay), one in the air is held near the middle; it never turns further than the place where they roll out.
     THE WINNER FIRST: his whole trick and his landing, whoever comes behind him; then the next one, and the next: each hand-over is one soft swing that comes to rest on the new man. Two side by side are in the picture together.
   Used from 2.6 s before the winner until nobody is due for a few seconds (r3d-finish.js, r3d-director.js). No allocation. */
import {clamp,sstep} from "./r3d-util.js";
const PI=Math.PI, R2D=180/PI, lerp=(a,b,t)=>a+(b-a)*t, wr=a=>a>PI?a-2*PI:a<-PI?a+2*PI:a;
/* K: a, e the lens' turn (from the line of rest) and tilt, va, ve its speed; oa, oe what is left of the last hand-over (critically damped, ova, ove its speed); i the man it is on; g the second man's share; fe the tilt he asks for, a little smoothed (whoops, landings);
   wa, we, wv, wu, n what the lens wanted last and how fast that moved (n: pictures since the last hand-over) */
const K={on:false,a:0,e:0,va:0,ve:0,oa:0,oe:0,ova:0,ove:0,om:7,i:-1,g:0,fe:0,hold:0,wa:0,we:0,wv:0,wu:0,n:0,pid:-1,py:0,vy:0,em:0,gr:0,sk:{}}, Q={pos:{x:0,y:0,z:0}};
/* the seconds until he is at the line (negative: he has just gone over it) */
export function due(V,r){ const L=V.C.L; let d=-(r.s||0)%L; if(d<0) d+=L; if(d>L-32) d-=L; if(r.onStart) return 1e9; return d/Math.max(4,r.v||0); }
/* metres past the line (negative: before it) */
export function past(V,r){ const L=V.C.L; let d=(r.s||0)%L; if(d<0) d+=L; return d>L*0.5?d-L:d; }
const comes=(V,i,r)=>!!(r&&r.pos&&!r.gone&&!r.crash&&!r.ex&&!(V.exit&&V.exit.on&&V.exit.st(i)>0));
/* the next one: in how many seconds (1e9: nobody); nextMan: which one (-1: nobody) */
export function nextMan(V){ let b=1e9, k=-1; for(let i=0;i<V.rs.length;i++){ const r=V.rs[i]; if(!comes(V,i,r)) continue; const t=due(V,r); if(t>-0.25&&t<b){ b=t; k=i; } } return k; }
export function nextIn(V){ const k=nextMan(V); return k<0?1e9:due(V,V.rs[k]); }
/* the one angle of this lens (degrees, upright): bh x bw metres round the rider fit at dn metres, whatever the shape of the screen */
export const fovOf=(c,asp)=>clamp(2*Math.atan(Math.max(c.bh/2,(asp<1?c.bw*0.80:c.bw)/2/asp)/Math.max(2,c.dn))*R2D,15,54);
export const who=()=>K.on?K.i:-1;
/* N8 step 2: for how long nobody has been in the picture (s): the page ends the shot when that is more than 0.4 s and goes back to the line when the next man comes */
export const emptyFor=()=>K.on?K.em:0;
export const peek=()=>({a:K.a,wa:K.wa,oa:K.oa,ova:K.ova,n:K.n,i:K.i,g:K.g,sk:Object.keys(K.sk).filter(k=>K.sk[k]).join(",")});   /* (the tests) */
/* c: {x,y,z the lens; lx,ly,lz where it rests; dn,bh,bw its frame; lip, land: metres past the line where they take off and land (none: -6, 4); e1, e2: how far past the line it stays with the winner, with the others; ah: the furthest turn} */
export function lineRig(V,c,dt,snap,E,T,RG,first){
  E.set(c.x,c.y,c.z); const asp=V.W/Math.max(1,V.H), fov=fovOf(c,asp), hv=fov/R2D/2, hh=Math.atan(Math.tan(hv)*asp), dx=c.lx-E.x, dz=c.lz-E.z, dL=Math.max(3,Math.hypot(dx,dz)), b=Math.atan2(dz,dx), e0=Math.atan2((c.ly||0)+1.5-E.y,dL);
  const land=c.land==null?4:c.land, lip=c.lip==null?-6:c.lip, e1=c.e1==null?land+4.5:c.e1, e2=c.e2==null?land+1.5:c.e2;
  /* whose turn is it: the winner until he has landed and rolled a few metres, then the first one in the way who has not gone through yet; the one it is on keeps it until he is through */
  const nd=nextIn(V);   /* (N8 step 2: the next man is due within 2 s: the winner is let go 3 m after his landing, the lens goes back to the line) */
  let i0=-1, p0=-1e9, i1=-1, p1=-1e9, wi=-1;
  for(let i=0;i<V.rs.length;i++){ const r=V.rs[i]; if(!r||!r.pos||r.onStart) continue; const w=r===first, p=past(V,r), ld=!w&&r.ex&&!r.gone&&!r.crash&&p>-2&&p<=e2&&!(V.exit&&V.exit.st(i)>1);   /* (ld: he is over the line and in the air or landing: his race is over (r.ex), but the lens stays with him until he is down: it lost every man but the winner in the middle of his jump) */
    if(!w&&!ld&&!comes(V,i,r)||w&&(r.gone||r.crash)) continue; if(w&&p<e1&&p>-90){ wi=i; }
    if(!w){ if(snap||!K.on) K.sk[i]=0; else if(K.sk[i]){ if(p>e2+2||p<-30) K.sk[i]=0; else continue; }   /* (a man who shoots past the lens at arm's length is not followed: he flashes by, out of the picture, and the lens stays calm for the next one) */
      if(p>-30&&p<=e2){ const rx=r.pos.x-E.x, rz=r.pos.z-E.z, fx=Math.cos(r.th||0), fz=Math.sin(r.th||0), al=rx*fx+rz*fz; if(al>-2.8&&al<12&&Math.abs(rx*fz-rz*fx)<2.4){ K.sk[i]=1; continue; } } }
    if(p>(w?(nd<2?Math.min(e1,land+3):e1):e2)||p<-70) continue; if(p>p0){ i1=i0; p1=p0; i0=i; p0=p; } else if(p>p1){ i1=i; p1=p; } }
  if(wi>=0){ if(i0!==wi){ i1=i0; p1=p0; i0=wi; p0=past(V,V.rs[wi]); } }
  else if(K.on&&!snap&&K.i>=0&&K.i!==i0&&i0>=0){ const r=V.rs[K.i]; if(r&&r.pos&&!r.gone&&!r.crash&&p0-past(V,r)<1.2&&past(V,r)<e2&&past(V,r)>-70){ i1=i0; p1=p0; i0=K.i; p0=past(V,r); } }   /* (two men wheel to wheel: it does not jump between them) */
  if(i0>=0&&i0!==wi&&i1>=0&&p0>1.5&&p1<=0.5&&!snap&&c.vs&&c.vs[i1]){ const r1=V.rs[i1]; if((0.5-p1)/Math.max(6,r1.v||9)<0.7){ K.sk[i0]=1; i0=i1; p0=p1; i1=-1; p1=-1e9; } }   /* (a bunch: the next man's line comes before the last man's landing: at Fox they jump after the line, four men within a second, and the lens stayed in the air with each while the next crossed out of the picture) */
  const r0=i0>=0?V.rs[i0]:null, due0=r0?(lip-6-p0)/Math.max(5,r0.v||9):99, on0=!!r0&&due0<3.4&&!(i0!==wi&&due0>0.7&&!snap&&K.on&&K.i>=0&&K.i!==i0&&c.va&&!c.va[i0]&&c.vs[K.i]);   /* (the next man goes behind the dirt on his way: the one in the picture stays in it until he comes out) */
  /* nobody due at the line: whom else the lens shows from where it stands (pick()): the next man as soon as it sees him on his way, the winner while he stands or rolls slowly in its reach, the man just home, anyone in sight */
  const ip=!on0&&c.vs?pick(V,c,E,b,hh,fov,first,snap):-1, iq=on0?i0:ip, rq=iq>=0?V.rs[iq]:null;
  /* where the lens wants to look: his own direction, but as long as he is far away only so much that he stays inside the picture */
  let a=0, e=e0;
  if(rq&&K.pid===iq&&dt>0&&!snap) K.vy+=((rq.pos.y-K.py)/dt-K.vy)*(1-Math.exp(-dt/0.05)); else K.vy=0; if(rq){ K.py=rq.pos.y; K.pid=iq; } LVY=clamp(K.vy,-14,10);   /* (N8: where he will be a moment from now: the tilt leads him instead of lagging behind: the wheels of a man who falls stay in) */
  const ap=p=>p<Math.min(lip,0)-1;
  if(on0){ aim(r0,E,b,e0,hh,hv,c,A0,i0===wi?0:3.6,ap(p0)); if(i0!==wi&&(snap||!K.on||K.i===i0)&&c.vs&&c.vs[i0]&&inR(A0.r,c,hh,ap(p0))) fit(A0,c); else if(!(c.free&&i0===wi)) wait(A0,p0,lip,hh,e0); a=A0.a; e=A0.e;   /* (one it has already found on his way, or sees as the shot begins, stays in the picture: it does not go back to the line without him) */
    let g=0; if(i1>=0&&asp>1.2){ const r1=V.rs[i1], gap=(p0-p1)/Math.max(6,r1.v||9); g=(i0===wi?0.22:0.5)*sstep(0.62,0.24,gap)*(1-sstep(land-3,land+1,p0)); if(g>0.002||K.g>0.002){ aim(r1,E,b,e0,hh,hv,c,A1,3.6,ap(p1)); if(!(c.free&&i0===wi)) wait(A1,p1,lip,hh,e0); } }   /* (the man right behind a winner it is free to follow is where he really is: held back at the line, his share pulled the winner to the edge of High Point's first picture) */
    K.g=snap?g:K.g+(g-K.g)*(1-Math.exp(-Math.max(0,dt)/0.22)); if(K.g>0.002&&i1>=0){ a=lerp(a,A1.a,K.g); e=lerp(e,A1.e,K.g); } }
  else { K.g=0; if(rq){ aim(rq,E,b,e0,hh,hv,c,A0,3.6,ap(past(V,rq))); fit(A0,c); a=A0.a; e=A0.e; } }
  const id=iq;
  if(snap||!K.on||id!==K.i) K.fe=e; else if(dt>0) e=K.fe+=(e-K.fe)*(1-Math.exp(-dt/0.05));
  if(snap||!K.on){ K.on=true; K.oa=K.oe=K.ova=K.ove=K.va=K.ve=0; K.i=id; K.hold=0; K.n=0; }
  else if(id!==K.i&&id<0&&(K.hold+=dt)<0.35){ const x=Math.exp(-7*dt); K.va*=x; K.ve*=x; a=K.a+K.va*dt; e=K.e+K.ve*dt; K.oa=K.oe=K.ova=K.ove=0; K.n=0; }   /* (nobody: it comes to rest where it is and stays there for a moment) */
  else if(id!==K.i){ K.oa=wr(K.a-a); K.oe=K.e-e; K.ova=K.va; K.ove=K.ve;   /* a hand-over: one soft swing, which begins with the speed the lens has just now */
    if(id>=0){ const h=0.04, v=(rq.v||0)*h; Q.pos.x=rq.pos.x+Math.cos(rq.th||0)*v; Q.pos.y=rq.pos.y; Q.pos.z=rq.pos.z+Math.sin(rq.th||0)*v; Q.th=rq.th||0; aim(Q,E,b,e0,hh,hv,c,A1,iq===wi?0:3.6,ap(past(V,rq))); if(!on0) fit(A1,c); else if(!(c.free&&i0===wi)) wait(A1,p0+(rq.v||0)*h,lip,hh,e0); K.ova-=clamp(wr(A1.a-A0.a)/h,-6,6); }
    K.om=id<0?3.2:on0?clamp(8.6-Math.abs(K.oa)*2.2,5.2,8.6):8.6; K.i=id; K.hold=0; K.n=0; }   /* (to a man it has found on his way, pick(): quick, or the picture is empty while it goes round) */
  else { K.hold=0; if(K.n>1&&dt>0){ const lim=0.04+8*dt*dt, ja=wr(a-K.wa-K.wv*dt), je=e-K.we-K.wu*dt; if(Math.abs(ja)>lim||Math.abs(je)>lim){ K.oa=wr(K.oa-ja); K.oe-=je; K.n=0; } } }   /* (what it wants jumps, another second man or one who falls: the jump goes into the swing, the lens itself never jumps) */
  if(dt>0){ if(K.n>0){ K.wv=wr(a-K.wa)/dt; K.wu=(e-K.we)/dt; } K.n++; K.wa=a; K.we=e;
    const om=K.om, x=Math.exp(-om*dt); let t=(K.ova+om*K.oa)*dt; K.ova=(K.ova-om*t)*x; K.oa=(K.oa+t)*x; t=(K.ove+om*K.oe)*dt; K.ove=(K.ove-om*t)*x; K.oe=(K.oe+t)*x; }
  { let a1=wr(a+K.oa); const e1=clamp(e+K.oe,-0.75,0.95);
    if(!snap&&dt>0){ const st=wr(a1-K.a), lm=(iq>=0&&(iq===wi||!on0)?6:4.4)*dt; if(st>lm||st<-lm){ const q=wr(K.a+(st>0?lm:-lm)); K.oa=wr(K.oa+q-a1); K.ova=0; a1=q; } }   /* (nobody whips a big camera round: 250 degrees a second at the most; the man who is quicker than that goes out of the picture and the rest of the way is a soft swing) */
    if(snap) K.va=K.ve=0; else if(dt>0){ K.va=wr(a1-K.a)/dt; K.ve=(e1-K.e)/dt; } K.a=a1; K.e=e1; }
  T.set(E.x+Math.cos(b+K.a)*dL,E.y+Math.tan(K.e)*dL,E.z+Math.sin(b+K.a)*dL); RG.fov=fov;
  /* (N8 step 2: is anybody in the picture? the lens' own direction and angle are known here) */
  { let fx=T.x-E.x, fy=T.y-E.y, fz=T.z-E.z; const fl=Math.hypot(fx,fy,fz)||1; fx/=fl; fy/=fl; fz/=fl; let rx=-fz, rz=fx; const rl=Math.hypot(rx,rz)||1; rx/=rl; rz/=rl; const ux=-fy*rz, uy=fx*rz-fz*rx, uz=fy*rx, tv=Math.tan(fov/R2D/2);   /* (up = right x forward: with the sign of its height turned round, a lens that tilted 3 degrees had a man straight ahead "out of the picture") */ let any=false;
    for(let i=0;i<V.rs.length&&!any;i++){ const r=V.rs[i]; if(!r||!r.pos||r.gone||c.vs&&i<c.vs.length&&!c.vs[i]) continue; const dx=r.pos.x-E.x, dy=r.pos.y+0.4-E.y, dz=r.pos.z-E.z, z=dx*fx+dy*fy+dz*fz; if(z<1||z>200||c.vs&&0.85/(z*tv)<0.05) continue; if(Math.abs((dx*rx+dz*rz)/(z*tv*asp))<0.92&&Math.abs((dx*ux+dy*uy+dz*uz)/(z*tv))<0.92) any=true; }   /* (a man behind the dirt, a hill or the flagger's stand, or a speck far away, is nobody: c.vs, r3d-finish.js; at the 1996 round one 220 m away, a twentieth of the picture's height, kept the empty picture from counting for 0.4 s) */
    if(snap){ K.em=0; K.gr=0.8; } else if(dt>0){ if(K.gr>0) K.gr-=dt; else K.em=any?0:K.em+dt; } } RG.roll=0; RG.near=0.25; RG.clr=0.5; RG.follow=true; }
const A0={a:0,e:0,r:0}, A1={a:0,e:0,r:0}; let LVY=0;
/* NOBODY DUE AT THE LINE (the CEO, 2026-12-26: "they also have to show all the other guys coming up over the finish line ... pan to it and then go back to Emig"): the lens stays where it stands and turns to whoever it really sees (c.vs: the sight lines
   r3d-finish.js looks along, a few riders a frame): first the next man home, as soon as he is in sight, then the next ones (due within 8 s), the winner while he stands or rolls slowly within its reach (never one who rides away), a man just home,
   anyone at all; of a kind the one nearest to where it looks now. The one it is on keeps it against others of his own kind. Never further round than PK toward the road they come on, nor than where they roll out (c.ah) */
const PK=1.15;
function pick(V,c,E,b,hh,fov,w,snap){
  const rs=V.rs, vs=c.vs, tv=Math.tan(fov/R2D/2), n=Math.min(rs.length,vs.length), m=hh*0.6, lo=c.as>0?-PK-m:-(c.ah||0)-m, hi=c.as>0?(c.ah||0)+m:PK+m; let bi=-1, bc=-1, bs=-1e9, kc=-1, nx=-1, nb=1e9;
  for(let i=0;i<n;i++){ const r=rs[i]; if(r===w||i===c.wi||!comes(V,i,r)) continue; const t=due(V,r); if(t>-0.25&&t<nb){ nb=t; nx=i; } }   /* (the next man home) */
  for(let i=0;i<n;i++){ const r=rs[i]; if(!vs[i]||!r||!r.pos||r.gone||r.crash||r.onStart||K.sk[i]) continue;
    const x=r.pos.x-E.x, z=r.pos.z-E.z, d=Math.hypot(x,z); if(d<4.5) continue; const p=past(V,r), wn=r===w||i===c.wi, on=!wn&&p<-2&&comes(V,i,r), t=on?due(V,r):99, h=0.85/(d*tv); if(h<(on&&t<12?0.04:0.06)) continue;   /* (h: his share of the picture's height; the next ones are looked for further away) */
    const ya=wr(Math.atan2(z,x)-b), el=Math.atan2(r.pos.y+0.8-E.y,d), sw=K.on&&!snap?Math.abs(wr(ya-K.a)):0, cm=p<Math.min(c.lip==null?-6:c.lip,0)-1; if((cm?ya<-PK-m||ya>PK+m:ya<lo||ya>hi)||el<-0.75||el>0.9||sw>1.25&&i!==nx) continue;   /* (a long swing only for the next man) */
    const ok=!c.va||c.va[i]||!on; let cl=0; if(wn){ if((r.v||0)>5.5) continue; cl=2; } else if(i===nx&&ok) cl=4; else if(on&&t<8&&ok) cl=3; else if(p>=-2&&p<90) cl=1;
    if(i===K.i&&!snap) kc=cl; const s=cl*10+Math.min(h,0.5)*6-sw*1.6-(cl>=3?Math.min(30,t)*0.12:0); if(s>bs){ bs=s; bi=i; bc=cl; } }
  return kc>=0&&kc>=bc?K.i:bi; }
/* can the lens have him in its picture from where it stands (it sees him, and he is within its reach: at Anaheim they come in from the side where they roll out) */
export function canSee(V,c,i){ const r=V.rs[i]; if(!c||!r||!r.pos||c.vs&&!c.vs[i]) return false; const asp=V.W/Math.max(1,V.H), hh=Math.atan(Math.tan(fovOf(c,asp)/R2D/2)*asp), b=Math.atan2(c.lz-c.z,c.lx-c.x), ya=wr(Math.atan2(r.pos.z-c.z,r.pos.x-c.x)-b), m=hh*0.4;   /* (well inside the reach the lens turns to (inR(): 0.6): at Millville it came back with the next man at the very edge of it, and waited at the empty line for him for 1.1 s) */
  return past(V,r)<Math.min(c.lip==null?-6:c.lip,0)-1?Math.abs(ya)<=PK+m:c.as>0?ya>=-PK-m&&ya<=(c.ah||0)+m:ya>=-(c.ah||0)-m&&ya<=PK+m; }
/* the same limits for the turn itself, and for where he is */
function fit(o,c){ if(c.as>0) o.a=Math.max(o.a,-PK); else o.a=Math.min(o.a,PK); }
function inR(r,c,hh,ap){ const m=hh*0.6; return ap?r>=-PK-m&&r<=PK+m:c.as>0?r>=-PK-m&&r<=(c.ah||0)+m:r>=-(c.ah||0)-m&&r<=PK+m; }
/* THE CAMERA WAITS AT THE LINE: a man who is still to come moves the lens by 20 degrees at the most, and not at all while he rides on another lane out of the picture (it swung round after a man 45 m before the line who rode past right behind it); from the lip on it is free to go with him */
function wait(o,p,lip,hh,e0){ const f=1-sstep(lip-6,lip+1,p); if(f<=0) return; const w=1-sstep(0.35+hh*0.7,0.35+hh*1.5,Math.abs(o.r)); o.a=lerp(o.a,clamp(o.a,-0.35,0.35)*w,f); o.e=lerp(o.e,lerp(e0,o.e,w),f); }
/* pm: a man who goes past closer to the lens than this is followed as if he went past at this distance: the turn stays a turn (he flew by at 0.9 m and the lens went round at 919 degrees a second); 0 for the winner, he stays in the middle */
function aim(r,E,b,e0,hh,hv,c,o,pm,ap){
  const p=r.pos, d=Math.max(1.2,Math.hypot(p.x-E.x,p.z-E.z)), near=sstep(30,9,d); let rx=p.x-E.x, rz=p.z-E.z; if(pm>0&&d<16){ const fx=Math.cos(r.th||0), fz=Math.sin(r.th||0), al=rx*fx+rz*fz, pe=rx*fz-rz*fx, sd=c.ah>0?(c.as>0?1:-1):(pe<0?-1:1), m0=pm*sstep(16,8,d), q=sd*Math.max(pe*sd,m0); rx=al*fx+q*fz; rz=al*fz-q*fx; } let a=wr(Math.atan2(rz,rx)-b); o.r=wr(Math.atan2(p.z-E.z,p.x-E.x)-b); if(ap) a=clamp(a,-PK,PK); else if(c.ah>0){ if(c.as>0){ if(a<-1.9) a+=2*PI; a=Math.min(a,c.ah); } else { if(a>1.9) a-=2*PI; a=Math.max(a,-c.ah); } }   /* (no further than where they roll out: nobody is followed; a man who has gone past behind the lens counts as further round, not as one who comes again; ap: he is still to come, whichever side he comes from: at High Point, Anaheim and Thunder Valley they come in from the side where they roll out) */
  const m=hh*lerp(0.56,0.14,near), n=hv*lerp(0.42,0.09,near), e=Math.atan2(p.y+0.12+clamp(LVY*0.07,-0.9,0.5)-0.2*near-E.y,d); o.a=a+clamp(-a,-m,m); o.e=e+clamp(e0-e,-n,n); }
