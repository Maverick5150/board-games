/* MOTOCROSS WAR 3D - THE ROOFS OF THE STADIUMS (the stadiums' kinds, r3d-stadium-kinds.js): what a fan sees when the camera looks up. One lofted mesh over the bowl, one picture drawn in code per kind of roof
   (an air-held fabric dome with its cables, the ribs of the Kingdome's concrete shell, the steel and skylights of the Astrodome and the Superdome, cable-held triangles, a sliding roof with its trusses, eight petals,
   glass and foil, the ring roof of Texas Stadium with the sky in its hole, the canopy over two sides of a modern bowl) lit from below by the floodlight banks that hang from it.
   One draw call, 1.5k to 3k triangles, nothing per frame. ES module on three.js r160 (vendored at ui/vendor). Original art only.
   buildRoof(THREE, kind, E) with E = {ring, LV, segs, cx, cz, rimD, rimY, lo, pool (rf, len) -> 0..1.25, lin, util: {canvas, tex}} -> {mesh, lamps: [{x, y, z, rf}], apex} | null */
const TAU=Math.PI*2;
function rngf(seed){ let t=seed>>>0; return ()=>{ t=(t+0x6D2B79F5)>>>0; let x=Math.imul(t^(t>>>15),t|1); x^=x+Math.imul(x^(x>>>7),x|61); return ((x^(x>>>14))>>>0)/4294967296; }; }
/* the picture of a roof as seen from below: x runs round (it repeats), y from the rim (top) to the middle (bottom) */
function paintRoof(kind,util,lo){
  const W=lo&&kind!=="slide"?256:512, H=W, c=util.canvas(W,H),   /* (package 11, review 5: a sliding roof's trusses are laid once over the whole floor: at 256 px on the TV they were soft grey bars) */
    x=c.getContext("2d"), R=rngf(kind.charCodeAt(0)*31+kind.length);
  const fill=(col)=>{ x.fillStyle=col; x.fillRect(0,0,W,H); };
  const line=(x0,y0,x1,y1,col,w,a)=>{ x.globalAlpha=a==null?1:a; x.strokeStyle=col; x.lineWidth=w; x.beginPath(); x.moveTo(x0,y0); x.lineTo(x1,y1); x.stroke(); x.globalAlpha=1; };
  if(kind==="air"){   /* an air-held dome: a pale grey fabric, lit through from inside, a net of cables and long soft folds */
    fill("#9a9ca2"); const g=x.createLinearGradient(0,0,0,H); g.addColorStop(0,"rgba(30,32,40,0.55)"); g.addColorStop(0.5,"rgba(255,250,240,0.10)"); g.addColorStop(1,"rgba(255,246,230,0.18)"); x.fillStyle=g; x.fillRect(0,0,W,H);
    for(let i=0;i<64;i++){ x.fillStyle="rgba("+(R()<0.5?"60,62,70":"255,255,255")+","+(0.03+R()*0.06)+")"; x.fillRect(R()*W,0,4+R()*24,H); }
    for(let i=0;i<=16;i++) line(i*W/16,0,i*W/16,H,"#3a3c44",2,0.55); for(let j=1;j<8;j++) line(0,j*H/8,W,j*H/8,"#3a3c44",1.5,0.4); }
  else if(kind==="rib"){   /* the Kingdome: a shell of concrete with its ribs (every one a pale edge and a dark flank), the slabs between them stained */
    fill("#6a6a70"); for(let i=0;i<10;i++) for(let j=0;j<8;j++){ x.fillStyle="rgba("+(R()<0.5?"0,0,0":"150,148,142")+","+(0.04+R()*0.14)+")"; x.fillRect(i*W/10+4,j*H/8+3,W/10-8,H/8-6); }
    for(let i=0;i<10;i++){ const x0=i*W/10; x.fillStyle="#222226"; x.fillRect(x0-8,0,16,H); x.fillStyle="#9a9aa0"; x.fillRect(x0-1,0,3,H); }
    for(let j=0;j<=4;j++) line(0,j*H/4,W,j*H/4,"#18181c",5,0.8); for(let i=0;i<400;i++){ x.fillStyle="rgba(10,10,12,"+(0.05+R()*0.1)+")"; x.fillRect(R()*W,R()*H,1,10+R()*40); } }
  else if(kind==="truss"){   /* steel and skylights: a diamond grid of translucent panes (the old brown glare-proof ones), a dark girder between every row */
    fill("#16181f"); const n=lo?12:16; for(let i=0;i<n;i++) for(let j=0;j<n;j++){ const x0=i*W/n, y0=j*H/n, k=0.5+R()*0.5; x.fillStyle="rgba("+Math.round(96*k+30)+","+Math.round(78*k+24)+","+Math.round(50*k+16)+",0.9)"; x.fillRect(x0+3,y0+3,W/n-6,H/n-6); }
    for(let i=0;i<=n;i++){ line(i*W/n,0,i*W/n,H,"#08090c",4); line(0,i*H/n,W,i*H/n,"#08090c",4); } for(let i=0;i<n;i++){ line(i*W/n,0,(i+1)*W/n,H,"#0c0d10",2,0.5); line((i+1)*W/n,0,i*W/n,H,"#0c0d10",2,0.5); } }
  else if(kind==="cable"){   /* cable-held panels: triangles of pale fabric between dark cables */
    fill("#74767c"); const n=8; for(let i=0;i<n;i++){ const x0=i*W/n; x.fillStyle="rgba(255,252,246,"+(0.05+0.07*(i%2))+")"; x.beginPath(); x.moveTo(x0,0); x.lineTo(x0+W/n,0); x.lineTo(x0+W/n/2,H); x.closePath(); x.fill(); line(x0,0,x0+W/n/2,H,"#2a2c32",3); line(x0+W/n,0,x0+W/n/2,H,"#2a2c32",3); }
    for(let j=1;j<6;j++) line(0,j*H/6,W,j*H/6,"#2a2c32",1.5,0.7); }
  else if(kind==="slide"){   /* a sliding roof, shut: parallel trusses with their cross braces, a dark seam down the middle where the two halves meet; the picture is laid flat over the floor */
    /* (package 11, review 4: the panels darker and the trusses' lit chords and braces wider and brighter: under the look's air the steel had gone to ghosts on a flat veil) */
    fill("#171920"); const n=lo?10:14; for(let i=0;i<=n;i++){ line(i*W/n,0,i*W/n,H,"#08090c",6); line(i*W/n-3,0,i*W/n-3,H,lo?"#767c8c":"#50545e",lo?3.0:1.6,0.9); }   /* (on PC the bloom lifts them: review 4 found the lattice there too bright already) */
    for(let i=0;i<n;i++) for(let j=0;j<10;j++){ line(i*W/n,j*H/10,(i+1)*W/n,(j+1)*H/10,lo?"#4a4e58":"#33363f",lo?2.2:1.4,0.85); line((i+1)*W/n,j*H/10,i*W/n,(j+1)*H/10,lo?"#4a4e58":"#33363f",lo?2.2:1.4,0.85); }
    for(let j=0;j<=10;j++) line(0,j*H/10,W,j*H/10,"#0a0b0f",2.5,0.8); x.fillStyle="#6a6e7a"; for(let i=0;i<n;i++) for(let j=0;j<10;j++){ x.globalAlpha=0.35; x.fillRect(i*W/n+W/n*0.25,j*H/10+4,W/n*0.5,3); x.globalAlpha=1; } }
  else if(kind==="petal"){   /* eight petals of foil, their seams, a lit ring where they meet */
    fill("#3a3e48"); for(let i=0;i<8;i++){ const x0=i*W/8; const g=x.createLinearGradient(x0,0,x0+W/8,0); g.addColorStop(0,"rgba(255,255,255,0.10)"); g.addColorStop(0.5,"rgba(0,0,0,0.12)"); g.addColorStop(1,"rgba(255,255,255,0.10)"); x.fillStyle=g; x.fillRect(x0,0,W/8,H); line(x0,0,x0,H,"#14161c",5); line(x0+W/16,0,x0+W/16,H,"#5a5e6a",1,0.6); }
    for(let j=1;j<10;j++) line(0,j*H/10,W,j*H/10,"#20232b",1.5,0.7); x.fillStyle="#0a0b10"; x.fillRect(0,H-26,W,26); }
  else if(kind==="glass"){   /* glass and foil panes in a slanted steel frame: dark, with a faint blue of the sky and the orange of the city in them */
    fill("#1c2230"); const g=x.createLinearGradient(0,0,W,H); g.addColorStop(0,"rgba(60,90,150,0.35)"); g.addColorStop(1,"rgba(150,100,70,0.25)"); x.fillStyle=g; x.fillRect(0,0,W,H);
    const n=lo?8:12; for(let i=0;i<=n;i++){ line(i*W/n,0,i*W/n,H,"#07080c",5); line(0,i*H/n,W,i*H/n,"#07080c",5); line(i*W/n+3,0,i*W/n+3,H,"#6a7488",1,0.5); }
    for(let i=0;i<n*n;i++){ x.fillStyle="rgba("+(R()<0.5?"210,230,255":"255,200,150")+","+(0.03+R()*0.07)+")"; x.fillRect(R()*W,R()*H,W/n*0.8,H/n*0.8); } }
  else {   /* hole / canopy: the underside of a steel roof, girders and plates, a bright strip of lamps along its edge */
    fill("#16181f"); const n=lo?12:18; for(let i=0;i<=n;i++){ line(i*W/n,0,i*W/n,H,"#07080b",4); line(i*W/n+2,0,i*W/n+2,H,lo?"#5e6372":"#4a4e5c",lo?2:1.2,lo?0.75:0.6); }   /* (package 11, review 4: the girders' lit edges read through the air) */ for(let j=0;j<=6;j++) line(0,j*H/6,W,j*H/6,"#07080b",3);
    for(let i=0;i<300;i++){ x.fillStyle="rgba("+(R()<0.5?"0,0,0":"120,124,134")+","+(0.04+R()*0.08)+")"; x.fillRect(R()*W,R()*H,6+R()*30,2+R()*10); } }
  hangers(x,W,H,R,kind==="slide"||kind==="glass",kind,lo);
  const t=util.tex(c,true); return t;
}
/* package 11: what hangs under a real roof, so that no panel is the same as its neighbour: plates of other tones, the catwalk round the line of the lamps (16 % in: the banks hang from it) and one
   across the middle, cable runs and ducts, the clusters of loudspeakers round the middle, a few small work lights. planar: the picture is laid flat over the floor (u, v = the footprint);
   else u runs round the bowl and v from the rim (0) to the middle (1). */
