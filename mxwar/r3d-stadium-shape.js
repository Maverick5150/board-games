/* MOTOCROSS WAR 3D - THE SHAPE OF A BOWL (the stadiums' kinds, r3d-stadium-kinds.js): the profile of the stands for one, two or three tiers and a bigger or smaller building, the cut that opens an end or leaves one grandstand,
   the seats' colour. Pure functions on numbers and on the geometry r3d-stadium-bowl.js already made: no new draw call, nothing per frame.
   profileOf(kind) -> {PR, bands, PROF, mid, cross, top}: PR = the profile table [distance out of the footprint, height, distance, height] of every strip (the default kind gives back the old table exactly)
   cutGeo(geo, gone, yMin) / cutRows(geo, gone, bandMin): the same geometry without the triangles in the open stretch (gone(rf) -> true); seatTint(mesh, kind): the empty seats take the building's colours */
export function profileOf(kind){
  const ks=kind.ks||1, kh=kind.kh||1, tiers=kind.tiers||3;
  const d=v=>1.0+(v-1.0)*ks, y=v=>2.5+(v-2.5)*kh, S=a=>[d(a[0]),y(a[1]),d(a[2]),y(a[3])];
  const PR={apron:[-0.05,1.4,1.0,2.5]};
  let bands, top, mid=tiers>=3, cross=tiers>=2;
  if(tiers>=3){
    Object.assign(PR,{low1:S([1.0,2.5,14.0,9.5]),aisle:S([14.0,9.5,15.6,9.5]),rail:S([15.6,9.5,15.6,10.4]),low2:S([15.6,10.4,30.0,18.0]),conc:S([30.0,18.0,31.0,18.0]),rib1:S([31.0,18.0,31.0,19.5]),suite:S([31.0,19.5,31.0,23.5]),trim:S([31.0,23.5,31.0,24.0]),under:S([31.0,24.0,36.0,25.5]),up:S([36.0,25.5,64.0,44.0])});
    top=PR.up; bands=[PR.low1,PR.low2,PR.up];
  } else if(tiers===2){
    Object.assign(PR,{low1:S([1.0,2.5,14.0,9.5]),aisle:S([14.0,9.5,15.6,9.5]),rail:S([15.6,9.5,15.6,10.4]),low2:S([15.6,10.4,46.0,33.0])});
    top=PR.low2; bands=[PR.low1,PR.low2];
  } else {
    Object.assign(PR,{low1:S([1.0,2.5,24.0,16.0]),low2:S([24.0,16.0,46.0,31.0])});
    top=PR.low2; bands=[PR.low1,PR.low2];
  }
  const dT=top[2], yT=top[3];
  Object.assign(PR,{rim:[dT,yT,dT,yT+3.0],cap:[dT,yT+3.0,dT,yT+4.5],roof:[dT,yT+4.5,dT-3.0,yT+5.7],back:[dT,yT,dT+8.0,0.0]});
  const PROF=[[PR.apron[0],PR.apron[1]],[PR.low1[0],PR.low1[1]],[PR.low1[2],PR.low1[3]]];
  if(cross) PROF.push([PR.aisle[2],PR.aisle[3]],[PR.rail[2],PR.rail[3]]);
  PROF.push([PR.low2[0],PR.low2[1]],[PR.low2[2],PR.low2[3]]);
  if(mid) PROF.push([PR.conc[2],PR.conc[3]],[PR.under[0],PR.under[1]],[PR.under[2],PR.under[3]],[PR.up[0],PR.up[1]],[PR.up[2],PR.up[3]]);
  PROF.push([PR.roof[0],PR.roof[1]]);
  return {PR:PR,bands:bands,PROF:PROF,mid:mid,cross:cross,top:top};
}
/* the same geometry without the triangles that lie wholly in the open stretch (gone(rf) -> bool) and above yMin (aRing = where round the bowl, 0..1) */
function filterTris(geo,keep){
  const I=geo.index.array, out=[]; for(let t=0;t<I.length;t+=3) if(keep(I[t],I[t+1],I[t+2])) out.push(I[t],I[t+1],I[t+2]);
  geo.setIndex(out); return geo;
}
export function cutGeo(geo,gone,yMin){
  const R=geo.attributes.aRing, P=geo.attributes.position; if(!R||!geo.index) return geo;
  return filterTris(geo,(a,b,c)=>!(gone(R.getX(a))&&gone(R.getX(b))&&gone(R.getX(c))&&(P.getY(a)>yMin||P.getY(b)>yMin||P.getY(c)>yMin)));   /* (a strip that reaches up from the ground, like the back wall, goes with what is above it) */
}
export function cutRows(geo,gone,bandMin){
  const R=geo.attributes.aRing, B=geo.attributes.aRow; if(!R||!B||!geo.index) return geo;
  return filterTris(geo,(a,b,c)=>!(gone(R.getX(a))&&gone(R.getX(b))&&gone(R.getX(c))&&B.getY(a)>=bandMin-0.01));
}
/* the empty seats' colour: the crowd rows' step is a dark blue-grey; here it takes the building's seat colours, one for each tier (linear light, about a twentieth of the colour's own strength: a dark seat in the gaps between people) */
export function seatTint(mesh,kind,lin){
  const m=mesh&&mesh.material; if(!m||!m.fragmentShader) return;
  /* package 11: an empty seat is #1a1c22 (the lowest tier) to #23262e (the highest) whatever the building's own colour is; the building's seat colour is only a hint (15 %) */
  const N=["#1a1c22","#1f2228","#23262e"].map(h=>lin(h)), hint=kind&&kind.seat?kind.seat:null;
  const c=N.map((n,i)=>{ if(!hint) return n; const v=lin(hint[i]), l=Math.max(0.0001,0.2126*v[0]+0.7152*v[1]+0.0722*v[2]), ln=0.2126*n[0]+0.7152*n[1]+0.0722*n[2], k=ln/l; return [0,1,2].map(j=>n[j]*0.85+Math.min(0.06,v[j]*k)*0.15); });
  const f=a=>"vec3("+a.map(q=>q.toFixed(4)).join(",")+")";
  m.fragmentShader=m.fragmentShader.replace("vec3 base=vec3(0.012,0.013,0.020)+vec3(0.010,0.012,0.022)*","vec3 sw=band<0.5?"+f(c[0])+":(band<1.5?"+f(c[1])+":"+f(c[2])+"); vec3 base=sw+sw*0.5*");
  m.needsUpdate=true;
}
