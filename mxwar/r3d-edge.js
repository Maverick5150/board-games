/* MOTOCROSS WAR 3D - THE EDGE OF THE ROAD (N1, 2026-12-28; the CEO: "physics is the #1 important thing in this game. Physics and motion. The natural flow of things"). VIEW ONLY: how the drawn rider is kept on the road; places and times are the race's own.
   A man who came down near the edge still drifting outwards, or who ran wide in a bend, was stopped by an invisible wall half a metre inside the edge: 2 to 3 m/s sideways gone from one picture to the next (Columbus and Anaheim: about every
   fifth of a minute somewhere in the field). And where the inside of a hairpin begins (nobody rides it tighter than four metres) a man who was there already was dragged out of it at 3 m/s, at once.
   NOW HE SEES THE EDGE COMING AND STEERS: as hard as it takes to have stopped drifting when he gets there, begun as soon as that is more than a calm hand; never harder than the dirt holds him (E0, on the outside of a turn the berm holds him EB
   better). What is left of it then runs out in the loose dirt beside his line, at most to a hand's breadth from the edge (there the wall still stands). Out of a room that became too small for him he moves with the same hand.
   hold(ac, vl, lat, lo, hi, el, er, vi): ac = the pull across the road he wants (m/s2, + = to the right), vl, lat = how he goes and where he is; lo, hi = the edges of his room (m); el, er = what he can pull at the left and at the right one;
   vi = the fastest he moves back into it (m/s) -> the pull he takes. Nothing allocated. */
export const E0=9, EB=5, CALM=3;
export function hold(ac,vl,lat,lo,hi,el,er,vi){
  if(vl>0.2){ const n=vl*vl/(2*Math.max(0.06,hi-lat-0.04*vl)); if(n>CALM) ac=Math.min(ac,-Math.min(er,n)); }   /* (0.04: his pull grows in that many seconds: race3d.js) */
  else if(vl<-0.2){ const n=vl*vl/(2*Math.max(0.06,lat-lo+0.04*vl)); if(n>CALM) ac=Math.max(ac,Math.min(el,n)); }
  if(lat>hi){ const o=lat-hi, a=(-Math.min(vi,o*6,Math.sqrt(1.2*er*o))-vl)*8.57; ac=Math.min(ac,a<-er?-er:a>er?er:a); }
  else if(lat<lo){ const o=lo-lat, a=(Math.min(vi,o*6,Math.sqrt(1.2*el*o))-vl)*8.57; ac=Math.max(ac,a<-el?-el:a>el?el:a); }
  return ac; }
