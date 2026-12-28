/* MOTOCROSS WAR 3D - THE STADIUM'S PADDOCK, r3d-paddock.js (the owner, 2026-12-27: the camp and paddock things; "look at ... two stadium pits from the pre-race cameras and from the race cameras").
   Where a stadium race's cameras look over open ground (the speedway's infield: Daytona), the teams' pits stand there as they do at the real race: on the grandstand's side of the track, past a lane
   the people walk, one line of race trucks nose to tail, each with its awning out toward the track over the bikes on their stands, the toolboxes, the tyre stacks, the chairs and the cooler; at both
   ends of the line the privateers' pop-ups with their vans; the riders' motorhomes in a row behind; a block of toilets at the end of the lane; mechanics at the bikes, people in the chairs, people in
   the lane. The trucks, motorhomes, pop-ups and kit are the outdoor pits' own (r3d-out-things.js paddock(): the things' sheet and light; the riders' colours, numbers and names by dress() once a race).
   stadiumPits(root, o), o = {C, look, lo, rank, plane: [x, z, W, D, nx, nz] (the infield's own grid: everything stands on its triangles exactly), hf(x, z) (the infield's heights + 0.15),
   free(x, z, r) (true: nothing of the world's within r m: the track, the riders' way out, a palm, a tower)} -> {mesh, people, tris} or null.
   Two draw calls (the things, the people); nothing per frame but the people's clock. Seeded: the same paddock every time. No company names, no brands. */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
