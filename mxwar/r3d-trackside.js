/* MOTOCROSS WAR 3D - TRACKSIDE, THE SMALL THINGS BESIDE THE FENCE (owner: things beside the track). Plain helpers for r3d-outdoor.js, which calls into them with a line each:
   - sagQuad: a string of pennants / a rope fence hangs between its posts (the quad is cut in strips, every strip a little lower toward the middle)
   - pairOK: a banner is printed on two pieces of fence: where the partner piece is missing (a gap in the fence, the end of a run) the banner is not drawn, so no word is ever cut in half
   - shade: the soft dark patch a parked vehicle makes on the ground under and round itself (two nested rectangles: cheap, always there, no real shadows on the Fire TV)
   - campFolk: the people who belong to a camp's chairs and tents
   Nothing here allocates per frame (it all runs once when the venue is built); no Math.random. ES module. */
export function sagQuad(S,A,B,T,Q,n,col,r,u0,u1,flip,seg,sag){
  const lp=(P1,P2,t,d)=>[P1[0]+(P2[0]-P1[0])*t,P1[1]+(P2[1]-P1[1])*t-d,P1[2]+(P2[2]-P1[2])*t];
  for(let i=0;i<seg;i++){ const t0=i/seg, t1=(i+1)/seg, d0=sag*4*t0*(1-t0), d1=sag*4*t1*(1-t1), a=lp(A,B,t0,d0), b=lp(A,B,t1,d1), tt=lp(Q,T,t1,d1), q=lp(Q,T,t0,d0);
    if(flip) S.quad(b,a,q,tt,n,col,[u1-(u1-u0)*t1,r[1],u1-(u1-u0)*t0,r[3]]); else S.quad(a,b,tt,q,n,col,[u0+(u1-u0)*t0,r[1],u0+(u1-u0)*t1,r[3]]); } }
export function pairOK(R,n,i,st){ const j=i%2?i-1:i+1; if(j<0||j+1>=n) return false; const a=R[j], b=R[j+1]; return !!(a&&b&&a.ok&&b.ok&&Math.hypot(a.x-b.x,a.z-b.z)<=st*1.8); }
export function shade(S,x,y,z,th,l,w){ const c=Math.cos(th), s=Math.sin(th), p=(a,b)=>[x+c*a-s*b,y+0.05,z+s*a+c*b], up=[0,1,0];
  for(const [m,k] of [[0.55,[0.20,0.17,0.13]],[0.05,[0.10,0.085,0.065]]]){ const L=l/2+m, W=w/2+m*0.7; S.quad(p(-L,-W),p(L,-W),p(L,W),p(-L,W),up,k,null); } }
export function campFolk(camps,put,rnd){ for(const c of camps||[]){ const n=1+(rnd()<0.6?1:0)+(rnd()<0.25?1:0); for(let i=0;i<n;i++){ const a=c[2]+i*2.1+rnd()*1.2, r=1.6+rnd()*1.2; put(c[0]+Math.cos(a)*r,c[1]+Math.sin(a)*r,a+Math.PI,true); } } }
