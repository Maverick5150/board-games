/* MOTOCROSS WAR 3D - THE LEAN BETWEEN THE LIP AND THE DIRT, AND THE LEAN OF A CHANGE OF LANE (N1, 2026-12-27; the CEO: "Physics and motion. The natural flow of things"). VIEW ONLY: no place on the road, no speed, no time and no landing changes.
   WHAT WAS WRONG (measured in the rides): over a jump the bike came upright, whatever waited behind it, turning about its tyres: his whole body swung sideways in the air by up to 0.4 m; then he touched down upright in a bend and was laid
   over in a tenth of a second (up to 280 degrees a second), which looks like a push. And a change of lane began with a jerk of the bike: its lean started at full speed from one picture to the next.
   NOW: in the air the weight of man and bike flies straight on and the bike turns about it (HC over the tyres): from the lean he left the lip with, over upright if there is time, to the lean the place asks where he comes down (the bend there at
   his pace, and what it takes to turn out of the straight line he flew into the lane). He touches down leaning as the turn wants it, and nothing has to be thrown over.
   (20:40) THE WAY THROUGH THE AIR IS THE WAY OF THE WEIGHT: it was laid for the tyres, from the lip to the landing. A man who leaves the lip leaning 42 degrees (Columbus, 344 m: the ramp stands at the end of the hairpin) has his weight 65 cm
   beside them: he turned 5 degrees at the lip and 5 degrees back at the touch, each in one picture. lipLean(r, C, K, s1, T): before the way is laid (r3d-flow.js fly): r.e0, r.e1 = how far his weight stands beside the tyres at the lip and at the touch
   (m, + = right), r.eS their difference: he comes down that much further to the side he leaned to, by himself. shiftOf(C, K, A): the same for the lip of the arc A, known before he is there (he aims with it: r3d-lines.js aim).
   airLean(r, C, K, dt, gain): in the air with a flight line (r3d-flow.js r.fl): sets r.lean and its rate r.lv; true = done. r.ln.q = how far the tyres stand beside their line for it (m, + = right): 0 at the lip and at the touch.
   offLean(r, dt): on the ground: what is left of r.ln.q fades (a landing sooner than planned). sway(r, a, dt): r.alF = the sideways pull a (m/s2) he leans into, smooth from the first moment on. One small object a rider, nothing else allocated. */
import {clamp} from "./r3d-util.js";
import {HC} from "./r3d-air.js";
const G=9.81, S5=u=>u<=0?0:u>=1?1:u*u*u*(u*(u*6-15)+10), LEAN=0.55, RATE=1.1;   /* (LEAN: the most he touches down with; RATE: the most he turns the bike in the air, on the average of the way, rad/s) */
let wS=0; const o={}, nor=a=>{ while(a>Math.PI) a-=2*Math.PI; while(a<-Math.PI) a+=2*Math.PI; return a; };
/* the lean of a change of lane, with a soft end (step 6: the hard one at 0.22 rad let the lean stand still while the pull went from 6 to 3 m/s2, then it ran at 140 degrees a second from one picture to the next); swayOf: the pull that belongs to a lean */
const SW=0.22, p4=x=>Math.sqrt(Math.sqrt(x));
export const swayLean=a=>{ const x=Math.atan((a||0)/G)*0.7, q=x/SW; return x/p4(1+q*q*q*q); };
const swayOf=s=>{ const q=clamp(s/SW,-0.955,0.955); return G*Math.tan(q*SW/p4(1-q*q*q*q)/0.7); };
/* the lean he needs where he comes down */
function wanted(C,K,s1,l1,hd,v,gain){ const k0=K.frame(C,s1,o).k, th=o.th, k2=K.frame(C,K.wrap(C,s1+clamp(v*0.22,0.6,4)),o).k, k=k0+(k2-k0)*0.65, d=Math.max(0.3,1-k*l1), side=v*Math.sin(nor(hd-th));
  wS=0.8*swayLean(clamp(-side/0.3,-3,3)); return clamp(clamp(Math.atan(v*v*d*k/G)*gain,-LEAN,LEAN)+wS,-LEAN,LEAN); }   /* (wS: how much of it is for the steering out of the line he flew in) */
