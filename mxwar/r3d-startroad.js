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
