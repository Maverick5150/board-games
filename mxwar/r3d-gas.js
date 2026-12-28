/* MOTOCROSS WAR 3D - GAS AND BRAKES GROW AND FADE (N1, 2026-12-27; the CEO: "physics and motion, the natural flow of things"). VIEW ONLY: how fast the drawn rider falls behind or makes up his schedule; places and times are the race's own.
   Behind another man, after a good landing, back on his schedule: his speed used to go from full brakes to gas from one picture to the next (12 to 25 m/s2 at once, 4 times a minute for every rider), and a man who had flown 2.2 m ahead of his schedule was
   stopped in the air as if by a wall (64 to 54 km/h in one picture).
   pull(...) : the rate of his setback on its way to the one he wants: the pull itself grows and fades within a tenth of a second, no swing past the goal. ff: what his own schedule does meanwhile (behind somebody he has to take off exactly that).
   grip(...) : what gas and brakes may still do for him over the GROUND (G.gas, G.brk: m/s2 of his setback's rate): out of a bend the way on his lane gets longer from metre to metre, and that came on top of what his schedule asks: the whole field left the
   hairpins at 11 to 19 m/s2. No bike pulls more than its own weight forwards (GA) or stops harder than BA: what is over that he loses, a hand or two, and wins back on the straight.
   lipFree(...) : how much quicker than his schedule he may still be nd metres before a lip, so that he need not be braked at the lip or in the air: he shuts the gas in time. */
const clamp=(x,a,b)=>x<a?a:x>b?b:x;
export function pull(r,want,rate,gas,brk,dt,ff,hard){ const n=Math.max(1,Math.ceil(dt*120)), h=dt/n, c=hard>0.02?42:24, jk=1-Math.exp(-c*h), k=c/3; let a=r.sba||0; for(let q=0;q<n;q++){ a+=(clamp(ff+(want-rate)*k,-gas,brk)-a)*jk; rate+=a*h; } r.sba=a; return rate; }
const GA=9.3, TK=0.12; export const G={gas:0,brk:0};
export function grip(C,K,r,v,aS,most,BA,o){ const k0=(r.fr&&r.fr.k)||0, d1=(r.D||0)+v*TK, k1=r.onStart&&d1<C.Ls-0.1?K.startFrame(C,d1,o).k:r.onStart?k0:K.frame(C,(r.s||0)+v*TK,o).k, w0=Math.max(0.4,1-k0*r.lat), w1=Math.max(0.4,1-k1*(r.lat+clamp(r.vl||0,-3,3)*TK)), d=v*(w1-w0)/TK;
  G.gas=clamp((GA-d)/w0-aS,-6,most); G.brk=clamp((BA+d)/w0+aS,-4,7); return G; }
export function lipFree(sb,v,vL,d,nd){ const e=Math.max(0.15,(sb+2.0)/(d/Math.max(4,vL)+nd/Math.max(4,v))); return Math.sqrt((vL+e)*(vL+e)+10*Math.max(0,nd-1))-v; }