import {lin,rngf} from "./r3d-util.js";
import {paddock} from "./r3d-out-things.js";
import {setFor,refine,peopleMesh} from "./r3d-people.js";
const THREE=THREE_NS, PI=Math.PI, MXG=(typeof window!=="undefined"?window:globalThis).MXWar||{};
const BK=["#c8202a","#1f4fc4","#1e8a46","#f2c21c","#e8631c","#e8e6de"], POP=["#2a4f8a","#8a2a2a","#2f6a3a","#c4a02a","#3a3d44","#c46a22","#5a2a6a","#d8d6cf"];   /* (the privateers' pop-ups: plain cloth, no marks) */
export function stadiumPits(root,o){
  const C=o&&o.C; if(!C||!C.N||!o.plane||!o.hf) return null;
  const look=o.look||{}, lo=!!o.lo, yr=look.year||2025, R=rngf(9137+(yr%89)), free=o.free||(()=>true);
  /* the ground: the infield's own triangles (a PlaneGeometry's grid at hf - 0.15), so a wheel stands on it, never above it */
  const [px,pz,PW,PD,nx,nz]=o.plane, sx=PW/nx, sz=PD/nz, X0=px-PW/2, Z0=pz-PD/2, HG=new Float32Array((nx+1)*(nz+1)), hv=(i,j)=>HG[j*(nx+1)+i]; for(let j=0;j<=nz;j++) for(let i=0;i<=nx;i++) HG[j*(nx+1)+i]=o.hf(X0+i*sx,Z0+j*sz)-0.15;
  const gy=(x,z)=>{ const fx=(x-X0)/sx, fz=(z-Z0)/sz, i=Math.max(0,Math.min(nx-1,Math.floor(fx))), j=Math.max(0,Math.min(nz-1,Math.floor(fz))), u=fx-i, v=fz-j;
    return u+v<=1?hv(i,j)+u*(hv(i+1,j)-hv(i,j))+v*(hv(i,j+1)-hv(i,j)):hv(i+1,j+1)+(1-u)*(hv(i,j+1)-hv(i+1,j+1))+(1-v)*(hv(i+1,j)-hv(i+1,j+1)); };
  const y=(x,z)=>gy(x,z)-0.02, yL=(x,z,hl)=>Math.min(gy(x-hl,z),gy(x,z),gy(x+hl,z))-0.02;   /* (a long thing stands on the lowest of its feet) */
  /* the line: on the grandstand's side (+z), 42 m past the lap's last metre (no truck fills more than 8 % of a race camera's picture: r3d-out-things.js tooBig), from one end of the track to the
     other; where the start straight reaches out toward it, free() leaves that slot empty */
  let zt=-1e9, xa=1e9, xb=-1e9; for(let i=0;i<C.N;i++){ zt=Math.max(zt,C.z[i]+C.hw[i]); xa=Math.min(xa,C.x[i]); xb=Math.max(xb,C.x[i]); }
  const zF=zt+42, z1=zF+5.6, z2=z1+13.5, step=25.4, nS=Math.max(3,Math.floor((xb-xa-8)/step)), x0=(xa+xb)/2-(nS-1)*step/2, ok=(x,z,hl,hw)=>free(x-hl,z,hw)&&free(x,z,hw)&&free(x+hl,z,hw);
  /* the paddock stands on a level lot: the infield's corners under it (and one cell round) at their mean height, written back into the infield (o.geo), so no shadow or floor sinks into the grass */
  { const i0=Math.max(0,Math.floor((xa-24-X0)/sx)), i1=Math.min(nx,Math.ceil((xb+24-X0)/sx)), j0=Math.max(0,Math.floor((zF-12-Z0)/sz)), j1=Math.min(nz,Math.ceil((z2+14-Z0)/sz)); let sm=0, nm=0;
    for(let j=j0;j<=j1;j++) for(let i=i0;i<=i1;i++){ sm+=HG[j*(nx+1)+i]; nm++; } const y0=nm?sm/nm:0, PA=o.geo&&o.geo.attributes.position;
    for(let j=j0;j<=j1;j++) for(let i=i0;i<=i1;i++){ const k=j*(nx+1)+i; HG[k]=y0; if(PA&&k<PA.count) PA.setY(k,y0); } if(PA){ PA.needsUpdate=true; o.geo.computeVertexNormals(); } }
  const folk=[]; let nd=0;
  const built=paddock(look,lo,(S,K)=>{
    const nP=lo?2:3;   /* (the privateers' slots at each end of the line) */
    for(let k=0;k<nS;k++){ const x=x0+k*step;
      if(k>=nP&&k<nS-nP){ if(!ok(x,z1,11.6,4.2)) continue; const W=(a,b)=>[x-a,z1-b]; K.truck(S,x,yL(x,z1,11),z1,PI,"semi",R,{awn:1,mat:1,dec:nd<4?nd++:null});   /* (the cab to -x, the awning to the track, the team's floor under it) */
        for(let b=0;b<(lo?1:2);b++){ const q=W(-5.6+b*3.4+(R()-0.5)*0.6,2.6+R()*0.5), qy=y(q[0],q[1]); K.box(S,q[0],qy,q[1],PI,0.42,0.36,0.3,[0.05,0.05,0.055]); K.bike(S,q[0],qy+0.18,q[1],PI+(R()-0.5)*0.3,lin(BK[(R()*BK.length)|0]),0); }   /* (the bikes on their stands, the wheels off the floor) */
        K.pitKit(S,y,W,-2.5,1.1,PI,R,lo,2); if(!lo) K.pitKit(S,y,W,-7.6,1.1,PI,R,lo,2);
        for(let m=0;m<(lo?2:3);m++){ const p=W(-9+R()*10,2.7+R()*2.2); folk.push([p[0],y(p[0],p[1]),p[1],R()*2*PI,m===2?1:0]); } }   /* (a mechanic or two at the bikes, someone in a chair) */
      else for(const j of [-1,1]){ const xx=x+j*6.2; if(!ok(xx,z1,4.2,3.6)||!free(xx,z1-4.4,2.6)||!free(xx,z1-2.2,2.4)) continue; const W=(a,b)=>[xx-a,z1-b], v=W(0,0), t=W(0,4.4);   /* (the pop-up and its kit need their own ground: no palm through the cloth) */
        K.car(S,v[0],yL(v[0],v[1],2.6),v[1],PI,R()<0.6?"van":"pickup",R,yr); K.tent(S,t[0],y(t[0],t[1]),t[1],PI,3.1,3.4,lin(POP[(R()*POP.length)|0])); K.pitKit(S,y,W,0,0.6,PI,R,lo,2);
        const p=W(-1+R()*2,4+R()*1.4); folk.push([p[0],y(p[0],p[1]),p[1],R()*2*PI,0]); } }
    /* the motorhomes behind, nose to tail with gaps; now and then a van or a pick-up between them */
    const nH=lo?9:15, hs=(xb-xa)/nH;
    for(let k=0;k<nH;k++){ const x=xa+(k+0.5)*hs+(R()-0.5)*2, z=z2+(R()-0.5)*1.2, u=R(); if(R()<0.18||!ok(x,z,6,3)) continue; K.car(S,x,yL(x,z,5),z,(R()<0.5?0:PI)+(R()-0.5)*0.04,u<0.8?"home":u<0.9?"van":"pickup",R,yr); }
    /* the toilets at the end of the lane */
    { const x=x0-step*0.62, z=z1+1.5; if(ok(x,z,3,2.5)) K.toilets(S,x,y(x,z),z,PI*0.5,lo?3:4,lin(R()<0.5?"#2a5c7a":"#3a6a48")); }
    /* people in the lane in front of the awnings: in ones, twos and threes */
    for(let g=0;g<(lo?7:12);g++){ const x=x0+R()*(nS-1)*step, z=zF-1.5-R()*6, n=1+((R()*3)|0); if(!free(x,z,2)) continue; for(let m=0;m<n;m++){ const px2=x+(m-(n-1)/2)*0.75, pz2=z+(R()-0.5)*0.6; folk.push([px2,y(px2,pz2),pz2,(R()<0.5?0.5:-0.5)*PI+(R()-0.5)*0.8,0]); } }
  },look.night!==false);
  built.mesh.renderOrder=0; root.add(built.mesh);
  /* the people: the crowd's own cards (r3d-people.js), as the lot outside a stadium has them */
  let pm=null, np=0; const At=MXG.CrowdAtlas; try{ if(At&&At.sets) setFor(look); }catch(e){}   /* (the people of the round's year and weather, as outdoors) */
  if(folk.length&&At&&At.sets&&At.setName&&At.sets[At.setName]){ const pl=At.people||[], st=[], si=[]; for(let p=0;p<pl.length;p++) (pl[p]&&(pl[p].sit||/sit|chair|cooler/i.test(String(pl[p].kind||"")))?si:st).push(p);
    const any=st.length?st:[0], O=folk.map(p=>{ const L=p[4]===1&&si.length?si:any; return [p[0],p[1],p[2],p[3],L[(R()*L.length)|0],R(),0.94+R()*0.12,0.7+R()*0.24]; });
    const RF=refine(O,{rnd:rngf(9151)}); np=RF.length;
    if(np){ const pP=new Float32Array(np*4), pD=new Float32Array(np*4), pV=new Uint8Array(np).fill(1); RF.forEach((p,i)=>{ pP.set([p[0],p[1],p[2],p[3]],i*4); pD.set([p[4],p[5],p[6],p[7]],i*4); });
      const spots=[]; for(let i=0;i<6;i++) spots.push(new THREE.Vector4(0,0,1,0)); const sd=look.sunDir, sl=sd?Math.hypot(sd[0],sd[2])||1:1, night=look.night!==false, uT={value:0};
      pm=peopleMesh(o.rank>=2?"hi":"lo",{aP:new THREE.InstancedBufferAttribute(pP,4),aD:new THREE.InstancedBufferAttribute(pD,4),aV:new THREE.InstancedBufferAttribute(pV,1)},np,{uSpot:{value:spots},uLead:{value:new THREE.Vector4(0,0,70,0)},uT:uT,uMir:{value:1},
        uSd:{value:sd?new THREE.Vector2(sd[0]/sl,sd[2]/sl):new THREE.Vector2(-0.8,0.5)},uSh:{value:night?new THREE.Vector3(0.34,0.36,0.50):new THREE.Vector3(0.30,0.35,0.48)},uSn:{value:night?new THREE.Vector3(1.05,0.96,0.84):new THREE.Vector3(1.24,1.12,0.94)},uK:{value:new THREE.Vector3(0.88,0,0.4)}},night?0.55:0.14);
      pm.renderOrder=2; pm.name="mx-paddock-people"; const ob=pm.onBeforeRender; pm.onBeforeRender=function(r,sc,cam,g2,m2,gr){ uT.value=(performance.now()*0.001)%600; ob.call(this,r,sc,cam,g2,m2,gr); };   /* (the people's own sort and cut comes after the clock) */ root.add(pm); } }
  return {mesh:built.mesh,people:pm,tris:built.tris+np*2};
}
