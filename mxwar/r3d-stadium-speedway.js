/* MOTOCROSS WAR 3D - THE SPEEDWAY'S GRANDSTAND AND ITS SKY (the stadiums' kinds, r3d-stadium-kinds.js): Daytona is one huge grandstand along the front stretch and nothing else: three levels of people on the rake, a band of lit suite windows,
   a long roof over the top with the floodlights hung under its edge, banner boards along the fence, the banked turn and the night sky with a moon and stars behind. The old picture was one flat sheet of a crowd.
   Built from the same parts as the stadium bowl (a footprint round the oval, the rows of people as one picture and one card a seat on the front rows: r3d-crowd.js) and cut down to the one stretch that has seats.
   speedwayStands(THREE, root, ctx, E) with E = {cx, cz, A, B, lo, night, year, rank} -> {frame(dt, tw, cam, T, lap, len, num, RST, Li, done), crowd, lamps(list)}; moonAndStars(THREE, root, night, lo).
   One draw call for the structure with its suites and boards (one picture), one for the rows, one to three for the cards, one for the lamps, one for the sky's moon and stars; nothing per frame but the crowd's clock. */
import {lin,clamp,sstep,canvas,tex,rngf,merge,paint,xf,softMap,getAniso} from "./r3d-util.js";
import {crowdState,crowdRows,seatCards,SEATS} from "./r3d-crowd.js";
import {boardsTex,suiteTex,glowBake} from "./r3d-stadium-art.js";
import {stadiumParts} from "./r3d-stadium-bowl.js";
const sgn=v=>v<0?-1:1;
export function speedwayStands(THREE,root,ctx,E){
  const {Mesher,loft,makeRing,levelFn,glowSprites}=stadiumParts, lo=!!E.lo, segs=lo?72:112, cx=E.cx, cz=E.cz;
  const A=E.A+30, B=E.B+30, ring=makeRing(cx,cz,A,B,3.2,segs), LV=levelFn(ring);
  /* the stand: a lower rake, a cross aisle, a long upper rake; a band of suites; the roof over all of it; the back wall.
     (the aisle stays under 1.8 m: a wider gap makes the upper rake an "upper tier" for r3d-crowd.js, at 22 % of the light on the TV, and most of this stand was black) */
  const PR={low:[2.0,1.6,24.0,12.0],aisle:[24.0,12.0,25.6,12.0],up:[25.6,12.0,56.0,34.0],suite:[56.0,34.0,56.0,39.0],roof:[56.0,39.0,22.0,43.0],back:[56.0,34.0,64.0,0.0],wall:[-1.0,0.0,-1.0,1.6]};
  const keepAt=0.25, keepW=0.34, gone=rf=>{ const d=Math.abs((((rf-keepAt)%1)+1.5)%1-0.5); return d>keepW/2; };
  const poolAt=(rf,len)=>{ const n=18, f=((rf*n)%1+1)%1; return 0.55+0.5*Math.exp(-Math.pow((f-0.5)*len/n/20,2)); };
  const lightAt=(band,t,rf,len)=>{ const p=poolAt(rf,len), w=0.9+0.1*Math.sin(rf*Math.PI*2*23), base=band===0?1.0+0.2*(1-t):0.78+0.12*t; return [w*base*(0.05+1.05*p),w*(band===0?0.5:0.7)*p]; };
  const bands=[{pr:PR.low,sub:lo?3:6,k:1.5,cards:!lo},{pr:PR.up,sub:lo?4:8,k:1.05,cards:false}];
  /* (gainC: this stand is 350 m off over a dark infield, so its far picture gets twice the light: on the TV a middle brightness of 0.13, it was 0.05) */
  const CR=crowdState({fight:ctx.fight||{on:false,x:0,z:0},gain:lo?0.50:0.72,gainC:lo?1.20:1.90,far:lo?80:96,flash:!!E.night,still:false});
  const crowdObjs=[]; let tris=0;
  { const cr=crowdRows({ring:ring,LV:LV,segs:segs,bands:bands,light:lightAt,U:CR}); cutRows(cr.geometry,gone,0); root.add(cr); crowdObjs.push(cr); }
  if(!lo){ const sc=seatCards({year:E.year,ring:ring,LV:LV,segs:segs,bands:[{pr:PR.low,band:0}],light:lightAt,U:CR,hi:E.rank>=2,skip:(x,z)=>{ const rf=rfOf(x,z); return gone(rf); }}); root.add(sc); crowdObjs.push(sc); }
  function rfOf(x,z){ const a=Math.atan2(sgn(z-cz)*Math.pow(Math.abs((z-cz)/B),3.2/2),sgn(x-cx)*Math.pow(Math.abs((x-cx)/A),3.2/2)); let lo2=0, hi2=segs; const P=ring.pts, a0=P[0].a; let aa=a-a0; while(aa<0) aa+=Math.PI*2; while(aa>=Math.PI*2) aa-=Math.PI*2;
    while(hi2-lo2>1){ const m=(lo2+hi2)>>1; let am=P[m].a-a0; while(am<0) am+=Math.PI*2; if(am<=aa) lo2=m; else hi2=m; } return lo2/segs; }
  /* the structure: concrete, the suites' glass, the roof, lit from below */
  const MS=Mesher(), flat=rgb=>(t,r,Uu,o)=>{ o.r=rgb[0]; o.g=rgb[1]; o.b=rgb[2]; }, conc=lin("#2a2a32"), dark=lin("#0c0c12"), steel=lin("#34363e"), roofC=lin("#1a1b22");
  loft(MS,LV,segs,[PR.low[0]-2,0.0,PR.low[0],PR.low[1]],1,flat(conc)); loft(MS,LV,segs,PR.aisle,1,flat(lin("#3a3a44")));
  loft(MS,LV,segs,PR.back,1,flat(dark));
  loft(MS,LV,segs,[PR.roof[0],PR.roof[1],PR.roof[2],PR.roof[3]],1,(t,r,Uu,o)=>{ const p=poolAt(r,1000); o.r=roofC[0]*(1+1.3*p*(1-t)); o.g=roofC[1]*(1+1.2*p*(1-t)); o.b=roofC[2]*(1+0.9*p*(1-t)); });   /* (the roof lit under its front edge) */
  loft(MS,LV,segs,[PR.roof[2],PR.roof[3],PR.roof[2],PR.roof[3]+1.4],1,flat(steel));
  /* package 11, review 3: the press box over the start and finish line and camera platforms under the roof's edge: the long straight top of the stand is broken where a real one is.
     at(t, rf): the point t metres out from the ring at the ring fraction rf; dRf(t, rf, m): how far along the ring m metres are there */
  const at=(t,rf)=>{ const L=LV(t), ff=(((rf%1)+1)%1)*segs, i=Math.floor(ff)%segs, f=ff-Math.floor(ff); return [L.X[i]+(L.X[i+1]-L.X[i])*f,L.Z[i]+(L.Z[i+1]-L.Z[i])*f]; },
    dRf=(t,rf,m)=>{ const L=LV(t), i=Math.floor((((rf%1)+1)%1)*segs)%segs; return m/Math.max(1,(L.U[i+1]-L.U[i])*segs); },
    blk=(M,t0,t1,y0,y1,r0,r1,cF,cS,cT)=>{ const a=at(t0,r0), b=at(t0,r1), c=at(t1,r0), d=at(t1,r1), rm=(r0+r1)/2,
      q=(p,col)=>{ const v=p.map(w=>M.vert(w[0],w[1],w[2],0,0,col[0],col[1],col[2],rm)); M.quad(v[0],v[1],v[2],v[3]); };
      q([[a[0],y0,a[1]],[b[0],y0,b[1]],[a[0],y1,a[1]],[b[0],y1,b[1]]],cF); q([[a[0],y0,a[1]],[c[0],y0,c[1]],[a[0],y1,a[1]],[c[0],y1,c[1]]],cS);
      q([[b[0],y0,b[1]],[d[0],y0,d[1]],[b[0],y1,b[1]],[d[0],y1,d[1]]],cS); q([[a[0],y1,a[1]],[b[0],y1,b[1]],[c[0],y1,c[1]],[d[0],y1,d[1]]],cT); };
  const pbH=dRf(28,keepAt,45), boxC=lin("#1c1e26"), boxS=lin("#15161c"), boxT=lin("#24262e");
  blk(MS,28,46,40.0,50.5,keepAt-pbH,keepAt+pbH,boxC,boxS,boxT);   /* (90 m of press box and race control on the roof, its glass front lit: the suites' picture) */
  blk(MS,27.6,28.1,49.6,50.5,keepAt-pbH*1.02,keepAt+pbH*1.02,lin("#3a3c46"),boxS,lin("#3a3c46"));   /* (its lid's lit edge) */
  const RC=rngf(7321), cams=[];
  for(const off of [-0.115,-0.05,0.07,0.128]){ const rf=keepAt+off*keepW/0.34+(RC()-0.5)*0.006, h=dRf(22,rf,1.6); blk(MS,20.6,23.4,40.6,42.8,rf-h,rf+h,lin("#202228"),lin("#17181d"),lin("#2a2c33")); cams.push(at(20.4,rf)); }
  /* package 11 (the TV's budget of draw calls): the structure, the suites and the boards are ONE draw call. The boards and the suites share one picture, one above the other with
     a few rows of each one's edge between them (so the small mips do not mix them), and a white strip at its foot: every vertex of the structure sits at (0,0), on that strip,
     and as all its corners sample the one point the sampler stays on the sharp level and the white never mixes; three calls were one in the old flat picture of a crowd */
  const AT=(()=>{ const bt=boardsTex(lo,E.year,E.look), st=suiteTex(lo), bi=bt.image, si=st.image, AW=bi.width, BH=bi.height, SH=si.height, G=lo?4:8, WH=lo?8:16, AH=BH+G+SH+G+WH, c=canvas(AW,AH), x=c.getContext("2d");
    x.drawImage(bi,0,0); x.drawImage(bi,0,BH-1,AW,1,0,BH,AW,G/2); x.drawImage(si,0,0,si.width,1,0,BH+G/2,AW,G/2); x.drawImage(si,0,0,si.width,SH,0,BH+G,AW,SH); x.drawImage(si,0,SH-1,si.width,1,0,BH+G+SH,AW,G);
    x.fillStyle="#ffffff"; x.fillRect(0,AH-WH,AW,WH);
    const t=tex(c,true); t.wrapT=THREE.ClampToEdgeWrapping; t.anisotropy=getAniso(); const rep=st.userData.rep; bt.dispose(); st.dispose();
    return {t:t,rep:rep,vB:v=>1-BH/AH+v*BH/AH,vS:v=>1-(BH+G+SH)/AH+v*SH/AH}; })();
  function pressGlass(M){ const a=at(27.5,keepAt-pbH), b=at(27.5,keepAt+pbH), u1=90/AT.rep, k=1.1, w0=AT.vS(0), w1=AT.vS(1), v0=M.vert(a[0],43.2,a[1],0,w0,k,k,k,keepAt), v1=M.vert(b[0],43.2,b[1],u1,w0,k,k,k,keepAt), v2=M.vert(a[0],48.6,a[1],0,w1,k,k,k,keepAt), v3=M.vert(b[0],48.6,b[1],u1,w1,k,k,k,keepAt); M.quad(v0,v1,v2,v3); }
  { const RS=rngf(7313), sv=[]; for(let i=0;i<=segs;i++) sv.push(RS()<0.4?0.12+0.1*RS():0.65+0.55*RS());   /* (package 11, review 3: stretches of suites dark, dim or bright, not one dotted line of the same windows the whole length) */
    loft(MS,LV,segs,PR.suite,1,(t,r,Uu,o)=>{ o.u=Uu/AT.rep; o.v=AT.vS(t); o.r=o.g=o.b=0.95*sv[Math.round(r*segs)%segs]; });
    pressGlass(MS); }
  loft(MS,LV,segs,[PR.wall[0],0.0,PR.wall[0],1.6],1,(t,r,Uu,o)=>{ o.u=Uu/23.5; o.v=AT.vB(t); o.r=o.g=o.b=1.1; });
  { const g=MS.geo(); cutGeo(g,gone,-1); const m=new THREE.Mesh(g,softMap(new THREE.MeshBasicMaterial({map:AT.t,vertexColors:true,side:THREE.DoubleSide}))); m.name="mx-speedway"; root.add(m); }
  /* the lamps: a bank every 26 m (44 m on the TV) under the roof's edge, and the world's light towers round the infield (lamps(list), list = [x, y, z, size]); each bank as the bowl's:
     its bulbs, a glow 12.5 times as wide, a six-pointed star 5 times, a soft core, a cone of haze 30 m long toward the track. All of them in one draw call, built when the world hands over its towers */
  const U={uTime:{value:0}}, LC=lin("#dfe9ff"), LS=[], BLM=!lo&&(E.rank|0)>=1;   /* (as in the bowl: every tier above the TV's blooms its glows, so the halo is a third there; no flat core disc) */ let gm=null;
  const bank=(x,y,z,bw,tx,tz,m)=>{ m=m||1; const dx=tx-x, dy=1-y, dz=tz-z, bl=30/(Math.hypot(dx,dy,dz)||1);
    LS.push({x:x,y:y,z:z,s:bw*1.6,r:1.0,g:0.95,b:0.86,k:0,a:0.5*m},{x:x,y:y,z:z,s:bw*11,r:LC[0],g:LC[1],b:LC[2],k:BLM?0:6,a:(BLM?0.015:0.048)*m},{x:x,y:y,z:z,s:bw*5,r:LC[0],g:LC[1],b:LC[2],k:1,a:(lo?0.085:0.04)*m},{x:x,y:y,z:z,s:bw*4.5,r:LC[0],g:LC[1],b:LC[2],k:0,a:(BLM?0:0.055)*m},
      {x:x,y:y,z:z,s:bw*4.4,ax:dx*bl,ay:dy*bl,az:dz*bl,r:LC[0],g:LC[1],b:LC[2],k:2,a:0.06}); };
  if(E.night){ const L=LV(PR.roof[2]), nL=Math.round(L.len*keepW/(lo?44:26)), RL=rngf(7307);
    /* (package 11, review 3: the banks hang in the roof's bays: now and then a bay is dark, now and then two banks hang side by side; each a little brighter or dimmer; no longer one even row of identical dots) */
    for(let k=0;k<nL;k++){ const rr=RL(), j=(RL()-0.5)*0.44, m=0.8+0.35*RL(), bw=3.4+1.2*RL(); if(rr<0.12) continue;
      const rf=keepAt-keepW/2+(k+0.5+j)/nL*keepW, two=rr>0.72, sp=two?dRf(PR.roof[2],rf,2.8):0;
      for(const o2 of two?[-sp,sp]:[0]){ const p=at(PR.roof[2],rf+o2); bank(p[0],PR.roof[3]-2.0-(two?0.4:0),p[1],two?bw*0.8:bw,cx,cz,m); } }
    for(const c of cams) LS.push({x:c[0],y:41.0,z:c[1],s:1.1,r:1.0,g:0.12,b:0.08,k:0,a:0.5});   /* (the red tally lights of the cameras) */ }
  /* a light tower of the infield: a glow at each of its floodlights (g[4], r3d-world.js), one soft halo round the head; no star and no cone of haze: against the open sky they stood beside the mast like a white sail */
  const tower=g=>{ const n=g[4].length; for(const p of g[4]) LS.push({x:p[0],y:p[1],z:p[2],s:1.9,r:1.0,g:0.95,b:0.86,k:0,a:0.34}); LS.push({x:g[0],y:g[1],z:g[2],s:34,r:LC[0],g:LC[1],b:LC[2],k:BLM?0:6,a:BLM?0.012:0.045},{x:g[0],y:g[1],z:g[2],s:13,r:1.0,g:0.95,b:0.88,k:0,a:(BLM?0.018:0.05)*Math.min(1.2,n/8)}); };
  const lamps=list=>{ if(gm) return gm; (list||[]).forEach(g=>g[4]?tower(g):bank(g[0],g[1],g[2],Math.max(2.5,g[3]*0.3),cx,cz-40)); if(!LS.length) return null;
    gm=glowSprites(glowBake(),LS,U); gm.name="mx-glows"; root.add(gm); ctx.glowMesh=gm; return gm; };
  const frame=(dt,tw,cam,T,lap,len,num,RST,Li,done)=>{ CR.frame(dt,tw,T,lap,len,RST,Li,done); U.uTime.value=tw%3600; };
  return {frame:frame,crowd:crowdObjs,lamps:lamps};
}
import {cutGeo,cutRows} from "./r3d-stadium-shape.js";
/* the moon and a few hundred stars over a night sky (one draw call; additive, behind everything) */
export function moonAndStars(THREE,root,night,lo){
  if(!night) return null;
  const R=rngf(5151), n=lo?260:520, P=new Float32Array(n*3), C=new Float32Array(n*3);
  for(let i=0;i<n;i++){ const a=R()*Math.PI*2, e=Math.asin(0.12+0.88*R()), r=2300; P[i*3]=Math.cos(a)*Math.cos(e)*r; P[i*3+1]=Math.sin(e)*r; P[i*3+2]=Math.sin(a)*Math.cos(e)*r; const b=0.25+0.75*R()*R(); C[i*3]=b; C[i*3+1]=b*0.95; C[i*3+2]=b*(0.85+0.15*R()); }
  const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.BufferAttribute(P,3)); g.setAttribute("color",new THREE.BufferAttribute(C,3));
  const m=new THREE.Points(g,new THREE.PointsMaterial({size:2.2,sizeAttenuation:false,vertexColors:true,transparent:true,opacity:0.9,depthWrite:false,fog:false})); m.renderOrder=-9; m.frustumCulled=false; root.add(m);
  /* the moon: a pale disc with the dark seas, and a soft ring of light round it */
  const c=canvas(128,128), x=c.getContext("2d"); const gr=x.createRadialGradient(64,64,10,64,64,64); gr.addColorStop(0,"rgba(255,248,230,0.55)"); gr.addColorStop(0.3,"rgba(255,244,220,0.18)"); gr.addColorStop(1,"rgba(255,240,210,0)"); x.fillStyle=gr; x.fillRect(0,0,128,128);
  x.fillStyle="#efe9d8"; x.beginPath(); x.arc(64,64,17,0,6.3); x.fill(); x.fillStyle="rgba(150,146,134,0.55)"; for(const q of [[58,58,6],[70,66,5],[60,72,4],[72,54,3.5]]){ x.beginPath(); x.arc(q[0],q[1],q[2],0,6.3); x.fill(); }
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; const mm=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,fog:false})); mm.scale.set(330,330,1);
  const az=0.9, el=0.62, r=2200; mm.position.set(Math.cos(az)*Math.cos(el)*r,Math.sin(el)*r,Math.sin(az)*Math.cos(el)*r); mm.lookAt(0,0,0); mm.renderOrder=-8; mm.frustumCulled=false; root.add(mm);
  return {stars:m,moon:mm};
}
