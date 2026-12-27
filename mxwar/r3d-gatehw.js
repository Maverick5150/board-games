/* MOTOCROSS WAR 3D - THE GATE ITSELF (the audit of the start, 2026-12-27: "the metal gate looks like a white picket plank", "a red banner as big as a house, torn into pixels").
   What stands at the line, per era: before 1980 an elastic band on two stakes (it leaps up and away at the drop); 1980 to 1994 a long wooden-and-steel board gate (it falls forward in one run); from 1995 the steel plate gate: one plate
   for each rider, a hinge pipe along the ground, a dull steel face with a dirty foot and a yellow lip, a low steel rail in front that catches it. Then the starter's box on a post at the left end (a lamp pair), the 30-second board on a stand at
   the right end (it turns edge-on for the last seconds and goes with the drop) and a sponsor banner that hangs only over the middle of the truss at a size the picture can hold (it was 44 m long on a 1024-pixel strip).
   Pure geometry, no random, nothing allocated per frame. The plates are the one InstancedMesh gateBuild() always had (the long beam is gone: one draw call less); the rest joins the steel mesh (parts) or is the board (one small mesh).
   gateHw(THREE, H, o) -> {kind, plates: {geo, tint(k)}, parts: [geometries for the steel mesh], bannerW, bannerH, bannerY, board: {mesh, tick(mode, rev, dropAgo)}, set(a, pads, slots, pad, gw)}
   H = {steelPart, xf, lampPart, lin} from r3d-world.js, o = {year, pad (m per slot), gw (m), span (m), slots}.  ES module (three.js r160). */
