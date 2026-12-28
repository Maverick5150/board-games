/* MOTOCROSS WAR 3D - THE MOTION THAT IS SEEN (the CEO, 2026-12-27: "physics is the #1 important thing in this game. Physics and motion. The natural flow of things.")
   VIEW ONLY: nothing here changes a place, a time, a fall or a result; it changes only the way a bike is drawn going from one place to the next.
   What one whole lap at 60 pictures a second on ten tracks showed (every rider, every picture):
     - A FLIGHT LEFT THE LIP AT AN ANGLE: the line through the air was laid from the lip straight to the landing, wherever the bike was pointing. In a bend, or when the line
       to the landing moved across the track, the bike turned 15 to 43 degrees in one picture as its wheels left the lip (the worst 8 in 100 take-offs turned more than 14
       degrees), then its nose swung after it in the air. Now the way through the air starts EXACTLY where and how the bike is going on the lip (the same place, the same
       direction, the same speed) and bends only as much as it must to come down where the line asks: one even, gentle curve, and at the landing the bike rides on the
       way it came down (no snap back to the line).
     - (N1, 20:40) the way is the way of the WEIGHT of man and bike, r.e0 beside the tyres at the lip and r.e1 at the touch (r3d-lean.js lipLean, called before): the tyres stand f.g beside it, which goes evenly from the one to the other.
   fly(r, C, K, s0, l0, s1, l1): at the lip (s0, l0 across) to the landing (s1, l1). on(r, C, K, fr, s): how far across he is at s in the air (null: the flight is over); r.fl.lw = how far across his weight is, r.fl.th: which way he goes at the touch.
   No allocation per picture. */
const FA={}, FB={};
function clamp(x,a,b){ return x<a?a:x>b?b:x; }

const holder=()=>({x0:0,z0:0,vx:0,vz:0,ex:0,ez:0,s0:0,S:0,l0:0,l1:0,w:0,t:0,e0:0,e1:0,g:0,lw:0,th:0,m:1});
/* the way through the air: Q(w) = P0 + V w + E w^2 (w 0..1), V along the way he leaves the lip, E what is left to reach the landing (square to V: one even bend) */
export function fly(r,C,K,s0,l0,s1,l1){
  const S=K.wrap(C,s1-s0); if(!(S>2&&S<70)) return r.fl=null;
  const a=K.frame(C,s0,FA), ax=a.x, az=a.z, at=a.th, ak=a.k||0, b=K.frame(C,s1,FB);
  const e0=r.e0||0, e1=r.e1||0, x0=ax-Math.sin(at)*(l0+e0), z0=az+Math.cos(at)*(l0+e0), x1=b.x-Math.sin(b.th)*(l1+e1), z1=b.z+Math.cos(b.th)*(l1+e1);
  const vf=Math.max(2,(r.vi!=null?r.vi:(r.v||0))*(1-ak*l0)), ps=Math.atan2((r.vlD!=null?r.vlD:(r.vl||0))+(r.eV||0),vf), h=at+ps, dx=Math.cos(h), dz=Math.sin(h);   /* where the bike is going on the lip, as drawn (N1, step 6: r.eV: and how fast it is just rolling upright or over: that carries the weight across too; without it the weight's way broke by 8 degrees on every lip behind a bend) */
  const cx=x1-x0, cz=z1-z0, L=Math.max(cx*dx+cz*dz,0.5*Math.hypot(cx,cz));
  const H=r.flO||(r.flO=[holder(),holder()]), f=H[r.flN=r.flN?0:1];   /* (two for each rider, by turns: nothing is allocated in a race, and a new flight is still another object than the one before it: r3d-lean.js airLean begins his lean anew by that) */
  f.x0=x0; f.z0=z0; f.vx=dx*L; f.vz=dz*L; f.ex=cx-dx*L; f.ez=cz-dz*L; f.s0=s0; f.S=S; f.l0=l0; f.l1=l1; f.w=0; f.t=0; f.e0=e0; f.e1=e1; f.g=e0; f.lw=l0+e0; f.th=Math.atan2(2*cz-dz*L,2*cx-dx*L); f.m=(1-ak*(l0+e0))/Math.max(0.4,Math.cos(ps)); return r.fl=f; }
/* a flight is laid at the speed he has on the lip (r.vi, as drawn), within a third of the one the plan would give it: no step at the lip, true gravity all the way; what it puts him ahead of his place he hands back on the dirt (race3d.js) */
/* (N1) in the air nobody pushes a bike and nobody brakes it: over the GROUND it keeps the speed it left the lip with. Where the road bends under a flight a metre of the lane is more or less ground than it was on the lip (f.m: metres of ground per
   metre of lane, on his way): he flew the lane's metres at one speed and shot out of the last jump before Columbus' hairpin, 34 km/h on the lip, 54 at the landing. paceOf: by how much the lane's metres go by quicker or slower for him now. What the
   road asks slowly he may have (3.5 m/s2: nobody sees it, and his flight stays a true parabola). paceAt: once a picture in the air, after on() */
export function paceOf(r){ return r.air&&r.am0>0?clamp(r.am0/r.am,0.5,1.6):1; }
export function paceAt(r,dt){ const f=r.fl; if(!f||!(dt>0)||!(r.am0>0)) return; r.am+=(f.m-r.am)*Math.min(1,dt/0.05); const q=3.5/Math.max(4,r.vAir||r.v||0)*dt; r.am0+=clamp(r.am-r.am0,-q,q); }
export function lipV(r,v0){ const v=r.vi; return v>2&&isFinite(v)?clamp(v,0.7*v0,1.3*v0):v0; }

/* where the way crosses the line square to the track at s: (Q(w) - F).t = 0, a quadratic in w; the root next to the one of last picture */
export function on(r,C,K,fr,s){ const f=r.fl, u=K.wrap(C,s-f.s0+2)-2; if(u<-0.5||u>f.S) return null;
  const st=Math.sin(fr.th), ct=Math.cos(fr.th), px=f.x0-fr.x, pz=f.z0-fr.z, A=f.ex*ct+f.ez*st, B=f.vx*ct+f.vz*st, Cc=px*ct+pz*st, w0=clamp(u/f.S,0,1);
  let w=w0;
  if(Math.abs(A)<1e-9){ if(Math.abs(B)>1e-6) w=-Cc/B; }
  else { const D=B*B-4*A*Cc; if(D>=0){ const q=-0.5*(B+(B>=0?Math.sqrt(D):-Math.sqrt(D))), w1=q/A, w2=Math.abs(q)>1e-12?Cc/q:w1; w=Math.abs(w1-f.w)<=Math.abs(w2-f.w)?w1:w2; } }
  if(!isFinite(w)||Math.abs(w-w0)>0.3) w=w0;
  w=clamp(w,-0.1,1.05); f.w=w;
  const qx=px+f.vx*w+f.ex*w*w, qz=pz+f.vz*w+f.ez*w*w, hx=f.vx+2*f.ex*w, hz=f.vz+2*f.ez*w, l=-qx*st+qz*ct; f.g=f.e0+(f.e1-f.e0)*clamp(w*f.S/Math.max(1,f.S-0.5),0,1); f.m=(1-(fr.k||0)*l)/Math.max(0.4,(hx*ct+hz*st)/(Math.hypot(hx,hz)||1)); return l-f.g; }
