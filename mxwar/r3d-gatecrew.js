/* MOTOCROSS WAR 3D - THE PEOPLE AT THE GATE (the audit of the start, 2026-12-27: "nobody on the floor: no mechanics, starter, officials, photographers").
   Where the riders stand, the place was empty but for the starter. gateFolk() says who else stands about it: photographers on one knee ahead of the row, two officials in vests at its ends, the team crew in their colours a few
   metres behind the riders. Pure: positions from the course (r3d-crew.js posts() puts them in its one draw call: no extra mesh), no random (the numbers come from the place), the same on every screen.
   gateFolk(C, Co, ground, steep) -> [{k: "photo" | "usher" | "post", x, z, th, sd, fc (a colour)}]   (ground(x, z) -> {y, in}; steep(ground, x, z) -> true on the side of a jump) */
const SHIRTS=["#1d2a4a","#7a1f24","#e8e6e0","#22543a","#3a3d46","#b5651d"];
export function gateFolk(C,Co,ground,steep){
  const o={}, out=[]; let f; try{ f=C.S&&C.S.n?Co.startFrame(C,C.gateAt||2,o):Co.frame(C,C.join+(C.gateAt||0),o); }catch(e){ return out; } if(!f) return out;
  const th=f.th, fx=Math.cos(th), fz=Math.sin(th), rx=-fz, rz=fx, hw=f.hw||8, k=Math.round(C.L)%3;
  const put=(kind,a,l,face,fc)=>{ for(const dl of [0,1.6,3.2,-1.6]){ const lat=l+Math.sign(l)*dl, x=f.x+fx*a+rx*lat, z=f.z+fz*a+rz*lat, g=ground(x,z); if(g.in>-0.7||steep(ground,x,z)) continue; if(out.some(p=>Math.hypot(p.x-x,p.z-z)<1.6)) continue;
      const cx=f.x+fx*(face?face[0]:0)+rx*(face?face[1]:0), cz=f.z+fz*(face?face[0]:0)+rz*(face?face[1]:0); out.push({k:kind,x,z,th:Math.atan2(cz-z,cx-x),sd:Math.sign(l)||1,fc}); return true; } return false; };
  const e=hw+1.3, w=hw+2.4;
  /* photographers: on one knee ahead of the row, a lens each, at the strip's two edges (package 9: two, not three: the third stood within 10 m of the first, the same man twice, and cost a figure in the busiest picture of the race) */
  put("photo",9,-e,[0,-2]); put("photo",13,e+0.6,[0,2]);
  /* the officials in their vests at the two ends of the gate, watching the row */
  put("usher",0.4,-w,[0,0]); put("usher",0.4,w,[0,0]);
  /* the crew a few metres behind the riders, in their team's colour, the gloves on a rail, nothing in their hands */
  const cl=[[-5.5,-(e+0.5)],[-6.8,e+0.8],[-9,-(e+2)],[-11,e+3]]; for(let i=0;i<cl.length;i++) put("usher",cl[i][0],cl[i][1],[0,0],SHIRTS[(i+k)%SHIRTS.length]);
  return out; }