const PI=Math.PI;
export function gateKind(year){ year=+year||2025; return year<1980?"band":year<1995?"board":"plate"; }
export function gateHw(THREE,H,o){
  const kind=gateKind(o.year), pad=o.pad, gw=o.gw, span=o.span, lin=H.lin, parts=[], col=(h)=>lin(h);
  const box=(w,h,d,x,y,z,c,k)=>{ const g=H.steelPart(new THREE.BoxGeometry(w,h,d),c,k); return H.xf(g,x,y,z); };
  /* the plates: a vertex-coloured instanced piece, the hinge at its origin (x forward, z along the gate) */
  const pl=[], paintBox=(w,h,d,x,y,z,c)=>{ const g=new THREE.BoxGeometry(w,h,d).toNonIndexed(), n=g.attributes.position.count, a=new Float32Array(n*3), N=g.attributes.normal; for(let i=0;i<n;i++){ const sh=0.62+0.38*Math.max(0,N.getX(i)*-0.45+N.getY(i)*0.8+N.getZ(i)*0.1); a[i*3]=c[0]*sh; a[i*3+1]=c[1]*sh; a[i*3+2]=c[2]*sh; } g.setAttribute("color",new THREE.BufferAttribute(a,3)); g.translate(x,y,z); pl.push(g); };
  let bannerW=Math.min(span-0.6,11), tint=k=>1;
  if(kind==="plate"){
    const w=pad*0.92, steel=col("#8d929b"), lip=col("#d6a52e"), foot=col("#4b3d31"), pipe=col("#2d3037"), band=col("#5f646c");
    paintBox(0.04,0.40,w,0,0.255,0,steel); paintBox(0.075,0.05,w,0.012,0.47,0,lip); paintBox(0.046,0.075,w,0,0.08,0,foot); paintBox(0.044,0.028,w,0,0.30,0,band);
    paintBox(0.07,0.07,0.05,0.03,0.07,-w*0.46,pipe); paintBox(0.07,0.07,0.05,0.03,0.07,w*0.46,pipe);
    { const c=new THREE.CylinderGeometry(0.034,0.034,w,6).toNonIndexed(); c.rotateX(PI/2); c.translate(0,0.034,0); const n=c.attributes.position.count, a=new Float32Array(n*3); for(let i=0;i<n;i++){ a[i*3]=pipe[0]; a[i*3+1]=pipe[1]; a[i*3+2]=pipe[2]; } c.setAttribute("color",new THREE.BufferAttribute(a,3)); pl.push(c); }
    tint=k=>0.80+0.24*(((k*37+11)%13)/13);
    parts.push(box(0.2,0.07,gw+0.5,0.2,0.035,0,col("#3b3e46")), box(0.1,0.03,gw+0.5,0.33,0.015,0,col("#33363d")));   /* the rail in front (it catches the fallen plates) */
    for(let k=0;k<=o.slots;k+=Math.max(1,Math.round(3/pad))) parts.push(box(0.1,0.16,0.07,0.07,0.08,-gw/2+pad*k,col("#2a2d33")));   /* a bracket every few plates */
  } else if(kind==="board"){
    const w=pad*1.0, wood=col("#a99880"), top=col("#272525"), foot=col("#53473a");
    paintBox(0.05,0.48,w,0,0.28,0,wood); paintBox(0.056,0.07,w,0,0.50,0,top); paintBox(0.056,0.09,w,0,0.09,0,foot);
    { const c=new THREE.CylinderGeometry(0.04,0.04,w,6).toNonIndexed(); c.rotateX(PI/2); c.translate(0,0.04,0); const n=c.attributes.position.count, a=new Float32Array(n*3), q=col("#2d3037"); for(let i=0;i<n;i++){ a[i*3]=q[0]; a[i*3+1]=q[1]; a[i*3+2]=q[2]; } c.setAttribute("color",new THREE.BufferAttribute(a,3)); pl.push(c); }
    tint=k=>0.88+0.14*(((k*29+5)%11)/11);
    parts.push(box(0.14,0.06,gw+0.5,0.14,0.03,0,col("#4a3f35")));
  } else {   /* the elastic band: one run of black rubber with an orange pull-tape, two stakes at the ends */
    const rub=col("#1c1b1a"), tape=col("#d2652a");
    paintBox(0.03,0.045,pad*1.02,0,0.56,0,rub); paintBox(0.034,0.012,pad*1.02,0,0.5875,0,tape);
    tint=k=>1;
    for(const sd of [-1,1]) parts.push(box(0.1,0.9,0.1,0.02,0.45,sd*(gw/2+0.35),col("#6a5338")), box(0.2,0.05,0.14,0.02,0.03,sd*(gw/2+0.35),col("#4a3a28")));
  }
  /* the plates' geometry: merged by hand (position, normal, color) */
  let n=0; pl.forEach(g=>{ n+=g.attributes.position.count; }); const P=new Float32Array(n*3), Nn=new Float32Array(n*3), Cc=new Float32Array(n*3); let off=0;
  pl.forEach(g=>{ const c=g.attributes.position.count; P.set(g.attributes.position.array,off*3); Nn.set(g.attributes.normal.array,off*3); Cc.set(g.attributes.color.array,off*3); off+=c; });
  const geo=new THREE.BufferGeometry(); geo.setAttribute("position",new THREE.BufferAttribute(P,3)); geo.setAttribute("normal",new THREE.BufferAttribute(Nn,3)); geo.setAttribute("color",new THREE.BufferAttribute(Cc,3));
  /* the starter's box on a post at the left end: a grey case, a red and a green lamp */
  const sz=-(gw/2+1.5), sx=1.1;
  parts.push(box(0.09,1.2,0.09,sx,0.6,sz,col("#2a2d33")), box(0.38,0.26,0.16,sx,1.28,sz,col("#3a3e46")), box(0.12,0.08,0.02,sx-0.1,1.28,sz-0.1,col("#4a4e57")));
  parts.push(H.xf(H.lampPart(new THREE.BoxGeometry(0.07,0.07,0.04),[3.2,0.35,0.3]),sx-0.1,1.34,sz),H.xf(H.lampPart(new THREE.BoxGeometry(0.07,0.07,0.04),[0.3,2.4,0.5]),sx-0.1,1.22,sz));
  /* the 30-second board: a stand with a yellow board, black figures (a canvas of its own: 128 x 96) */
  const bx=3.1, bz=gw/2+1.4, bd=new THREE.Group();
  { const c=document.createElement("canvas"); c.width=128; c.height=96; const x=c.getContext("2d"); x.fillStyle="#e8b923"; x.fillRect(0,0,128,96); x.fillStyle="#1a1a1a"; x.fillRect(0,0,128,5); x.fillRect(0,91,128,5); x.fillRect(0,0,5,96); x.fillRect(123,0,5,96);
    x.font="700 62px Arial,Helvetica,sans-serif"; x.textAlign="center"; x.textBaseline="middle"; x.fillText("30",64,43); x.font="700 13px Arial,Helvetica,sans-serif"; x.fillText("SECONDS",64,80);
    const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=2;
    const bm=new THREE.Mesh(new THREE.PlaneGeometry(0.9,0.68),new THREE.MeshBasicMaterial({map:t,side:THREE.DoubleSide})); bm.position.set(0,1.95,0); bd.add(bm);
    const pole=new THREE.Mesh(new THREE.CylinderGeometry(0.025,0.03,2.3,5),new THREE.MeshLambertMaterial({color:0x2a2d33})); pole.position.set(0,1.15,0); bd.add(pole); }
  bd.position.set(bx,0,bz); bd.rotation.y=-PI/2;   /* the board's face (+z of the plane) looks back along -x: at the riders */
  const bm0=bd.children[0]; let yaw=0, shown=true;
  const board={mesh:bd, tick(mode,rev,dropAgo){   /* face on until the revs start, then edge-on; gone a moment after the drop */
    const vis=mode==="gate"||dropAgo<0.3; if(vis!==shown){ shown=vis; bd.visible=vis; } if(!vis) return;
    const tgt=(rev||mode!=="gate")?PI/2:0; yaw+=(tgt-yaw)*0.08; bm0.rotation.y=yaw; } };
  /* the drop: plates fall forward (a = 0 up .. 1 down); the band leaps up and away */
  function set(a,pads,slots,padW,gwid){
    const M=new THREE.Matrix4(), Q=new THREE.Quaternion(), E=new THREE.Euler(), V=new THREE.Vector3(), S=new THREE.Vector3(1,1,1);
    for(let k=0;k<slots;k++){
      if(kind==="band"){ const j=(((k*13)%7)/7-0.5)*0.4; E.set(0,0,-a*(1.2+j)); Q.setFromEuler(E); V.set(0.02+a*1.1,a*1.0,-gwid/2+padW*(k+0.5)+j*a*0.3); }
      else { const lag=kind==="board"?0:(((k*7)%5)/5)*0.05; E.set(0,0,-Math.min(1,a+lag*a)*PI*0.47); Q.setFromEuler(E); V.set(0.05,0,-gwid/2+padW*(k+0.5)); }
      M.compose(V,Q,S); pads.setMatrixAt(k,M); }
    pads.instanceMatrix.needsUpdate=true; }
  return {kind, plates:{geo,tint}, parts, bannerW, bannerH:bannerW*0.094, bannerY:5.2, board, set};
}