export function lipLean(r,C,K,s1,T,gain){ const P=r.ln||(r.ln={f:null,a0:0,a1:0,w0:0,T:1,q:0,end:false}), v=Math.max(3,r.vi!=null?r.vi:r.v||0), a0=clamp(r.rd!=null?r.rd:(r.lean||0)+swayLean(r.alF),-1,1), m=RATE*T, from=T<0.5?a0:0, F=r.fr;
  P.T=Math.max(0.15,T); P.a0=a0; P.a1=clamp(wanted(C,K,s1,r.lat||0,F.th+Math.atan2(r.vlD!=null?r.vlD:(r.vl||0),Math.max(2,v*(1-F.k*(r.lat||0)))),v,gain),from-m,from+m); P.sw=clamp(wS,-0.21,0.21); r.e0=HC*Math.sin(a0); r.eV=HC*Math.cos(a0)*clamp(r.rdv||0,-1.5,1.5); r.e1=HC*Math.sin(P.a1); return r.eS=clamp(r.e0-r.e1,-0.8,0.8); }
export function shiftOf(C,K,A){ const v=Math.max(3,A.vx*(C.rate||1)), a=K.frame(C,A.a,o).k, b=K.frame(C,K.wrap(C,A.b),o).k; return HC*(Math.sin(clamp(Math.atan(v*v*a/G)*0.84,-0.72,0.72))-Math.sin(clamp(Math.atan(v*v*b/G)*0.84,-LEAN,LEAN))); }
export function airLean(r,C,K,dt,gain){ const f=r.fl; let P=r.ln; if(!f||!(dt>0)) return false; if(!P){ lipLean(r,C,K,K.wrap(C,f.s0+f.S),Math.max(0.15,f.S/Math.max(3,r.v||0)),gain); P=r.ln; }
  if(P.f!==f){ P.f=f; P.w0=clamp(r.rdv||0,-1.5,1.5); P.end=false; r.alF=r.alV=0; } else if(P.end){ P.q*=Math.exp(-dt/0.07); return false; }
  const u=clamp((f.w||0)*f.S/Math.max(1,f.S-0.5),0,1), T=P.T, t=u*T, ta=Math.min(T,Math.max(0.5,Math.abs(P.a0)*0.94)), tb=Math.min(T,0.45), a=P.a0*(1-S5(t/ta))+P.a1*S5((t-T+tb)/tb)+P.w0*t*Math.exp(-t/0.09)*(1-S5(u));   /* (ta: upright in half a second, a deep lean slower: 2 rad/s at the most) */
  r.lv=clamp((a-(r.lean||0))/dt,-3,3); r.lean=a; P.q=(f.g||0)-HC*Math.sin(a+(r.jro||0));
  if(u>=1&&!P.end){ P.end=true; const s=Math.abs(P.sw)<Math.abs(a)&&P.sw*a>0?P.sw:0; r.lean=a-s; r.lv=0; r.alF=swayOf(s); r.alV=0; }   /* (the front wheel is down: what he leans for the bend and what he leans for steering out of his line go on from here each by its own rule) */
  return true; }
export function offLean(r,dt){ const P=r.ln; if(!P) return; if(!r.air) P.end=false; if(P.q&&!(r.fl&&r.air)){ P.q*=Math.exp(-Math.max(0,dt)/0.07); if(Math.abs(P.q)<0.002) P.q=0; } }
/* a second-order follower without a swing back: it starts from rest and is there after a fifth of a second */
export function sway(r,a,dt){ if(!(dt>0)) return; const n=Math.max(1,Math.ceil(dt/0.0084)), h=dt/n; let x=r.alF||0, v=r.alV||0; for(let k=0;k<n;k++){ v+=(100*(a-x)-20*v)*h; x+=v*h; } r.alF=x; r.alV=v; }