function hangers(x,W,H,R,planar,kind,lo){
  const L=(x0,y0,x1,y1,col,w)=>{ x.strokeStyle=col; x.lineWidth=w; x.beginPath(); x.moveTo(x0,y0); x.lineTo(x1,y1); x.stroke(); };
  const rr=(m,rad,col,w)=>{ const x0=W*m, y0=H*m, x1=W*(1-m), y1=H*(1-m), r=Math.min(rad,(x1-x0)/2,(y1-y0)/2); x.strokeStyle=col; x.lineWidth=w; x.beginPath(); x.moveTo(x0+r,y0); x.arcTo(x1,y0,x1,y1,r); x.arcTo(x1,y1,x0,y1,r); x.arcTo(x0,y1,x0,y0,r); x.arcTo(x0,y0,x1,y0,r); x.closePath(); x.stroke(); };
  const fab=kind==="air"||kind==="cable", dk=fab?"rgba(40,42,50,0.6)":"rgba(6,7,10,0.85)", hi="rgba(150,156,172,0.22)";   /* (review 2: grainy and blotchy at first: everything quieter) */
  /* plates and patches of other tones (not on a fabric) */
  if(!fab){ const n=lo?24:48; for(let k=0;k<n;k++){ x.fillStyle="rgba(0,0,0,"+(0.04+R()*0.07).toFixed(3)+")"; x.fillRect(R()*W,R()*H,W*(0.04+R()*0.08),H*(0.03+R()*0.06)); } }
  if(planar){ rr(0.08,W*0.2,dk,Math.max(2,W*0.012)); rr(0.08+W*0.007/W,W*0.2,hi,1); rr(0.27,W*0.12,dk,Math.max(2,W*0.009));
    L(W*0.08,H*0.5,W*0.92,H*0.5,"rgba(6,7,10,0.5)",Math.max(2,W*0.008)); }   /* (the catwalk across the middle stays dark: with a lit edge it was a seam down the roof) */
  else { for(const v of [0.16,0.45]){ L(0,H*v,W,H*v,dk,Math.max(2,H*0.014)); L(0,H*v-H*0.008,W,H*v-H*0.008,hi,1); } }
  /* cable runs and ducts */
  for(let k=0;k<(lo?3:5);k++){ const y0=H*(0.15+0.7*R()), y1=y0+H*(R()-0.5)*0.3; L(0,y0,W,y1,dk,Math.max(1.5,W*0.005)); L(0,y0-1.5,W,y1-1.5,"rgba(120,128,145,0.16)",1); }
  /* the loudspeaker clusters: dark boxes with a faint edge, round the middle */
  for(let k=0;k<6;k++){ const an=k*Math.PI/3+0.3; let px, py; if(planar){ px=W*(0.5+0.17*Math.cos(an)); py=H*(0.5+0.17*Math.sin(an)); } else { px=W*(k+0.3)/6; py=H*0.7; }
    const bw=W*(planar?0.024:0.016), bh=H*(planar?0.018:0.024); x.fillStyle="#040507"; x.fillRect(px-bw/2,py-bh/2,bw,bh); x.strokeStyle="rgba(140,146,160,0.2)"; x.lineWidth=1; x.strokeRect(px-bw/2,py-bh/2,bw,bh); }
}
export function buildRoof(THREE,kind,E){
  const roof=kind.roof; if(roof==="open") return null;
  const {ring,LV,segs,cx,cz,rimD,rimY,lo}=E, U=E.util, L=LV(rimD), rh=kind.rh||14, lin=E.lin;
  const hole=roof==="hole", canopy=roof==="canopy", planar=roof==="slide"||roof==="glass";
  const kin=hole?0.50:canopy?0.58:0.0;   /* how far in the roof reaches (1 - this = the share of the way to the middle); a full roof reaches the middle */
  const rows=lo?(hole||canopy?3:6):(hole||canopy?4:9);
  const P=[],UV=[],C=[],I=[]; const base=lin?lin(roof==="air"?"#c8c6c0":roof==="rib"?"#a8a49c":roof==="truss"?"#d8c8a8":roof==="petal"?"#b8bcc8":roof==="glass"?"#a8b8d8":"#c8ccd8"):[1,1,1];
  const prof=(s)=>roof==="slide"?(1-Math.pow(1-s,2.6)):roof==="air"?(1-Math.pow(1-s,2.0))*0.9+0.1*s:roof==="glass"?s:(1-(1-s)*(1-s));
  const apex=rimY+(hole||canopy?rh*0.55:rh);
  /* the floor's size, for the flat picture (slide, glass): the footprint of the bowl */
  let xmin=1e9,xmax=-1e9,zmin=1e9,zmax=-1e9; for(let i=0;i<segs;i++){ xmin=Math.min(xmin,L.X[i]); xmax=Math.max(xmax,L.X[i]); zmin=Math.min(zmin,L.Z[i]); zmax=Math.max(zmax,L.Z[i]); }
  const NU=roof==="petal"?1:roof==="cable"?3:roof==="rib"?1:2;
  for(let r=0;r<=rows;r++){ const s=r/rows, k=1-s*(1-kin), y=rimY+(hole||canopy?rh*0.55:rh)*prof(s)-(canopy?3*s:0);
    for(let i=0;i<=segs;i++){ const j=i%segs, xr=L.X[j], zr=L.Z[j], x=cx+(xr-cx)*k, z=cz+(zr-cz)*k, rf=i/segs;
      P.push(x,y,z);
      if(planar) UV.push((x-xmin)/(xmax-xmin),(z-zmin)/(zmax-zmin)); else UV.push(rf*(roof==="petal"?1:roof==="air"?3:roof==="cable"?1:1)*(roof==="rib"?1:1),s);
      /* lit from below: warm where a floodlight bank hangs, dim between; the middle of a dome glows (the lamps' light comes back off the fabric), the rim is dark */
      const p=E.pool?E.pool(rf,L.U[segs]*k):0.5, gl=roof==="air"||roof==="cable"?1.0:roof==="truss"?0.8:0.62;
      const pp=Math.pow(Math.min(1,p),1.5), ring=0.5*Math.exp(-Math.pow((s-(hole||canopy?0.80:0.16))/0.11,2)), kk=roof==="air"||roof==="cable"?0.13:0.44;
      /* (package 11, review 5: steel is lit where the lamps hang, at the rim by each bank, and fades to black towards the middle: it read as glowing tubes, as bright over the
         middle as by the lamps. A fabric dome still glows through as a whole: the lamps' light comes back off it) */
      const lvl=gl===1.0?(0.40+0.9*gl*(0.40+0.8*Math.min(1,p)))*(0.50+0.50*Math.sin(Math.PI*Math.min(1,s*0.85+0.12)))+ring*(0.4+0.6*Math.min(1,p))
        :0.15+1.4*pp*Math.exp(-(hole||canopy?Math.abs(s-0.8):s)/0.4)+ring*(0.15+0.85*pp);   /* (package 11: a fabric dome as the Metrodome stays paler than steel, but it was 0.34 of white over the whole top of the picture) */   /* (package 11: the roof was 0.10-0.13 of white in the game's pictures, a broadcast's is 0.03-0.08: dark steel; a fabric dome stays the palest) */
      const kt=(lo?0.75:1)*(E.dim||1);   /* (a hall dark above its boards: kind.dim) */   /* (package 11: under the lead's new film curve and the look's air the TV's roof read 0.13 of white; 0.03-0.08 asked) */
      C.push(base[0]*lvl*kk*kt*1.06,base[1]*lvl*kk*kt,base[2]*lvl*kk*kt*0.94); } }
  for(let r=0;r<rows;r++) for(let i=0;i<segs;i++){ const a=r*(segs+1)+i, b=a+1, c=a+segs+1, d=c+1; I.push(a,c,b,b,c,d); }
  /* the lip of a hole: a thin dark band hanging at the inner edge, the edge a ring of lights */
  if(hole||canopy){ const r=rows, s=1, k=1-s*(1-kin), y=rimY+rh*0.55*prof(s)-(canopy?3:0), b0=P.length/3;
    for(let i=0;i<=segs;i++){ const j=i%segs, x=cx+(L.X[j]-cx)*k, z=cz+(L.Z[j]-cz)*k; P.push(x,y,z,x,y-1.6,z); UV.push(i/segs,1,i/segs,1); C.push(0.30,0.30,0.34,0.07,0.07,0.09); }
    for(let i=0;i<segs;i++){ const a=b0+i*2; I.push(a,a+1,a+2,a+2,a+1,a+3); } }
  const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(P,3)); g.setAttribute("uv",new THREE.Float32BufferAttribute(UV,2)); g.setAttribute("color",new THREE.Float32BufferAttribute(C,3)); g.setIndex(I);
  const map=paintRoof(roof==="hole"||roof==="canopy"?"steel":roof,U,lo); map.wrapS=THREE.RepeatWrapping; map.wrapT=THREE.ClampToEdgeWrapping;
  if(!planar&&NU>1) map.repeat.set(NU,1);
  const mat=new THREE.MeshBasicMaterial({map:map,vertexColors:true,side:THREE.DoubleSide,fog:false}); mat.userData.keepMaps=true;
  const mesh=new THREE.Mesh(g,mat); mesh.name="mx-roof"; mesh.frustumCulled=false; mesh.renderOrder=0;
  /* where the floodlight banks hang: a ring under the roof (package 11: near the rim, 16 % of the way in, where the game's cameras see them over the far stands: at half way in no camera ever had one in the picture) */
  const n=E.nLamps||(lo?10:16), lamps=[], sL=hole||canopy?0.80:0.16, kL=1-sL*(1-kin), yL=rimY+(hole||canopy?rh*0.55:rh)*prof(sL)-(canopy?3*sL:0)-1.8;
  for(let q=0;q<n;q++){ const rf=(q+0.25)/n, f=rf*segs, j=Math.floor(f)%segs, t=f-Math.floor(f), xr=L.X[j]+(L.X[j+1]-L.X[j])*t, zr=L.Z[j]+(L.Z[j+1]-L.Z[j])*t; lamps.push({x:cx+(xr-cx)*kL,y:yL,z:cz+(zr-cz)*kL,rf:rf}); }
  return {mesh:mesh,lamps:lamps,apex:apex,tris:I.length/3};
}
