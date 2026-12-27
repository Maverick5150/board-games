/* MOTOCROSS WAR 3D - THE MARKS OF THE START (the audit of the start, 2026-12-27: "the start straight is pale straw with long straight stripes like wooden planks; it must be groomed soil of the track's colour,
   with short ruts in front of each gate place and a mess of tyre marks after them").
   One transparent sheet over the first 34 m of the start path, drawn once into a canvas when the gate is built (seeded by the place, no Math.random): in front of every gate place the short deep rut of a rear tyre that spun
   (dark, wet at the bottom, a pale lip of thrown dirt on both sides, the knobs of the tread across it), then the rolling lines of the field as it fans out toward the first turn, crossing, doubled and faint, a few dabs of kicked
   crumbs. It is lit like the ground (Lambert), lies 3 cm over it and costs one draw call and 1 MB.
   startMarks(THREE, C, Co, o) -> THREE.Mesh | null     o = {x, y, z, th (the gate's frame), slots, pad, gw, lo (the Fire TV tier: half the canvas)}; the mesh is in the gate group's frame (x along the track, z across). ES module (three.js r160). */
const PI=Math.PI;
function rngf(seed){ let t=seed>>>0; return ()=>{ t=(t+0x6D2B79F5)>>>0; let x=Math.imul(t^(t>>>15),t|1); x^=x+Math.imul(x^(x>>>7),x|61); return ((x^(x>>>14))>>>0)/4294967296; }; }
export function startMarks(THREE,C,Co,o){
  if(!(C&&C.S&&C.S.n)) return null;
  const g0=C.gateAt||2, d0=Math.max(0,g0-3.5), LEN=34, d1=Math.min(C.S.n*C.S.ds-0.5,g0+LEN-3.5); if(d1-d0<12) return null;
  const f0=Co.startFrame(C,g0,{}), hw=f0.hw||8, len=d1-d0, W=o.lo?512:1024, H=o.lo?512:1024, sx=W/(2*hw), sy=H/len, R=rngf((Math.round(C.L*10)*131+o.slots*17)>>>0);
  const cv=document.createElement("canvas"); cv.width=W; cv.height=H; const x=cv.getContext("2d");
  const X=lat=>(lat/hw+1)/2*W, Y=d=>(d-d0)*sy, gl=g0-d0;   /* the gate's own row in canvas metres from d0 */
  /* which way the field fans out: toward the inside of the first turn */
  const fa=Co.startFrame(C,g0+4,{}), fb=Co.startFrame(C,Math.min(C.S.n*C.S.ds-1,g0+LEN+30),{}); let dth=fb.th-fa.th; while(dth>PI) dth-=2*PI; while(dth<-PI) dth+=2*PI; const way=dth>=0?1:-1, bend=Math.min(1,Math.abs(dth)/0.6);
  const lat=k=>-o.gw/2+o.pad*(k+0.5);
  x.lineCap="round"; x.lineJoin="round";
  const line=(pts,wm,style,dash)=>{ x.beginPath(); pts.forEach((p,i)=>i?x.lineTo(X(p[0]),Y(p[1])):x.moveTo(X(p[0]),Y(p[1]))); x.lineWidth=Math.max(1,wm*sx); x.strokeStyle=style; x.setLineDash(dash||[]); x.stroke(); };
  /* the rolling lines of the field: from every place toward the turn, wandering, crossing; the older (farther) the fainter */
  for(let k=0;k<o.slots;k++){
    const l0=lat(k), drift=way*(0.8+R()*5.5+bend*4), wob=0.05+R()*0.12, ph=R()*6.28; for(let r=0;r<(R()<0.55?2:1);r++){
      const pts=[]; const dr=drift*(r?0.45:1)*(0.7+R()*0.6), st=g0-1.0+R()*0.8;
      for(let d=st;d<=d1;d+=1.2){ const u=(d-g0)/Math.max(8,d1-g0), lt=l0+dr*u*u*1.6+Math.sin(d*0.55+ph)*wob*u; pts.push([Math.max(-hw+0.4,Math.min(hw-0.4,lt)),d]); }
      line(pts,0.30,"rgba(120,92,64,0.10)"); line(pts,0.15,"rgba(46,32,22,"+(0.20+R()*0.14).toFixed(2)+")"); line(pts,0.11,"rgba(26,18,12,0.16)",[0.035*sy,0.055*sy]); }
  }
  /* the spin ruts in front of every place: a pale lip, the dark trench, its knobs across, ending in a smear where the bike hooked up */
  for(let k=0;k<o.slots;k++){
    const l0=lat(k)+(R()-0.5)*0.12, spin=2.6+R()*5.8, wob=0.04+R()*0.1, ph=R()*6.28, pts=[], pts2=[], st=g0-1.5+R()*0.2, en=g0+spin;
    for(let d=st;d<=en+0.01;d+=0.4){ const u=(d-st)/(en-st); const lt=l0+Math.sin(d*1.3+ph)*wob*(0.3+u)+way*u*u*0.5*bend; pts.push([lt,d]); pts2.push([lt+0.012,d]); }
    line(pts,0.46,"rgba(150,116,82,0.22)"); line(pts,0.30,"rgba(132,100,70,0.34)"); line(pts,0.19,"rgba(30,20,13,0.82)"); line(pts,0.09,"rgba(14,9,6,0.55)");
    line(pts2,0.17,"rgba(70,52,36,0.5)",[0.025*sy,0.04*sy]);   /* the tread's knobs */
    const e=pts[pts.length-1]; x.fillStyle="rgba(26,18,12,0.45)"; x.beginPath(); x.ellipse(X(e[0]),Y(e[1]),0.14*sx,0.35*sy,0,0,PI*2); x.fill();
    /* the front wheel's single line ahead of the bar, light and narrow */
    line([[l0,g0+0.1],[l0+(R()-0.5)*0.1,g0+1.2+R()*2]],0.08,"rgba(40,28,19,0.22)");
    /* the dirt thrown back by the spinning tyre: crumbs behind the rut's start */
    for(let i=0;i<14;i++){ const px=l0+(R()-0.5)*0.9, pd=st-0.1-R()*1.8; x.fillStyle=R()<0.5?"rgba(160,124,88,0.5)":"rgba(40,28,19,0.5)"; x.beginPath(); x.arc(X(px),Y(pd),(0.012+R()*0.03)*sx,0,PI*2); x.fill(); }
  }
  /* kicked crumbs along the rest, a few clods with a dark side */
  for(let i=0;i<260;i++){ const px=(R()*2-1)*(hw-0.6), pd=g0+R()*(d1-g0), a=(0.12+R()*0.34)*(1-Math.max(0,pd-g0-4)/(d1-g0)); x.fillStyle=R()<0.55?"rgba(150,115,82,"+a.toFixed(2)+")":"rgba(30,21,14,"+a.toFixed(2)+")"; x.beginPath(); x.ellipse(X(px),Y(pd),(0.012+R()*0.04)*sx,(0.012+R()*0.04)*sy,R()*3,0,PI*2); x.fill(); }
  /* nothing at the edges and fading with the distance from the gate (a mask over the whole sheet) */
  x.globalCompositeOperation="destination-in"; x.setLineDash([]);
  { const gr=x.createLinearGradient(0,0,0,H); gr.addColorStop(0,"rgba(0,0,0,0.9)"); gr.addColorStop(Math.min(1,(gl+10)/len),"rgba(0,0,0,0.9)"); gr.addColorStop(1,"rgba(0,0,0,0)"); x.fillStyle=gr; x.fillRect(0,0,W,H); }
  x.globalCompositeOperation="destination-in"; { const gr=x.createLinearGradient(0,0,W,0); gr.addColorStop(0,"rgba(0,0,0,0)"); gr.addColorStop(0.07,"rgba(0,0,0,1)"); gr.addColorStop(0.93,"rgba(0,0,0,1)"); gr.addColorStop(1,"rgba(0,0,0,0)"); x.fillStyle=gr; x.fillRect(0,0,W,H); }
  const t=new THREE.CanvasTexture(cv); t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=4; t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;
  /* the sheet: rows of the start path every metre, in the gate group's frame */
  const nr=Math.max(2,Math.round(len)+1), nc=13, P=[], U=[], I=[], th=f0.th, cs=Math.cos(th), sn=Math.sin(th), fr={};
  for(let r=0;r<nr;r++){ const d=d0+len*r/(nr-1); Co.startFrame(C,d,fr); const nx=-Math.sin(fr.th), nz=Math.cos(fr.th);
    for(let c=0;c<nc;c++){ const u=c/(nc-1)*2-1, wx=fr.x+nx*u*hw-f0.x, wz=fr.z+nz*u*hw-f0.z; P.push(wx*cs+wz*sn,(fr.y||0)-(f0.y||0)+0.03,-wx*sn+wz*cs); U.push((u+1)/2,1-r/(nr-1)); } }
  for(let r=0;r<nr-1;r++) for(let c=0;c<nc-1;c++){ const a=r*nc+c, b=a+1, d=a+nc, e=d+1; I.push(a,b,d,b,e,d); }
  const geo=new THREE.BufferGeometry(); geo.setAttribute("position",new THREE.Float32BufferAttribute(P,3)); geo.setAttribute("uv",new THREE.Float32BufferAttribute(U,2)); geo.setIndex(I); geo.computeVertexNormals();
  const m=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({map:t,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-6})); m.receiveShadow=true; m.renderOrder=2; m.frustumCulled=false;
  return m;
}
