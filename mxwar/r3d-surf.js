/* the dirt beside the track as the picture draws it: the shoulder mesh (r3d-track.js) and then the land. The fall's bike and body rest on this, so they lie ON the berm and not above or in it. View only. */
import {sstep} from "./r3d-util.js";
import {shoulderOf} from "./r3d-props.js";
const ROOM=new WeakMap();
function roomAt(C,x,z,s,key){ let M=ROOM.get(C); if(!M){ M=new Map(); ROOM.set(C,M); } const k=Math.round(s/3)*2+key; let v=M.get(k); if(v!==undefined) return v;
  const st=Math.max(1,Math.round(1/C.ds)); let best=1e9; for(let i=0;i<C.N;i+=st){ let dd=Math.abs(i*C.ds-s); dd=Math.min(dd,C.L-dd); if(dd<30) continue; const dx=C.x[i]-x, dz=C.z[i]-z, d=Math.sqrt(dx*dx+dz*dz)-C.hw[i]; if(d<best) best=d; }
  if(M.size>400) M.clear(); M.set(k,best); return best; }
/* s, lat: place on the track; f: its frame; edge: the ground at the track's edge; hf: the land's height (or null) */
export function shoulderY(C,f,s,lat,x,z,edge,hf){
  const a=Math.abs(lat), sd=lat<0?-1:1, e=a-f.hw, i=Math.round(s/C.ds)%C.N, tl=C.tilt?Math.min(0,C.tilt[i]*sd*f.hw):0;
  if(C.kind!=="stadium"){ const eh=edge-f.y; let sw=2.6;
    if(eh>=0.45){ sw=2.6*(1+Math.min(eh,4)*0.55); const rm=roomAt(C,f.x-Math.sin(f.th)*sd*f.hw,f.z+Math.cos(f.th)*sd*f.hw,s,sd>0?1:0); sw=Math.max(2.6,Math.min(sw,rm-1.5)); }
    const u=e/sw, lo=f.y+tl-0.55, y=u<=1?edge+(lo-edge)*sstep(0,1,u/0.85):-1e9, h=hf?hf(x,z):-1e9; return Math.max(y,h); }
  const lo=f.y+tl-0.3, h=shoulderOf(edge-(f.y-0.3)); return Math.max(edge+(lo-edge)*(e<h[0]?h[2]*e/h[0]:e<h[1]?h[2]+(1-h[2])*(e-h[0])/(h[1]-h[0]):1),-0.16); }
