/* MOTOCROSS WAR 3D - THE MOUND HE DID NOT CLEAR (N1, 2026-12-28; the CEO: "physics and motion, the natural flow of things"). VIEW ONLY: how fast the drawn rider falls behind or makes up his schedule, and how high a bump throws him; places and times are the race's own.
   A man who is too slow for a jump comes down between its mounds and rides up the last one. He used to open the gas there, as if the road were free: at 38 to 47 km/h over a mound of 80 cm he was thrown up to two metres high and came down in the middle of the bend behind it
   (Columbus' hairpin, the two at Anaheim: 38 flights in 175 seconds of racing), stopped dead, or, with a slow man in front of him, hung over him in the air.
   crest(r,C,K,v) : how fast he may ride up to it now (m/s): so that he comes down before the bend behind it has really begun. No bend: 99, he may jump off it.
   hop(r,C,K,v)   : how long he will be in the air off it (s): the room he leaves to the man ahead of him.
   soak(C,K,s,lat,v,vz) : how much of the push of a mound legs and forks take out of the bike (m/s): a short mound goes through under him (he rises as the mound rises on the whole, not as its steepest metre), a long hill lifts him as it is. */
const G=9.81, clamp=(x,a,b)=>x<a?a:x>b?b:x, F={};
export function soak(C,K,s,lat,v,vz){ let y=-1e9, c=0; for(let x=0;x<=1.6;x+=0.2){ const g=K.ground(C,s-x,lat); if(g>y){ y=g; c=x; } } let lo=y, at=0; for(let x=0.25;x<=4;x+=0.25){ const g=K.ground(C,s-c-x,lat); if(g<lo-0.004){ lo=g; at=x; } else if(g>lo+0.06) break; } return at>0.5?clamp(vz-1.15*v*(y-lo)/at,1.5,3.2):1.5; }   /* (s: the middle of the bike, just past the top) */
/* once a jump: c = the last mound's top (m from the lip), u0 = from where on he rides at it, room = the way behind it until the road has turned by a third of a radian, vC = the pace at the top that brings him down within it, up = the face, as a share of his pace */
function moundOf(C,K,A){ if(A.md) return A.md; const d=A.b-A.a, g=u=>K.ground(C,A.a+u,0), M=A.md={c:0,u0:0,room:99,vC:99,up:0,on:false}; if(A.kind==="table"||!(d>4)) return M;
  let c=0, h=-1; for(let u=d+1.6;u>0.4*d;u-=0.25){ const y=g(u); if(y>h+0.001){ h=y; c=u; } else if(y<h-0.08) break; } let lo=h, at=0; for(let x=0.25;x<=5&&c-x>1;x+=0.25){ const y=g(c-x); if(y<lo-0.004){ lo=y; at=x; } else if(y>lo+0.06) break; }
  if(!(h-lo>0.3)||!(at>0.5)) return M; M.on=true; M.c=c; M.u0=Math.max(0.8,c-at-5); let m=0; for(let x=0;x<at;x+=0.25) m=Math.max(m,(g(c-x)-g(c-x-0.5))/0.5); M.av=(h-lo)/at; M.up=m; M.h=h; M.a=A.a;
  const th=K.frame(C,A.a+c,F).th; for(let x=0.5;x<=14;x+=0.5){ let q=K.frame(C,A.a+c+x,F).th-th; while(q>Math.PI) q-=2*Math.PI; while(q<-Math.PI) q+=2*Math.PI; if(Math.abs(q)>0.35){ M.room=Math.max(3.5,x); break; } }
  if(M.room<99){ let v=14; while(v>5.5&&far(C,K,M,v)>M.room) v-=0.25; if(v<14) M.vC=v; } return M; }
/* how far a man flies off its top at the pace v (m) */
export function far(C,K,M,v){ const vz=M.up*v, e=vz-clamp(vz-1.15*v*M.av,1.5,3.2), t=e/v; let x=0.5; while(x<30&&M.h+x*t-G*x*x/(2*v*v)>K.ground(C,M.a+M.c+x,0)) x+=0.25; return x; }
export const ahead=(r,C,K)=>on(r,C,K);
const on=(r,C,K)=>{ const as=C.arcs; if(!as||r.air||r.onStart||r.rem||r.crash) return null; for(let i=0;i<as.length;i++){ const A=as[i], u=K.wrap(C,r.s-A.a); if(u<26&&u>0.8){ const M=moundOf(C,K,A); if(M.on&&u>M.u0&&u<M.c+0.3) { M.u=u; return M; } } } return null; };
export function crest(r,C,K,v){ const M=on(r,C,K); if(!M||M.vC>90) return 99; return Math.sqrt(M.vC*M.vC+12*Math.max(0,M.c-0.4-M.u)); }
export function hop(r,C,K,v){ const M=on(r,C,K); return M?far(C,K,M,Math.max(5,v))/Math.max(5,v):0; }
export const _mound=moundOf, _far=far;   /* ahead: the mound he is riding at just now (null: none), M.c - M.u = the way to its top; far: how long he flies off it (m) */
