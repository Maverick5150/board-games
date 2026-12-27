/* MOTOCROSS WAR 3D - THE START ROAD ENDS WHERE THE LAP BEGINS (N1, 2026-12-27; the CEO: "physics is the #1 important thing in this game. Physics and motion. The natural flow of things").
   A race with real lap times rides a course that is as long as that lap takes (layouts.js stretch: the built stadium of an old season is made up to 30 % larger). The lap grew, the start road did not: it still ended where the small lap's joint had
   been, 25 metres from the road and at 110 degrees to it. So in every stadium race of an old season the whole pack, one rider after the other, vanished 11 s after the gate and stood in another place, turned round.
   Here the start road keeps its length and its shape (the gate, the straight, turn 1: the race's own clock for them stays right) and is moved as a whole to the place where it runs into the larger lap.
   startRoad(L) -> the layout with its start road in place (L itself where nothing has to be done: traced and measured tracks, tracks that were not stretched). VIEW ONLY: the model's course is not touched. ES module; the last answer is kept. */
let KEY="", OUT=null;
export function startRoad(L){
  const S=L&&L.start, m=S&&S.path&&S.x0!=null&&S.z0!=null?/~(\d+)$/.exec(String(L.id||"")):null; if(!m) return L;
  const key=L.id+"|"+(L.era||""); if(key===KEY&&OUT) return OUT;
  try{ const K=(typeof window!=="undefined"?window:globalThis).MXWar.Course, st=Object.assign({},S,{join:(S.join||0)*m[1]/100}), o=Object.assign({},L,{start:st}), c=K.build(o); if(!c.S||!c.S.n) return L;
    const e=K.startFrame(c,c.Ls-0.001,{}), ex=e.x, ez=e.z, q=K.frame(c,c.join,{}); st.x0+=q.x-ex; st.z0+=q.z-ez; KEY=key; OUT=o; return o; }catch(e){ return L; } }
/* THE ROAD CLOSES IN EVENLY. The traced start roads narrow in jumps (Anaheim: 5.3 m to 2.8 m of half width within 6 m), and the riders kept their lanes up to the narrow place: the outer half of the field was shoved in there at 5 m/s sideways, into
   the others. A field sees that from the gate and closes in all the way: closing(C, use) = the half width the lanes may use, node by node of the start road: never more than the road has, and it falls by the same slope all along, the gentlest one that
   still leaves the whole gate (use metres to either side) its width for the first 9 m. What is drawn of the road stays as it is. Made once per course and gate */
export function closing(C,use){
  const S=C.S, n=S.n, ds=S.ds, at=Math.min(n-1,Math.round(9/ds)), want=Math.min(S.hw[at],use+0.55)-0.05, w=new Float32Array(n);
  for(const q of [0.12,0.15,0.18,0.21,0.25,0.29,0.33,0.38,0.44,0.52,0.65]){ w.set(S.hw); for(let i=n-2;i>=0;i--){ const m=w[i+1]+q*ds; if(w[i]>m) w[i]=m; } if(w[at]>=want) break; }
  return {C:C,use:use,w:w}; }
