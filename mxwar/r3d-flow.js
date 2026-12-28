/* MOTOCROSS WAR 3D - THE MOTION THAT IS SEEN (the CEO, 2026-12-27: "physics is the #1 important thing in this game. Physics and motion. The natural flow of things.")
   VIEW ONLY: nothing here changes a place, a time, a fall or a result; it changes only the way a bike is drawn going from one place to the next.
   What one whole lap at 60 pictures a second on ten tracks showed (every rider, every picture):
     - A FLIGHT LEFT THE LIP AT AN ANGLE: the line through the air was laid from the lip straight to the landing, wherever the bike was pointing. In a bend, or when the line
       to the landing moved across the track, the bike turned 15 to 43 degrees in one picture as its wheels left the lip (the worst 8 in 100 take-offs turned more than 14
       degrees), then its nose swung after it in the air. Now the way through the air starts EXACTLY where and how the bike is going on the lip (the same place, the same
       direction, the same speed) and bends only as much as it must to come down where the line asks: one even, gentle curve, and at the landing the bike rides on the
       way it came down (no snap back to the line).
     - (N1, 20:40) the way is the way of the WEIGHT of man and bike, r.e0 beside the tyres at the lip and r.e1 at the touch (r3d-lean.js lipLean, called before): the tyres stand f.g beside it, which goes evenly from the one to the other.
     - THE SPEED ALONG THE TRACK JUMPED: where a rider is drawn is the model's distance less the setback (the room he leaves the man ahead), and the setback braked and let go at
       once (nothing to 5 or 7 m/s^2 in one picture) and caught up at 5 m/s^2 on top of his schedule's own pull out of a turn (12 m/s^2 drawn, Anaheim). Now its pull and brake are
       eased in and out, and catching up uses only what the engine has left (sbStep).
     - A FLIGHT CHANGED SPEED AT THE LIP AND IN THE AIR: it was laid at its own speed, not the one he had (19% slower than he came, Budds Creek), and a rider who had come in a little
       ahead of his place was stopped dead in the air at 2.2 m (15 to 13 m/s in one picture). The flight is now laid at the speed he has on the lip (lipV), and in the air and coming out of
       it he is let be ahead of his place (up to 9 m) until he is back on the dirt, where he hands it back braking, eased like any other (race3d.js: the floors of the setback).
     - A SCRUB WAS THROWN THE WRONG WAY: its side was the rider's own chance, whatever the turn; half of the scrubs and whips off a lip in a bend laid the bike over against the turn (a 60 degree
       swing of the lean in 0.3 s, Budds Creek). A bike that leans into a turn on the lip now scrubs on into it (r3d-air.js airPick: the side only; what kind, how much and when are as they were).
   fly(r, C, K, s0, l0, s1, l1): at the lip (s0, l0 across) to the landing (s1, l1). on(r, C, K, fr, s): how far across he is at s in the air (null: the flight is over); r.fl.lw = how far across his weight is, r.fl.th: which way he goes at the touch.
   sbStep(r, sbv, want, lo, hi, dt, inside): the setback's speed this picture (want: what the plan asks of it; lo, hi: its old limits, m/s^2); sbDone(r, sbv) once the plan is through.
   lipV(r, v0): the speed a flight is laid at (v0: the course's own). No allocation per picture. */
const FA={}, FB={};
function clamp(x,a,b){ return x<a?a:x>b?b:x; }

