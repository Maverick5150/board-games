/* MOTOCROSS WAR 3D - THE CULTURE OF THE STADIUMS (number 29): what makes a real stadium itself, drawn as ONE small unlit mesh into the stadium's root (r3d-stadium-bowl.js calls culture() at the end of stadium(); nothing else
   changes). Only what is published (sources: n29/places-sources.md, two sources each):
     Salt Lake City 2020 (Rice-Eccles Stadium): the last seven rounds of the 2020 season were run there in three weeks with nobody in the stands (the state allowed 900 people in all, riders and crews) -> empty seats and no crowd noise;
     Los Angeles Memorial Coliseum: the peristyle at the east end, a centre arch with arches either side and 24 columns, the Olympic cauldron above it (it stands for the wall of arches over the end of the bowl);
     San Diego's PETCO Park: the Western Metal Supply Co. building (1909, four storeys of brick) in the left-field corner.
   Our own plain shapes, no logo. The cost: a few hundred triangles (the stands of an empty house are cheaper than the people they replace); one extra draw call, none per frame.
   culture(THREE, root, E) with E = {look, ring (pts: x, z, nx, nz = outward), cx, cz, segs, lo, crowd (the crowd's meshes), PR (the bowl's profile)} -> {kind, tris} | null. */
const PI=Math.PI, TAU=PI*2;
export function cultureKind(look){ const v=((look&&look.venue)||"")+" "+((look&&look.city)||""), y=(look&&look.year)|0;
  if(/rice-eccles|rice eccles/i.test(v)&&y===2020) return "slc2020"; if(/los angeles memorial coliseum/i.test(v)) return "coliseum"; if(/petco/i.test(v)) return "petco"; return null; }
