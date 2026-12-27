/* MOTOCROSS WAR 3D - THE FRAMING GUARD (view only; the audit of broken pictures, 2026-12-27).
   The cameras' own rigs aim at the rider; the page lays the timing list over the left of the picture, a bar over its foot and sometimes a banner over its top. A rig that did not think of them
   put the rider under the list (the audit: 6 % of the live time on the TV). This is the one place that keeps him out from under them, for EVERY rig, a replay too: it does not turn or move the
   lens, it shifts the lens' own centre (the projection's offset, RG.sx / RG.sy in r3d-cams.js), smoothed, so there is no jump and the horizon does not move.
   createGuard() -> G; G.frame(cam, fov, a, b, safe, dt, snap, out): a / b = the rider (and the one he fights with) as {x, y, z} or null, safe = the page's free rectangle {l, r, t, b}
   (fractions of the picture, null: no panels, nothing is done), out = {sx, sy}: the shift is ADDED to it. Nothing is allocated per frame. */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;
const clamp=(x,a,b)=>x<a?a:x>b?b:x;
/* a critically damped follower, as the cameras' own (r3d-cams.js Sd) */
function follow(o,target,tau,dt){ if(!(dt>0)) return o.x; const om=2/Math.max(0.02,tau), e=om*dt, k=1/(1+e+0.48*e*e+0.235*e*e*e), ch=o.x-target, tmp=(o.v+om*ch)*dt; o.v=(o.v-om*tmp)*k; o.x=target+(ch+tmp)*k; return o.x; }
export function createGuard(){
  const X={x:0,v:0}, Y={x:0,v:0}, v=new THREE.Vector3(), need={l:0,r:0,u:0,d:0}, S={l:0,r:1,t:0,b:1,tow:0.5}, inv=new THREE.Matrix4();
  /* how far (as a fraction of the picture) the point must move to be clear of the panels: need.l = to the right, need.r = to the left, need.u = up, need.d = down */
  function want(cam,fov,p,safe){
    const asp=cam.aspect||1.78, th=Math.tan(fov*Math.PI/360);
    v.set(p.x,p.y+0.7,p.z).applyMatrix4(inv); const z=-v.z; if(z<0.5) return false;
    const nx=v.x/(z*th*asp), ny=v.y/(z*th), u=(nx+1)/2, w=(1-ny)/2, size=1.8/(2*z*th);   /* (u, w: the picture's own fractions, from the left and from the top; size: his height as a fraction of the picture's) */
    if(u<-0.15||u>1.15||w<-0.15||w>1.15) return false;   /* (not in the picture: nothing to keep clear: the shot's own end takes care of it) */
    const hw=0.135*size, hh=0.5*size;
    if(w-hh<safe.tow&&w+hh>safe.t-0.02&&u-hw<safe.l){ const d=safe.l+hw-u; if(d>need.l) need.l=d; }   /* the timing list: the left of the picture down to about half its height (eight rows) */
    if(u+hw>safe.r){ const d=u+hw-safe.r; if(d>need.r) need.r=d; }
    if(w-hh<safe.t){ const d=safe.t+hh-w; if(d>need.d) need.d=d; }
    if(w+hh>safe.b){ const d=w+hh-safe.b; if(d>need.u) need.u=d; }
    return true;
  }
  return {
    frame:function(cam,fov,a,b,safe,dt,snap,out){
      let tx=0, ty=0;
      if(safe&&a){
        need.l=need.r=need.u=need.d=0; S.l=safe.l; S.r=safe.r; S.t=safe.t; S.b=safe.b; S.tow=Math.max(0.5,safe.t+0.4);
        cam.updateMatrixWorld(); inv.copy(cam.matrixWorld).invert();
        const ia=want(cam,fov,a,S); if(b) want(cam,fov,b,S);
        if(ia){ tx=2*(need.l-need.r); ty=2*(need.u-need.d); if(need.l>0&&need.r>0) tx=0; if(need.u>0&&need.d>0) ty=0; }   /* (the picture's content moves by 2 d in NDC when the point has to move d of the picture) */
        tx=clamp(tx,-0.5,0.5); ty=clamp(ty,-0.4,0.4);
      }
      if(snap){ X.x=tx; X.v=0; Y.x=ty; Y.v=0; } else { follow(X,tx,0.2,dt); follow(Y,ty,0.2,dt); }
      if(tx===0&&Math.abs(X.x)<0.003){ X.x=0; X.v=0; } if(ty===0&&Math.abs(Y.x)<0.003){ Y.x=0; Y.v=0; }
      out.sx+=X.x; out.sy+=Y.x;
    }
  };
}
