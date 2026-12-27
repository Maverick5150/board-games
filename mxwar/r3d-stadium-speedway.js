/* MOTOCROSS WAR 3D - THE SPEEDWAY'S GRANDSTAND AND ITS SKY (the stadiums' kinds, r3d-stadium-kinds.js): Daytona is one huge grandstand along the front stretch and nothing else: three levels of people on the rake, a band of lit suite windows,
   a long roof over the top with the floodlights hung under its edge, banner boards along the fence, the banked turn and the night sky with a moon and stars behind. The old picture was one flat sheet of a crowd.
   Built from the same parts as the stadium bowl (a footprint round the oval, the rows of people as one picture and one card a seat on the front rows: r3d-crowd.js) and cut down to the one stretch that has seats.
   speedwayStands(THREE, root, ctx, E) with E = {cx, cz, A, B, lo, night, year, rank} -> {frame(dt, tw, cam, T, lap, len, num, RST, Li, done), tris}; moonAndStars(THREE, root, night, lo).
   One draw call for the structure, one for the boards, one for the rows, one to three for the cards, one for the sky's moon and stars; nothing per frame but the crowd's clock. */
import {lin,clamp,sstep,canvas,tex,rngf,merge,paint,xf,softMap} from "./r3d-util.js";
import {crowdState,crowdRows,seatCards,SEATS} from "./r3d-crowd.js";
import {boardsTex,suiteTex,glowBake} from "./r3d-stadium-art.js";
import {stadiumParts} from "./r3d-stadium-bowl.js";
const sgn=v=>v<0?-1:1;
export function speedwayStands(THREE,root,ctx,E){
  const {Mesher,loft,makeRing,levelFn,glowSprites}=stadiumParts, lo=!!E.lo, segs=lo?72:112, cx=E.cx, cz=E.cz;
  const A=E.A+30, B=E.B+30, ring=makeRing(cx,cz,A,B,3.2,segs), LV=levelFn(ring);
  /* the stand: a lower rake, a cross aisle, a long upper rake; a band of suites; the roof over all of it; the back wall */
  const KH=E.far?E.far:1, Hs=a=>[a[0],a[1]*KH,a[2],a[3]*KH];   /* (KH: the stand is seen from 350 m away across the infield: taller, so that it is a building and not a ribbon) */
  const PR={low:Hs([2.0,1.6,24.0,12.0]),aisle:Hs([24.0,12.0,26.0,12.0]),up:Hs([26.0,12.0,56.0,34.0]),suite:Hs([56.0,34.0,56.0,39.0]),roof:Hs([56.0,39.0,22.0,43.0]),back:Hs([56.0,34.0,64.0,0.0]),wall:[-1.0,0.0,-1.0,1.6]};
  const keepAt=0.25, keepW=0.34, gone=rf=>{ const d=Math.abs((((rf-keepAt)%1)+1.5)%1-0.5); return d>keepW/2; };
  const poolAt=(rf,len)=>{ const n=18, f=((rf*n)%1+1)%1; return 0.55+0.5*Math.exp(-Math.pow((f-0.5)*len/n/20,2)); };
  const lightAt=(band,t,rf,len)=>{ const p=poolAt(rf,len), w=0.9+0.1*Math.sin(rf*Math.PI*2*23), base=band===0?1.0+0.2*(1-t):0.78+0.12*t; return [1.7*w*base*(0.7+0.3*p),1.6*w*(band===0?0.5:0.7)*p]; };   /* (seen from afar at night the stand must read as a lit crowd: lifted) */
  const bands=[{pr:PR.low,sub:lo?3:6,k:1.5,cards:!lo},{pr:PR.up,sub:lo?4:8,k:1.05,cards:false}];
  const CR=crowdState({fight:ctx.fight||{on:false,x:0,z:0},gain:lo?0.50:0.72,gainC:lo?0.60:0.86,far:lo?80:96,flash:!!E.night,still:false});
  const crowdObjs=[]; let tris=0, glowOut=null;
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
  { const g=MS.geo(); cutGeo(g,gone,-1); root.add(new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,fog:true}))); }
  { const st=suiteTex(lo), M2=Mesher(); loft(M2,LV,segs,PR.suite,1,(t,r,Uu,o)=>{ o.u=Uu/48; o.v=t; o.r=o.g=o.b=0.95; }); const g=M2.geo(); cutGeo(g,gone,-1);
    root.add(new THREE.Mesh(g,softMap(new THREE.MeshBasicMaterial({map:st,vertexColors:true,side:THREE.DoubleSide})))); }
  { const bt=boardsTex(lo,E.year), MB=Mesher(), L0=LV(PR.wall[0]).len; loft(MB,LV,segs,[PR.wall[0],0.0,PR.wall[0],1.6],1,(t,r,Uu,o)=>{ o.u=Uu/23.5; o.v=t; o.r=o.g=o.b=1.1; }); const g=MB.geo(); cutGeo(g,gone,-1);
    root.add(new THREE.Mesh(g,softMap(new THREE.MeshBasicMaterial({map:bt,vertexColors:true,side:THREE.DoubleSide})))); }
  /* the lamps under the roof's edge: a glow every 24 m along the stand */
  if(E.night){ const gl=[], nL=Math.round(LV(PR.roof[2]).len*keepW/(lo?44:26)); for(let k=0;k<nL;k++){ const rf=keepAt-keepW/2+(k+0.5)/nL*keepW, i=Math.floor(rf*segs)%segs, L=LV(PR.roof[2]); const f=rf*segs-i; gl.push({x:L.X[i]+(L.X[i+1]-L.X[i])*f,y:PR.roof[3]-2.0,z:L.Z[i]+(L.Z[i+1]-L.Z[i])*f,s:(lo?16:12)*KH,r:1.0,g:0.92,b:0.76,k:0,a:0.9});
      /* package 11: the bank's own light: a wide glow, a six-pointed star, a beam of haze toward the track */ const bx=gl[gl.length-1], tx=cx-bx.x, ty=-bx.y, tz=cz-bx.z, tl=30/(Math.hypot(tx,ty,tz)||1); gl.push({x:bx.x,y:bx.y,z:bx.z,s:36*KH,r:0.74,g:0.81,b:1,k:0,a:0.35},{x:bx.x,y:bx.y,z:bx.z,s:16*KH,r:0.74,g:0.81,b:1,k:1,a:0.25},{x:bx.x,y:bx.y,z:bx.z,s:5*KH,ax:tx*tl,ay:ty*tl,az:tz*tl,r:0.74,g:0.81,b:1,k:2,a:3.2}); }
    glowOut=gl; }
  const frame=(dt,tw,cam,T,lap,len,num,RST,Li,done)=>{ CR.frame(dt,tw,T,lap,len,RST,Li,done); };
  return {frame:frame,crowd:crowdObjs,glows:glowOut};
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
