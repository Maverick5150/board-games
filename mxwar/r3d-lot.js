/* MOTOCROSS WAR 3D - THE PARKING LOT OUTSIDE THE STADIUM (the owner, 2026-12-27: "stadiums: the parking lot party"). Before the gates drop, one shot looks down the lot outside the bowl: pick-ups with their tail-gates down, vans, pop-up canopies,
   grills smoking, coolers and folding chairs, flags, bed-sheet signs, children on pit bikes, a dog, fans in a thick dull crowd of their own, lamp posts with glow, the lit bowl at the end of the road. It is the camp of r3d-camp.js on a
   flat patch of asphalt a few hundred metres from the bowl (the same pieces, the same sheet, the same people cards as the outdoor camps: nothing new to load), built once, the first time a gate in this stadium asks for it, and shown only
   during that shot. Its cost while shown: about 4,800 triangles, 12 draw calls; nothing in the race. Seeded (rngf): a stadium makes the same lot every time. Original art only; no brand names.
   createLot(view) -> {prepare(), show(on), frame(t), shot(u, E, T) -> field of view | 0, ready()}   (view: race3d.js VIEW: world, C, gate, renderer) */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;
import {lin,clamp,canvas,rngf} from "./r3d-util.js";
import {pitches,campSteps,campers} from "./r3d-camp.js";
import {refine,peopleMesh} from "./r3d-people.js";
const PI=Math.PI, TAU=PI*2, MXG=(typeof window!=="undefined"?window:globalThis).MXWar||{};
const ease=k=>k*k*(3-2*k);

