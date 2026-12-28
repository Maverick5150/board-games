/* Motocross War: the line at the end of lap 1 (N1, physics is number 1).
   The race writes a rider's progress in laps, one straight line for every hand. A lap 1 that is longer or shorter than the later laps (San Francisco 1990: 1.16 of a lap, the hybrid of
   Charlotte 2026: 0.40) is worth other seconds of road than a later one, and in the hand that holds the line both kinds lie on ONE straight line: before the line he was drawn 1.16 times too
   fast (0.40: far too slow), behind it the other way round, the whole field, every race: 85 to 68 km/h in one picture at San Francisco, 21 to 51 at Charlotte.
   The race's own places at both ends of that hand are right; between them he now rides evenly in SECONDS OF ROAD, so the line is no step. A rider is drawn over the line up to 0.3 s beside the
   race's own moment of it (0.05 s in most stadiums); the order at both ends, the times, the results and the saved races are untouched: nothing here is written into the race. */
export function createLineOne(o){   /* o.beat() -> MX.Beat; o.tau(pr) -> the seconds of road of a progress in laps; o.course() -> the course that is drawn */
  const mem=new WeakMap();
  /* the hand that holds the line: [a, b] ms, progress x0 -> x1 laps, t = when he is on the line, rho = the worth of a piece of lap 1 in pieces of a later lap; null: none (yet) */
  function seg(R,tm){
    const c=o.course(); let M=mem.get(R); if(M&&M.c===c) return M.on?M:null;
    const B=o.beat(); if(!c||!B||!B.knotsOf||!tm||tm.v!==4) return null;
    const K=B.knotsOf(R,tm), t=K.t, x=K.x, U=B.U; let lo=0, hi=x.length-1; if(hi<1||!(x[hi]>U)) return null;   /* (he is not over it in what is decided: asked again) */
    while(hi-lo>1){ const m=(lo+hi)>>1; if(x[m]<U) lo=m; else hi=m; }   /* (x[lo] < one lap <= x[hi]) */
    M={c:c,on:false,a:t[lo],b:t[hi],t:0,x0:x[lo]/U,x1:x[hi]/U,rho:1}; mem.set(R,M);
    const T1=o.tau(1), f=T1-o.tau(M.x0), g=o.tau(M.x1)-T1; if(!(f>0&&g>0&&M.b>M.a)) return null;
    M.on=true; M.t=M.a+(M.b-M.a)*f/(f+g); M.rho=(f/(1-M.x0))/(g/(M.x1-1)); return M; }
  const inside=(q,t)=>t<=q.t?q.x0+(1-q.x0)*(t-q.a)/(q.t-q.a):1+(q.x1-1)*(t-q.t)/(q.b-q.t);   /* his progress in that hand */
  /* the race's walker as the picture reads it */
  function wrap(w,G){ if(!w||!w.at||!G||!G.tm||G.tm.v!==4) return w;
    const at0=w.at; w.at=function(s,t){ const pr=at0.call(w,s,t); if(!(pr>0&&pr<2)) return pr; const R=G.tm.r[s], q=R&&seg(R,G.tm); return q&&t>q.a&&t<q.b?inside(q,t):pr; }; return w; }
  return {seg,inside,wrap}; }