/* the way through the air: Q(w) = P0 + V w + E w^2 (w 0..1), V along the way he leaves the lip, E what is left to reach the landing (square to V: one even bend) */
export function fly(r,C,K,s0,l0,s1,l1){
  const S=K.wrap(C,s1-s0); if(!(S>2&&S<70)) return r.fl=null;
  const a=K.frame(C,s0,FA), ax=a.x, az=a.z, at=a.th, ak=a.k||0, b=K.frame(C,s1,FB);
  const e0=r.e0||0, e1=r.e1||0, x0=ax-Math.sin(at)*(l0+e0), z0=az+Math.cos(at)*(l0+e0), x1=b.x-Math.sin(b.th)*(l1+e1), z1=b.z+Math.cos(b.th)*(l1+e1);
  const vf=Math.max(2,(r.vi!=null?r.vi:(r.v||0))*(1-ak*l0)), ps=Math.atan2(r.vlD!=null?r.vlD:(r.vl||0),vf), h=at+ps, dx=Math.cos(h), dz=Math.sin(h);   /* where the bike is going on the lip, as drawn */
  const cx=x1-x0, cz=z1-z0, L=Math.max(cx*dx+cz*dz,0.5*Math.hypot(cx,cz));
  return r.fl={x0:x0,z0:z0,vx:dx*L,vz:dz*L,ex:cx-dx*L,ez:cz-dz*L,s0:s0,S:S,l0:l0,l1:l1,w:0,t:0,e0:e0,e1:e1,g:e0,lw:l0+e0,th:Math.atan2(2*cz-dz*L,2*cx-dx*L)}; }

/* where the way crosses the line square to the track at s: (Q(w) - F).t = 0, a quadratic in w; the root next to the one of last picture */
export function on(r,C,K,fr,s){ const f=r.fl, u=K.wrap(C,s-f.s0+2)-2; if(u<-0.5||u>f.S) return null;
  const st=Math.sin(fr.th), ct=Math.cos(fr.th), px=f.x0-fr.x, pz=f.z0-fr.z, A=f.ex*ct+f.ez*st, B=f.vx*ct+f.vz*st, Cc=px*ct+pz*st, w0=clamp(u/f.S,0,1);
  let w=w0;
  if(Math.abs(A)<1e-9){ if(Math.abs(B)>1e-6) w=-Cc/B; }
  else { const D=B*B-4*A*Cc; if(D>=0){ const q=-0.5*(B+(B>=0?Math.sqrt(D):-Math.sqrt(D))), w1=q/A, w2=Math.abs(q)>1e-12?Cc/q:w1; w=Math.abs(w1-f.w)<=Math.abs(w2-f.w)?w1:w2; } }
  if(!isFinite(w)||Math.abs(w-w0)>0.3) w=w0;
  w=clamp(w,-0.1,1.05); f.w=w;
  const qx=px+f.vx*w+f.ex*w*w, qz=pz+f.vz*w+f.ez*w*w; f.g=f.e0+(f.e1-f.e0)*clamp(w*f.S/Math.max(1,f.S-0.5),0,1); return -qx*st+qz*ct-f.g; }

/* the setback's own pull and brake (sbv: how much slower than his schedule he is drawn, m/s). It used to jump to its limit in one picture (nothing to 5 or 7 m/s^2: a kick) and to let go
   at 5 m/s^2 on top of whatever his schedule pulled (out of a turn 7.5 + 5). Now the change is eased in and out (JRK m/s^3, much quicker when he is already in the bike ahead) and the
   letting go (he is drawn catching up) is only what the engine has left over his schedule's own pull at this speed (7 m/s^2 low down, 3 at 25 m/s, at least LEFT) */
const JRK=70, JIN=600, TAU=0.12, LEFT=0.8;
export function sbStep(r,sbv,want,lo,hi,dt,inside){
  const u=Math.max(0,r.vi!=null?r.vi:(r.v||0)), aS=Math.max(0,r.aSc||0), rel=Math.min(lo,Math.max(LEFT,Math.max(3,7-0.16*u)-aS));
  const rd=clamp(want/TAU,-rel,hi), J=inside>0.05?JIN:JRK, a=r.sbA!=null&&r.sbAt===r.sbv?r.sbA:0, an=a+clamp(rd-a,-J*dt,J*dt);
  const n=sbv+an*dt; r.sbA=an; return n; }
export function sbDone(r,sbv){ r.sbAt=sbv; }

/* a flight is laid at the speed he has on the lip (r.vi, as drawn), within a third of the one the plan would give it */
export function lipV(r,v0){ const v=r.vi; return v>2&&isFinite(v)?clamp(v,0.7*v0,1.3*v0):v0; }   /* (exactly the speed he comes with: no step at the lip; what the flight puts him ahead of his place he hands back on the dirt, race3d.js) */
