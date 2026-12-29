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
/* THE LOW AND THE HIGH CAMERA (the owner, 2026-12-28: "a dark bank of dirt covers the lower 40 % of some low shots, and a high camera on the Party TV shows 60 % grass bank").
   Only the lens' height over the ground in front of it and the aim change here: never which camera is chosen, nor how calm it is.
   liftLens(e, way, n, ground, clear, g): a lens beside the track is chosen (r3d-cams.js goodSpot, viewFrom) by whether it sees the rider's hip and shoulders along his way (the ground
   + 0.8 m and + 1.5 m), never his wheels: a jump's face, a berm or the rough dirt in front of a lens 1.2 to 2.2 m up hid everything below his knees, and a long lens made that dirt a dark
   bank over the lower 40 % of the picture. The chosen lens rises (the same place, still fixed for the whole shot: as calm) by the least height after which the bottom of his wheels
   shows over the ground in front, with air over it (a bank's crest stays visibly under them), for nine tenths of his way; never more than LIFT.max, never higher than LIFT.top over the ground under it, never so that his hip shows less.
   The lens only moves up, so the ground under each line from it to a wheel is read once (ground(x, z): the drawn dirt, r3d-props.js ground.exact, nothing kept; the cameras' own sight
   grid keeps the highest point of a 2 m cell and saw the wheels hidden behind a jump's face a metre too often) and the least rise over every point of it is solved, not searched. The
   points along a line lie LIFT.step apart at his wheels and LIFT.grow of their distance from him further out (a bank near the lens must stand almost as high as the lens to hide
   him), and every LIFT.stride-th point of his way is looked from: about 250 reads at a cut (r3d-cams.js lowLift; the Fire TV's budget).
   way = his way, n points (x, hip y, z) (r3d-cams.js wayOf: the hip 1.0 m over the dirt); clear(ex, ey, ez, x, y, z) = 1 when nothing stands between (r3d-cams.js clearTo: the
   steel, the slabs; for the hip); g = the ground under the lens. Returns the metres to add (0: his wheels show already, or no height helps). Once a shot, at its cut; no allocation. */
const LIFT={wheel:0.9,hip:0.2,ok:0.9,gain:0.15,max:4.0,top:9.5,step:0.5,grow:0.05,stride:2,near:0.9,clr:0.05,air:0.025,airMax:0.35,pad:0.1,axle:0.7}, NEED=new Float32Array(16), WK=new Float32Array(16), ORD=new Int8Array(16);
export function liftLens(e,way,n,ground,clear,g){
  if(!e||!way||!(n>1)) return 0; n=Math.min(n,16); let wt=0, w0=0, c=0;
  for(let i=0;i<n;i+=LIFT.stride){ const q=i*3, j=i<n-1?q+3:q-3, sg=i<n-1?1:-1, fl=Math.hypot(way[j]-way[q],way[j+2]-way[q+2])||1, fx=sg*(way[j]-way[q])/fl*LIFT.axle, fz=sg*(way[j+2]-way[q+2])/fl*LIFT.axle; let need=-1e9;
    for(let w=-1;w<=1;w+=2){ const x=way[q]+fx*w, y=way[q+1]-LIFT.wheel, z=way[q+2]+fz*w, dx=x-e.x, dz=z-e.z, d=Math.sqrt(dx*dx+dz*dz);   /* (both wheels: LIFT.axle m before and behind his middle along his way) */
      for(let r=d-LIFT.step;r>=LIFT.near;r-=LIFT.step+LIFT.grow*r){ const u=1-r/d, h=(ground(e.x+dx*u,e.z+dz*u)+LIFT.clr+Math.min(LIFT.airMax,LIFT.air*r)-y*u)*d/r-e.y; if(h>need) need=h; } }   /* (the line from the lens raised by h to the wheel passes over this point, with a strip of air over the dirt that grows to 0.35 m away from him) */
    NEED[c]=need; WK[c]=i<3?1.6:1; wt+=WK[c]; if(need<=0) w0+=WK[c]; ORD[c]=c; c++; }
  w0/=wt; if(w0>=LIFT.ok) return 0;
  const cap=Math.min(LIFT.max,g>-1e8?LIFT.top-(e.y-g):LIFT.max); if(!(cap>0)) return 0;
  for(let i=1;i<c;i++){ const o=ORD[i]; let j=i-1; while(j>=0&&NEED[ORD[j]]>NEED[o]){ ORD[j+1]=ORD[j]; j--; } ORD[j+1]=o; }   /* (the lines by the rise they need) */
  let acc=0, up=0, best=w0;
  for(let i=0;i<c;i++){ const o=ORD[i], need=NEED[o]; if(need>cap) break; acc+=WK[o]/wt; if(need<=0) continue; up=need; best=acc; if(acc>=LIFT.ok) break; }
  if(best-w0<LIFT.gain||up<=0) return 0; up=Math.min(cap,up+LIFT.pad);
  let h0=0, h1=0; for(let i=0;i<n;i++){ const q=i*3; h0+=clear(e.x,e.y,e.z,way[q],way[q+1]-LIFT.hip,way[q+2])?1:0; h1+=clear(e.x,e.y+up,e.z,way[q],way[q+1]-LIFT.hip,way[q+2])?1:0; }
  return h1>=h0?Math.round(up*20)/20:0;
}
/* the camera bike behind a pair (r3d-cams.js rigAct, "behind") is placed each frame about 2 m over the dirt under it: a jump's face or a rise between it and the riders covered up to 70 % of
   the rider's column. Its height follows the same rule: bikeLift(ey, eD, eL, sub, n, g) = the least rise over which the lines from it (race distance eD, eL across the track) to the riders'
   wheels (sub[0..n-1]: their D and lat) clear the track's own surface between (g(D, lat): a curve's few reads, nothing kept) with the same air, never more than BIKE.max (r3d-cams.js reads
   it ten times a second); bikeUp(K, first, dt, want) follows that rise slowly (BIKE.up s going up, BIKE.down s coming down: the bike's own height follower still
   smooths it after), so the camera bike is as calm as it was. Nothing is allocated per frame. */
