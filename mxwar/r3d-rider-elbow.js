/* MOTOCROSS WAR 3D: THE ELBOW (r3d-rider-model.js addSkin calls elbowFit for every sleeve vertex of the sculpted skin, in the rest pose).
   The sculpted sleeve had rigid rings beside the elbow, 16 to 18 cm deep (the near rider's joint ring 22; the Fire TV rider and the far pack had no joint ring
   at all): the bend was one flat facet between two fat ring ends, a club seen from behind and a cushion from the side. Here the rings within EL.a1 of the joint
   move closer to it (to EL.cmp of their height) and share the bend by their height (the shader blends the upper and the fore arm's matrices by that weight),
   each as deep behind the bone as puts the outside of the bend on an arc of EL.r round the joint when the arm is bent EL.bend degrees (the race bends it 78 to
   107), at most EL.cap times EL.r; in front it keeps EL.front (the crook folds in), and it is twice EL.side across (13 cm; it was 14 to 15). A straight arm's
   elbow is 16 cm deep (it was 16 to 22). No vertex is added and none further than EL.a1 from the joint moves. */
const sstp=(a,b,x)=>{ const t=Math.max(0,Math.min(1,(x-a)/(b-a))); return t*t*(3-2*t); };
export const EL={y:0.20,z:0.215,cmp:0.7,a0:0.05,a1:0.08,k:15,r:0.068,front:0.066,side:0.065,bend:105,cap:1.35};
/* x, y, z: the vertex at rest (m; x forward, y up, z right; the arm hangs down, the elbow's joint at (0, EL.y, +-EL.z)); b0, b1, w: its bones and the second's
   weight; ua, fa: this arm's upper and fore arm bones. Returns [x, y, z, b0, b1, w] */
export function elbowFit(x,y,z,b0,b1,w,ua,fa){
  const a=y-EL.y, m=1-sstp(EL.a0,EL.a1,Math.abs(a)); if(m<=0) return [x,y,z,b0,b1,w];
  const sd=z<0?-1:1, ap=a*(1-(1-EL.cmp)*m), wn=Math.max(0,Math.min(1,0.5-EL.k*ap));
  const th=EL.bend*Math.PI/180, s=Math.hypot(1-wn+wn*Math.cos(th),wn*Math.sin(th)), back=Math.min(EL.r*EL.cap,Math.max(EL.r,Math.sqrt(Math.max(0,(EL.r/s)*(EL.r/s)-ap*ap))));
  const ox=x, oz=z-sd*EL.z, r=Math.hypot(ox,oz)||1e-6, cx=ox/r, cz=oz/r, rx=cx<0?back:EL.front, rt=1/Math.sqrt(cx*cx/(rx*rx)+cz*cz/(EL.side*EL.side)), rr=r+(rt-r)*m;
  return [cx*rr,EL.y+ap,sd*EL.z+cz*rr,ua,fa,wn];
}