export function culture(THREE,root,E){
  const kind=cultureKind(E.look); if(typeof window!=="undefined") window.__mxEmpty=kind==="slc2020"; if(!kind) return null;
  const P=[], C=[], nrm=(a,b,c)=>{ const ux=b[0]-a[0], uy=b[1]-a[1], uz=b[2]-a[2], vx=c[0]-a[0], vy=c[1]-a[1], vz=c[2]-a[2], x=uy*vz-uz*vy, y=uz*vx-ux*vz, z=ux*vy-uy*vx, l=Math.hypot(x,y,z)||1; return [x/l,y/l,z/l]; };
  const shade=(n)=>0.62+0.38*Math.max(0,n[1]*0.55+n[0]*0.45+n[2]*0.3);   /* a fixed soft light from above and one side: the faces of a box differ, nothing is lit per pixel */
  const tri=(a,b,c,col,k)=>{ const s=(k||1)*shade(nrm(a,b,c)); for(const p of [a,b,c]){ P.push(p[0],p[1],p[2]); C.push(col[0]*s,col[1]*s,col[2]*s); } };
  const quad=(a,b,c,d,col,k)=>{ tri(a,b,c,col,k); tri(a,c,d,col,k); };
  const hex=h=>[parseInt(h.slice(1,3),16)/255,parseInt(h.slice(3,5),16)/255,parseInt(h.slice(5,7),16)/255].map(v=>Math.pow(v,2.2));
  const ring=E.ring, n=ring.n||ring.pts.length, at=(i,d,a,y)=>{ const p=ring.pts[((i%n)+n)%n], tx=-p.nz, tz=p.nx; return [p.x+p.nx*d+tx*a,y,p.z+p.nz*d+tz*a]; };
  const box=(i,d,a,y,w,h,t,col,k)=>{ /* a box on the level curve: w along, t deep (outward), h high */ const A=[at(i,d-t/2,a-w/2,y),at(i,d-t/2,a+w/2,y),at(i,d+t/2,a+w/2,y),at(i,d+t/2,a-w/2,y)], B=A.map(q=>[q[0],q[1]+h,q[2]]);
    quad(B[0],B[1],B[2],B[3],col,k); for(let j=0;j<4;j++){ const j2=(j+1)%4; quad(A[j],A[j2],B[j2],B[j],col,k); } };
  if(kind==="slc2020"){
    /* the stands with nobody in them: the crowd's meshes are hidden, the seats are plain rows (a dark seat, a lighter step) on the same three slopes */
    for(const o of E.crowd||[]) o.visible=false;
    const seat=hex("#6e1c28"), step=hex("#8f3140"), aisle=hex("#8a7a78"), PR=E.PR, bands=[[PR.low1,E.lo?5:9],[PR.low2,E.lo?5:9],[PR.up,E.lo?6:12]].filter(b=>b[0]), N=Math.min(n,E.segs||n);   /* (a bowl without an upper deck has two bands) */
    for(const [pr,rows] of bands) for(let r=0;r<rows;r++){ const t0=r/rows, t1=(r+0.62)/rows, t2=(r+1)/rows, pt=t=>[pr[0]+(pr[2]-pr[0])*t,pr[1]+(pr[3]-pr[1])*t];
      for(let i=0;i<N;i++){ const col=(i%16===0)?aisle:seat, a=pt(t0), b=pt(t1), c=pt(t2); quad(at(i,a[0],0,a[1]),at(i+1,a[0],0,a[1]),at(i+1,b[0],0,b[1]),at(i,b[0],0,b[1]),col,1.15); quad(at(i,b[0],0,b[1]),at(i+1,b[0],0,b[1]),at(i+1,c[0],0,c[1]),at(i,c[0],0,c[1]),i%16===0?aisle:step,1.0); } }
  } else if(kind==="coliseum"){
    /* the peristyle: a row of 24 pale columns with a tall centre arch and an arch between each pair, an entablature, the cauldron above; over the rim at one end of the bowl */
    const i0=0, d=65.5, y0=44, stone=hex("#cfc4a8"), dark=hex("#171a22"), W=104, nc=24, gap=W/(nc-1), H=17;
    box(i0,d+1.2,0,y0,W+8,H+3.2,1.2,stone,0.92);   /* the wall behind: the entablature and the arches are cut into it */
    for(let c=0;c<nc;c++){ const a=-W/2+c*gap; box(i0,d-0.6,a,y0,1.7,H,1.7,stone,1.0); box(i0,d-0.6,a,y0,2.3,0.8,2.3,stone,1.05); }
    for(let c=0;c<nc-1;c++){ const a0=-W/2+c*gap+1.05, a1=-W/2+(c+1)*gap-1.05, big=c===Math.floor((nc-1)/2), r=(a1-a0)/2, am=(a0+a1)/2, hh=big?H*0.86:H*0.7, seg=big?9:6;   /* (the arch opening: the dark of the passage behind) */
      const base=y0+0.2, top=base+hh-r; quad(at(i0,d-0.2,a0,base),at(i0,d-0.2,a1,base),at(i0,d-0.2,a1,top),at(i0,d-0.2,a0,top),dark,1);
      for(let s=0;s<seg;s++){ const t0=PI*s/seg, t1=PI*(s+1)/seg; tri(at(i0,d-0.2,am,top),at(i0,d-0.2,am+Math.cos(t0)*-r,top+Math.sin(t0)*r),at(i0,d-0.2,am+Math.cos(t1)*-r,top+Math.sin(t1)*r),dark,1); } }
    box(i0,d-0.2,0,y0+H,W+2,1.6,2.4,stone,1.05); box(i0,d-0.2,0,y0+H+1.6,W+2,0.5,2.7,stone,0.9);   /* the entablature and its cornice */
    box(i0,d-0.2,0,y0+H+2.1,3.4,2.2,3.4,stone,1.0); { const f=hex("#ff9a3a"); tri(at(i0,d-0.2,-1.0,y0+H+4.3),at(i0,d-0.2,1.0,y0+H+4.3),at(i0,d-0.2,0,y0+H+7.4),f,2.4); tri(at(i0,d-0.2,0,y0+H+4.3),at(i0,d-0.2,0,y0+H+4.3),at(i0,d-0.2,0,y0+H+4.3),f,1); }   /* (the cauldron and its flame) */
  } else if(kind==="petco"){
    /* the Western Metal Supply Co. building: red brick, four storeys, rows of tall windows, a plain cornice; in the corner of the bowl, its face to the floor */
    const i0=Math.round(n*0.125), d=44, y0=27, brick=hex("#8f4b37"), trim=hex("#c9b99a"), glass=hex("#25201c"), lit=hex("#d9a95a"), Wd=38, Dp=18, Hh=19, rows=4, cols=9;
    box(i0,d,0,y0,Wd,Hh,Dp,brick,1.0); box(i0,d,0,y0+Hh,Wd+1.4,1.2,Dp+1.4,trim,1.05); box(i0,d,0,y0,Wd+0.6,1.4,Dp+0.6,trim,0.95);
    for(let r=0;r<rows;r++) for(let c=0;c<cols;c++){ const a=-Wd/2+2.4+c*(Wd-4.8)/(cols-1), yy=y0+2.2+r*4.2, k=((r*7+c*3)%5===0)?lit:glass; quad(at(i0,d-Dp/2-0.1,a-0.9,yy),at(i0,d-Dp/2-0.1,a+0.9,yy),at(i0,d-Dp/2-0.1,a+0.9,yy+2.6),at(i0,d-Dp/2-0.1,a-0.9,yy+2.6),k,1.0); }
  }
  const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(P,3)); g.setAttribute("color",new THREE.Float32BufferAttribute(C,3));
  const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,fog:true})); m.name="mx-culture-"+kind; m.frustumCulled=false; root.add(m); return {kind:kind,tris:P.length/9};
}