const BIKE={max:2.6,step:0.8,up:0.45,down:1.1};
export function bikeLift(ey,eD,eL,sub,n,g){ let need=0;
  for(let i=0;i<n;i++){ const o=sub[i], p=o&&o.pos; if(!p) continue; const y=o.air?p.y-0.55:(o.gy!=null?o.gy:p.y-1)+LIFT.clr*2, dD=(o.D||0)-eD, dL=(o.lat||0)-eL, d=Math.sqrt(dD*dD+dL*dL);
    for(let r=d-BIKE.step;r>=LIFT.near+0.6;r-=BIKE.step+LIFT.grow*r){ const u=1-r/d, h=(g(eD+dD*u,eL+dL*u)+LIFT.clr+Math.min(LIFT.airMax,LIFT.air*r)-y*u)*d/r-ey; if(h>need) need=h; } }
  return need>BIKE.max?BIKE.max:need; }
export function bikeUp(K,first,dt,want){ const o=K.bkL||(K.bkL={x:0,v:0}); if(first){ o.x=want; o.v=0; return want; } follow(o,want,want>o.x?BIKE.up:BIKE.down,dt); return o.x>0?o.x:0; }
/* craneKeep: and the crane never lets its own rider's foot sink under the lower CR.foot of the picture (the Party TV's wide shot framed the pack behind him and left him at its foot in 28 % of
   its frames): where it would, the aim goes lower, by a smoothed amount (CR.tau s), so the pan stays as calm; it never goes higher. It runs on the aim as the hand on the lens has it (the
   calm cameraman follows the rig's aim with his lag: that lag, not the rig, left the rider at the foot), with the lens as drawn (vf). Returns T's new height. */
const CR={foot:0.24,tau:0.6};
export function craneKeep(K,E,T,p,gy,vf,dt,first){ if(!K.ckD) first=true; const o=K.ckD||(K.ckD={x:0,v:0}), hx=T.x-E.x, hz=T.z-E.z, hT=Math.sqrt(hx*hx+hz*hz)||1, px=p.x-E.x, pz=p.z-E.z, hP=Math.sqrt(px*px+pz*pz)||1;
  const pit=Math.atan2(T.y-E.y,hT), aS=Math.atan2(gy-E.y,hP), low=Math.atan((1-2*CR.foot)*Math.tan(vf*Math.PI/360)), d=pit-aS>low?T.y-(E.y+Math.tan(aS+low)*hT):0;
  if(first){ o.x=d; o.v=0; } else follow(o,d,CR.tau,dt); return T.y-(o.x>0?o.x:0); }
export const CRANE_AIM=-0.03;
export function craneY(pack,own){ return own<pack?own:pack; }