export function createLot(view){
  let S=null, wk=null, failed=false, hid=null; const uT={value:0}, V3=new THREE.Vector3();
  function ground(C){ const R=new THREE.Raycaster(), root=view.world&&view.world.root; if(!root) return 0; R.set(new THREE.Vector3(C.cx,400,C.cz),new THREE.Vector3(0,-1,0)); const h=R.intersectObject(root,true).filter(x=>x.object&&x.object.isMesh); return h.length?h[0].point.y:0; }
  function asphalt(){ const c=canvas(256,256), x=c.getContext("2d"), r=rngf(77); x.fillStyle="#3a3c40"; x.fillRect(0,0,256,256); for(let i=0;i<1800;i++){ const k=30+r()*34|0; x.fillStyle="rgba("+k+","+k+","+(k+4)+","+(0.25+r()*0.4)+")"; x.fillRect(r()*256,r()*256,1+r()*2,1+r()*2); }
    x.strokeStyle="rgba(214,214,206,.55)"; x.lineWidth=2.4; for(let i=0;i<8;i++){ x.beginPath(); x.moveTo(8+i*32,0); x.lineTo(8+i*32,70); x.stroke(); x.beginPath(); x.moveTo(8+i*32,186); x.lineTo(8+i*32,256); x.stroke(); }
    const t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=4; return t; }
  function glowTex(){ const c=canvas(64,64), x=c.getContext("2d"), g=x.createRadialGradient(32,32,0,32,32,32); g.addColorStop(0,"rgba(255,244,214,1)"); g.addColorStop(0.18,"rgba(255,214,150,.55)"); g.addColorStop(1,"rgba(255,170,80,0)"); x.fillStyle=g; x.fillRect(0,0,64,64); const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; return t; }
  function build(){
    const C=view.C, w=view.world; if(!C||!w||!w.root||!C.layout||!C.layout.floor) return null; const F=C.layout.floor, cx=(F[0]+F[1])/2, cz=(F[2]+F[3])/2, big=Math.max(F[1]-F[0],F[3]-F[2]), g=view.gate, th=(g&&g.th||0)+PI/2, key=Math.round(cx*7+cz*13+big*3);
    const gy=ground({cx,cz}), rr=big*0.5+235, ax=Math.cos(th), az=Math.sin(th), x0=cx+ax*rr, z0=cz+az*rr, rnd=rngf(key), op=view.opts||{}, q={lo:true,lite:true,rank:0};
    /* the road: from the far end of the lot toward the bowl, straight; its pitches both sides (the camp's own rows) */
    const P=[]; for(let i=0;i<5;i++){ const d=rr+70-i*32; P.push([cx+ax*d+(i%2?0.8:-0.6),cz+az*d+(i%2?-0.6:0.8)]); }
    const CU={mix:{home:0.04,trailer:0.06,toy:0.14,pickup:0.46,van:0.18,tents:0.12},fl:{us:2,mxw:3,chk:2,send:2,brap:1,wide:1},fire:-1,grill:0.95,kid:0.9,dog:0.9,cl:"warm",ring:false};
    const plan=pitches("lot"+key,q,()=>true,P,CU); if(!plan) return null; const hf=()=>gy;
    const grp=new THREE.Group(); grp.name="mx-lot"; grp.visible=false; const sun=[-90,45,60];
    const it=campSteps({plan:plan,hf:hf,q:q,sun:sun,uT:uT}); let r; do{ r=it.next(); }while(!r.done); const CAMP=r.value; grp.add(CAMP.group); CAMP.group.visible=true;
    /* the asphalt, its edge fading into the plain */
    const tx=asphalt(); tx.repeat.set(12,12); const am=new THREE.MeshLambertMaterial({map:tx,transparent:true,depthWrite:false}), ag=new THREE.CircleGeometry(112,40); ag.rotateX(-PI/2); const aMesh=new THREE.Mesh(ag,am); aMesh.position.set(cx+ax*(rr+4),gy+0.05,cz+az*(rr+4)); aMesh.renderOrder=-1; aMesh.name="mx-lot-floor"; grp.add(aMesh);
    /* lamp posts along the road, with their glow (one set of points) */
    const lp=[], glow=[]; for(let i=0;i<8;i++){ const d=rr+66-i*17, side=i%2?1:-1, lx=cx+ax*d-az*side*16, lz=cz+az*d+ax*side*16; lp.push([lx,lz]); glow.push(lx,gy+9.4,lz); }
    const PG=[], PC=[]; const box=(x,y,z,sx,sy,sz,c)=>{ const hx=sx/2,hz=sz/2,V=[[-hx,0,-hz],[hx,0,-hz],[hx,0,hz],[-hx,0,hz],[-hx,sy,-hz],[hx,sy,-hz],[hx,sy,hz],[-hx,sy,hz]], I=[[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7],[4,5,6,7]]; for(const q2 of I){ for(const k of [0,1,2,0,2,3]){ const v=V[q2[k]]; PG.push(x+v[0],y+v[1],z+v[2]); PC.push(c[0],c[1],c[2]); } } };
    for(const [lx,lz] of lp){ box(lx,gy,lz,0.28,9.2,0.28,[0.10,0.10,0.11]); box(lx,gy+9.2,lz,1.7,0.25,0.5,[3.2,2.9,2.4]); }
    const lg=new THREE.BufferGeometry(); lg.setAttribute("position",new THREE.Float32BufferAttribute(PG,3)); lg.setAttribute("color",new THREE.Float32BufferAttribute(PC,3)); const lm=new THREE.Mesh(lg,new THREE.MeshBasicMaterial({vertexColors:true,fog:true})); lm.frustumCulled=false; lm.name="mx-lot-lamps"; grp.add(lm);
    const gg=new THREE.BufferGeometry(); gg.setAttribute("position",new THREE.Float32BufferAttribute(glow,3)); const gm=new THREE.PointsMaterial({map:glowTex(),size:46,sizeAttenuation:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false,opacity:0.8}), gp=new THREE.Points(gg,gm); gp.frustumCulled=false; gp.name="mx-lot-glow"; grp.add(gp);
    /* the people: the camp's own campers, the people cards of the crowd's set */
    let people=null, spots=null; const At=MXG.CrowdAtlas; if(At&&At.sets&&At.setName&&At.sets[At.setName]){ const pl=At.people||[], stand=[], sit=[]; for(let p=0;p<pl.length;p++) (pl[p]&&(pl[p].sit||/sit|chair|cooler/i.test(String(pl[p].kind||"")))?sit:stand).push(p); const any=stand.length?stand:[0], cp=campers(plan,q), O=[];
      for(const p of cp){ const Sx=p[3]===1&&sit.length?sit:any; O.push([p[0],gy,p[1],p[2],Sx[(rnd()*Sx.length)|0],rnd(),0.94+rnd()*0.12,0.7+rnd()*0.24]); }
      const R=refine(O,{rnd:rngf(key+5)}), n=R.length; if(n){ const pP=new Float32Array(n*4), pD=new Float32Array(n*4), pV=new Uint8Array(n).fill(1); R.forEach((p,i)=>{ pP.set([p[0],p[1],p[2],p[3]],i*4); pD.set([p[4],p[5],p[6],p[7]],i*4); });
        spots=[]; for(let i=0;i<6;i++) spots.push(new THREE.Vector4(0,0,1,0)); const lead=new THREE.Vector4(0,0,70,0);
        people=peopleMesh(q.rank>=2?"hi":"lo",{aP:new THREE.InstancedBufferAttribute(pP,4),aD:new THREE.InstancedBufferAttribute(pD,4),aV:new THREE.InstancedBufferAttribute(pV,1)},n,{uSpot:{value:spots},uLead:{value:lead},uT:uT,uMir:{value:1},uSd:{value:new THREE.Vector2(-0.8,0.5)},uSh:{value:new THREE.Vector3(0.34,0.36,0.50)},uSn:{value:new THREE.Vector3(1.05,0.96,0.84)},uK:{value:new THREE.Vector3(0.88,0,0.4)}},0.55); people.renderOrder=2; grp.add(people); } }
    CAMP.group.traverse(m=>{ if(m.name==="camp-smoke") m.visible=false; });   /* (no fires in a lot: its smoke card is not drawn) */
    w.root.add(grp);
    return {grp,plan,CAMP,spots,people,gy,cx,cz,rr,ax,az,L:plan.road.L,tris:CAMP.tris+(people?people.geometry.instanceCount*2:0)+120,seed:rnd()}; }
  const o5=[0,0,0,0], HIDE=["mx-blocks","mx-bales","mx-stand-rows","mx-stand-people"];
  return {
    ready(){ return !!S&&wk===view.world; },
    prepare(){ if(failed||wk===view.world&&S) return; wk=view.world; try{ S=build(); }catch(e){ S=null; failed=true; try{ console.warn("mxwar: the lot",e); }catch(x){} } if(!S) wk=null; },
    show(on){ if(S&&wk===view.world){ S.grp.visible=!!on; S.CAMP.group.visible=!!on;
      /* paid for in the same job: from out here the bowl's wall hides the floor, so the track's bales and blocks and the stand people inside it are not drawn while the lot is on (put back the moment it is off) */
      if(on&&!hid){ hid=[]; view.world.root.traverse(m=>{ if(m.visible&&(m.isMesh||m.isPoints)&&HIDE.indexOf(m.name)>=0) hid.push(m); }); hid.forEach(m=>{ m.visible=false; }); }
      else if(!on&&hid){ hid.forEach(m=>{ m.visible=true; }); hid=null; } } },
    frame(t){ if(!S||!S.grp.visible) return; uT.value=t%600; if(S.CAMP.life) S.CAMP.life.tick(t); },
    /* the shot: down the road toward the bowl at the height of a man; a slow glance from side to side; the people turn to the lens */
    shot(u,E,T){ if(!S||wk!==view.world) return 0; const R=S.plan.road, s0=5, s1=Math.min(R.L-14,s0+34), s=s0+(s1-s0)*u, r=R.at(s), r2=R.at(Math.min(R.L,s+22)), side=Math.sin(u*2.4)*7;
      E.set(r[0]-r[3]*1.1,S.gy+1.8,r[1]+r[2]*1.1); T.set(r2[0]-r2[3]*side,S.gy+3.2+u*1.2,r2[1]+r2[2]*side);
      if(S.spots){ const dx=T.x-E.x, dz=T.z-E.z, l=Math.hypot(dx,dz)||1, ux=dx/l, uz=dz/l; S.spots[0].set(E.x+ux*13,E.z+uz*13,25,0.86); S.spots[1].set(E.x+ux*34,E.z+uz*34,30,0.6); S.spots[2].set(E.x-ux*4,E.z-uz*4,17,0.7); }
      return 52; }
  };
}
