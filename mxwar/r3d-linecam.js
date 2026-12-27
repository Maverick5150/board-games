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
const K={on:false,a:0,e:0,va:0,ve:0,oa:0,oe:0,ova:0,ove:0,om:7,i:-1,g:0,fe:0,hold:0,wa:0,we:0,wv:0,wu:0,n:0}, Q={pos:{x:0,y:0,z:0}};
/* the seconds until he is at the line (negative: he has just gone over it) */
export function due(V,r){ const L=V.C.L; let d=-(r.s||0)%L; if(d<0) d+=L; if(d>L-32) d-=L; if(r.onStart) return 1e9; return d/Math.max(4,r.v||0); }
/* metres past the line (negative: before it) */
export function past(V,r){ const L=V.C.L; let d=(r.s||0)%L; if(d<0) d+=L; return d>L*0.5?d-L:d; }
const comes=(V,i,r)=>!!(r&&r.pos&&!r.gone&&!r.crash&&!r.ex&&!(V.exit&&V.exit.on&&V.exit.st(i)>0));
/* the next one: in how many seconds (1e9: nobody) */
export function nextIn(V){ let b=1e9; for(let i=0;i<V.rs.length;i++){ const r=V.rs[i]; if(!comes(V,i,r)) continue; const t=due(V,r); if(t>-0.25&&t<b) b=t; } return b; }
/* the one angle of this lens (degrees, upright): bh x bw metres round the rider fit at dn metres, whatever the shape of the screen */
export const fovOf=(c,asp)=>clamp(2*Math.atan(Math.max(c.bh/2,(asp<1?c.bw*0.80:c.bw)/2/asp)/Math.max(2,c.dn))*R2D,15,54);
export const who=()=>K.on?K.i:-1;
/* c: {x,y,z the lens; lx,ly,lz where it rests; dn,bh,bw its frame; lip, land: metres past the line where they take off and land (none: -6, 4); e1, e2: how far past the line it stays with the winner, with the others; ah: the furthest turn} */
export function lineRig(V,c,dt,snap,E,T,RG,first){
  E.set(c.x,c.y,c.z); const asp=V.W/Math.max(1,V.H), fov=fovOf(c,asp), hv=fov/R2D/2, hh=Math.atan(Math.tan(hv)*asp), dx=c.lx-E.x, dz=c.lz-E.z, dL=Math.max(3,Math.hypot(dx,dz)), b=Math.atan2(dz,dx), e0=Math.atan2((c.ly||0)+1.5-E.y,dL);
  const land=c.land==null?4:c.land, lip=c.lip==null?-6:c.lip, e1=c.e1==null?land+4.5:c.e1, e2=c.e2==null?land+1.5:c.e2;
  /* whose turn is it: the winner until he has landed and rolled a few metres, then the first one in the way who has not gone through yet; the one it is on keeps it until he is through */
  let i0=-1, p0=-1e9, i1=-1, p1=-1e9, wi=-1;
  for(let i=0;i<V.rs.length;i++){ const r=V.rs[i]; if(!r||!r.pos||r.onStart) continue; const w=r===first; if(!w&&!comes(V,i,r)||w&&(r.gone||r.crash)) continue; const p=past(V,r); if(w&&p<e1&&p>-90){ wi=i; } if(p>(w?e1:e2)||p<-70) continue; if(p>p0){ i1=i0; p1=p0; i0=i; p0=p; } else if(p>p1){ i1=i; p1=p; } }
  if(wi>=0){ if(i0!==wi){ i1=i0; p1=p0; i0=wi; p0=past(V,V.rs[wi]); } }
  else if(K.on&&!snap&&K.i>=0&&K.i!==i0&&i0>=0){ const r=V.rs[K.i]; if(r&&r.pos&&!r.gone&&!r.crash&&p0-past(V,r)<1.2&&past(V,r)<e2&&past(V,r)>-70){ i1=i0; p1=p0; i0=K.i; p0=past(V,r); } }   /* (two men wheel to wheel: it does not jump between them) */
  const r0=i0>=0?V.rs[i0]:null, due0=r0?(lip-6-p0)/Math.max(5,r0.v||9):99;
  /* where the lens wants to look: his own direction, but as long as he is far away only so much that he stays inside the picture */
  let a=0, e=e0;
  if(r0&&due0<3.4){ aim(r0,E,b,e0,hh,hv,c,A0); a=A0.a; e=A0.e;
    let g=0; if(i1>=0&&asp>1.2){ const r1=V.rs[i1], gap=(p0-p1)/Math.max(6,r1.v||9); g=(i0===wi?0.22:0.5)*sstep(0.62,0.24,gap)*(1-sstep(land-3,land+1,p0)); if(g>0.002||K.g>0.002){ aim(r1,E,b,e0,hh,hv,c,A1); } }
    K.g=snap?g:K.g+(g-K.g)*(1-Math.exp(-Math.max(0,dt)/0.22)); if(K.g>0.002&&i1>=0){ a=lerp(a,A1.a,K.g); e=lerp(e,A1.e,K.g); } }
  else K.g=0;
  const id=r0&&due0<3.4?i0:-1;
  if(snap||!K.on||id!==K.i) K.fe=e; else if(dt>0) e=K.fe+=(e-K.fe)*(1-Math.exp(-dt/0.05));
  if(snap||!K.on){ K.on=true; K.oa=K.oe=K.ova=K.ove=K.va=K.ve=0; K.i=id; K.hold=0; K.n=0; }
  else if(id!==K.i&&id<0&&(K.hold+=dt)<0.7){ const x=Math.exp(-7*dt); K.va*=x; K.ve*=x; a=K.a+K.va*dt; e=K.e+K.ve*dt; K.oa=K.oe=K.ova=K.ove=0; K.n=0; }   /* (nobody: it comes to rest where it is and stays there for a moment) */
  else if(id!==K.i){ K.oa=wr(K.a-a); K.oe=K.e-e; K.ova=K.va; K.ove=K.ve;   /* a hand-over: one soft swing, which begins with the speed the lens has just now */
    if(id>=0){ const h=0.04, v=(r0.v||0)*h; Q.pos.x=r0.pos.x+Math.cos(r0.th||0)*v; Q.pos.y=r0.pos.y; Q.pos.z=r0.pos.z+Math.sin(r0.th||0)*v; aim(Q,E,b,e0,hh,hv,c,A1); K.ova-=clamp(wr(A1.a-A0.a)/h,-6,6); }
    K.om=id<0?3.2:clamp(8.6-Math.abs(K.oa)*2.2,5.2,8.6); K.i=id; K.hold=0; K.n=0; }
  else { K.hold=0; if(K.n>1&&dt>0){ const lim=0.04+8*dt*dt, ja=wr(a-K.wa-K.wv*dt), je=e-K.we-K.wu*dt; if(Math.abs(ja)>lim||Math.abs(je)>lim){ K.oa=wr(K.oa-ja); K.oe-=je; K.n=0; } } }   /* (what it wants jumps, another second man or one who falls: the jump goes into the swing, the lens itself never jumps) */
  if(dt>0){ if(K.n>0){ K.wv=wr(a-K.wa)/dt; K.wu=(e-K.we)/dt; } K.n++; K.wa=a; K.we=e;
    const om=K.om, x=Math.exp(-om*dt); let t=(K.ova+om*K.oa)*dt; K.ova=(K.ova-om*t)*x; K.oa=(K.oa+t)*x; t=(K.ove+om*K.oe)*dt; K.ove=(K.ove-om*t)*x; K.oe=(K.oe+t)*x; }
  { const a1=wr(a+K.oa), e1=clamp(e+K.oe,-0.75,0.95); if(snap) K.va=K.ve=0; else if(dt>0){ K.va=wr(a1-K.a)/dt; K.ve=(e1-K.e)/dt; } K.a=a1; K.e=e1; }
  T.set(E.x+Math.cos(b+K.a)*dL,E.y+Math.tan(K.e)*dL,E.z+Math.sin(b+K.a)*dL); RG.fov=fov; RG.roll=0; RG.near=0.25; RG.clr=0.5; RG.follow=true; }
const A0={a:0,e:0}, A1={a:0,e:0};
function aim(r,E,b,e0,hh,hv,c,o){
  const p=r.pos, d=Math.max(1.2,Math.hypot(p.x-E.x,p.z-E.z)), near=sstep(30,9,d); let a=wr(Math.atan2(p.z-E.z,p.x-E.x)-b); if(c.ah>0){ if(c.as>0){ if(a<-1.9) a+=2*PI; a=Math.min(a,c.ah); } else { if(a>1.9) a-=2*PI; a=Math.max(a,-c.ah); } }   /* (no further than where they roll out: nobody is followed; a man who has gone past behind the lens counts as further round, not as one who comes again) */
  const m=hh*lerp(0.56,0.14,near), n=hv*lerp(0.42,0.16,near), e=Math.atan2(p.y+0.12-E.y,d); o.a=a+clamp(-a,-m,m); o.e=e+clamp(e0-e,-n,n); }
