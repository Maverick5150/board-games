/* MOTOCROSS WAR 3D - THE PITS: the programme's own set (the package "the programme before and after the race, as a picture", 2026-12-27).
   What television shows behind a rider ten minutes after a race: his team's pit. A semi-trailer in the team's colour (plain paint, his number and his name, words of the game's own:
   never a company, never a mark), an awning in the same colour with his number on the valance, his bike on a stand with a mechanic at the rear wheel, a tool chest, a workbench, a tyre
   stack, fuel jugs, folding chairs, a cooler, a feather flag, a grill with smoke, people walking by (a child on a small bike outdoors); floodlit at night (a stadium round), daylight outdoors.
   Far things are painted soft (the Fire TV has no depth of field; the high tier adds its own on top).
   VIEW ONLY: nothing here touches the model, a lap time, a result or a saved race. Built once a page (in slices, after the race), dressed for each rider (his colours), stood up round the
   interview's own stage point; while it stands the race world is hidden (the sky, the rain and the lens' glass stay) and it comes back exactly as it was.
   pitsOf(THREE) -> P, one a page: P.warm(view) builds in slices of a few ms (r3d-show.js calls it after the race), P.need(view) finishes what is left at once, P.dress(o) {col, acc, num, name}
   paints the team, P.place(x, y, z, cx, cz) puts it round a point (local x = the lens' right, local z = toward the lens), P.show(on) stands it up (and hides the race world), P.frame(dt, cam)
   moves the people, the smoke, the flag and the mechanic, P.toWorld(x, y, z, out) a local point in the world, P.mat the set's material (the microphone and the towel share it), P.uv(name).
   setView(V) / viewOf(): the 3D view, handed over by r3d-preshow.js (the interview has only the scene).
   While it stands: 5 draw calls (floor, set, people, soft things, moving soft things), about 30 000 triangles, textures 1024 + 512 + 256 square (about 7 MB). Nothing allocates in a frame. */
const PI=Math.PI, TAU=2*PI;
const clamp=(x,a,b)=>x<a?a:x>b?b:x, sst=(a,b,x)=>{ const t=clamp((x-a)/(b-a),0,1); return t*t*(3-2*t); };
function hash(s){ let h=2166136261; s=String(s); for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); } return h>>>0; }
function rng(seed){ let s=(seed>>>0)||0x9e3779b9; return ()=>{ s^=s<<13; s>>>=0; s^=s>>>17; s^=s<<5; s>>>=0; return s/4294967296; }; }
let VIEW=null, ONE=null;
export function setView(v){ if(v) VIEW=v; }
export function viewOf(){ return VIEW; }
export function pitsOf(THREE){ return ONE||(ONE=createPits(THREE)); }
/* the set's numbers (local metres: x = the lens' right, z = toward the lens, the rider's stage at 0) */
export const SET={ZT:-8.0, ZA:-2.4, AX0:-6.6, AX1:5.4, AY0:3.55, AY1:2.72, VH:0.42, TX0:-8.5, TX1:7.5, TY0:1.15, TY1:4.05,
  bike:{x:-1.85,z:-3.2,a:0.38,lift:0.075}, rider:{x:-0.35,z:0}, reporter:{x:0.70,z:0.80}, reporter2:{x:0.70,z:0.80}};
const FONT="'MXW Barlow Condensed','Barlow Condensed','Arial Narrow',Arial,sans-serif";
/* the atlas (1024 square): [x, y, w, h] in pixels from the top left */
const GRILL=[2.55,-2.95];   /* (the grill: local x, z) */
const RG={TRUCK:[0,0,1024,192],VAL:[0,192,1024,48],FAB:[0,240,512,256],TILE:[512,240,512,256],CHEST:[0,496,256,256],TYRE:[256,496,256,64],FLAG:[256,560,128,320],CUBE:[384,560,256,64],
  SCREEN:[384,624,256,144],TEAM:[992,896,32,32],ACC:[992,928,32,32],DARK:[992,960,32,32],WHITE:[992,992,32,32]};
const SG={BLOB:[0,0,128,128],PUFF:[128,0,128,128],BAR:[256,0,256,32],HALO:[256,32,128,128]};
function rectUV(r,W,inset){ const i=inset==null?1.5:inset; return [(r[0]+i)/W,1-(r[1]+r[3]-i)/W,(r[0]+r[2]-i)/W,1-(r[1]+i)/W]; }
function hexRGB(c){ if(typeof c==="string"){ const s=c.replace("#",""); c=parseInt(s.length===3?s.replace(/(.)/g,"$1$1"):s,16); } c=c|0; return [((c>>16)&255)/255,((c>>8)&255)/255,(c&255)/255]; }
function css(c,k){ const a=hexRGB(c), f=k==null?1:k; return "rgb("+Math.round(clamp(a[0]*f,0,1)*255)+","+Math.round(clamp(a[1]*f,0,1)*255)+","+Math.round(clamp(a[2]*f,0,1)*255)+")"; }
function lum(c){ const a=hexRGB(c); return 0.2126*a[0]+0.7152*a[1]+0.0722*a[2]; }
function darkHex(c,k){ const a=hexRGB(c); return "#"+a.map(v=>Math.round(clamp(v*k,0,1)*255).toString(16).padStart(2,"0")).join(""); }
function lighten(c,t){ const a=hexRGB(c); return "rgb("+Math.round((a[0]+(1-a[0])*t)*255)+","+Math.round((a[1]+(1-a[1])*t)*255)+","+Math.round((a[2]+(1-a[2])*t)*255)+")"; }

function createPits(THREE){
  const P={ready:false,on:false,kind:"",dressed:"",grp:null,mat:null,soft:null,built:false};
  const doc=typeof document!=="undefined"?document:null;
  const cv=(w,h)=>{ const c=doc.createElement("canvas"); c.width=w; c.height=h; return c; };
  const A=cv(1024,1024), ax=A.getContext("2d"), S=cv(512,512), sx=S.getContext("2d"), F=cv(256,256), fx=F.getContext("2d"), TMP=cv(1024,320), tx=TMP.getContext("2d");
  const tA=new THREE.CanvasTexture(A), tS=new THREE.CanvasTexture(S), tF=new THREE.CanvasTexture(F);
  for(const t of [tA,tS,tF]){ t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=4; t.generateMipmaps=true; t.minFilter=THREE.LinearMipmapLinearFilter; } tF.wrapS=tF.wrapT=THREE.RepeatWrapping; tA.name="mx-pits-atlas"; tS.name="mx-pits-soft"; tF.name="mx-pits-floor";
  const mat=new THREE.MeshLambertMaterial({map:tA,vertexColors:true,fog:false}); mat.name="mx-pits"; P.mat=mat;
  const matF=new THREE.MeshLambertMaterial({map:tF,vertexColors:true,fog:false}); matF.name="mx-pits-floor";
  const soft=new THREE.MeshBasicMaterial({map:tS,vertexColors:true,transparent:true,depthWrite:false,fog:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}); soft.name="mx-pits-soft"; P.soft=soft;
  const UV={}; for(const k in RG) UV[k]=rectUV(RG[k],1024); for(const k in SG) UV["s"+k]=rectUV(SG[k],512);
  const WU=(RG.WHITE[0]+16)/1024, WV=1-(RG.WHITE[1]+16)/1024;
  P.uv=n=>UV[n]; P.white=[WU,WV];
  const grp=new THREE.Group(); grp.name="mx-pits"; grp.matrixAutoUpdate=true; P.grp=grp;
  let floor=null, setM=null, softM=null, figM=null, mov=null, figs=[], puffs=[], scene=null, steps=null, si=0, timer=0, kindBuilt="", t=0;
  const V3=new THREE.Vector3(), V4=new THREE.Vector3(), Q1=new THREE.Quaternion(), Q2=new THREE.Quaternion(), M1=new THREE.Matrix4(), E1=new THREE.Euler(), S1=new THREE.Vector3(1,1,1), C1=new THREE.Color();

  /* ---------------- a merged geometry: position, normal, colour (linear), uv; build time only ---------------- */
  function Acc(alpha){ this.p=[]; this.n=[]; this.c=[]; this.u=[]; this.i=[]; this.nv=0; this.a=!!alpha; }
  const lin=(r,g,b)=>{ C1.setRGB(r,g,b,THREE.SRGBColorSpace); return [C1.r,C1.g,C1.b]; };
  Acc.prototype.add=function(g,M,col,uvr,opt){ const pos=g.attributes.position, nor=g.attributes.normal, uv=g.attributes.uv, idx=g.index, base=this.nv, o=opt||{}, NM=new THREE.Matrix3(); if(M) NM.getNormalMatrix(M);
    const sh=o.shade||null, al=o.alpha!=null?o.alpha:1, up=o.up||null, cl=Array.isArray(col)?lin(col[0],col[1],col[2]):null;
    for(let k=0;k<pos.count;k++){ V3.fromBufferAttribute(pos,k); if(M) V3.applyMatrix4(M); this.p.push(V3.x,V3.y,V3.z);
      if(up){ this.n.push(up[0],up[1],up[2]); } else { V4.fromBufferAttribute(nor,k); if(M) V4.applyMatrix3(NM).normalize(); this.n.push(V4.x,V4.y,V4.z); }
      let c=cl; if(typeof col==="function"){ const q=col(V3,k); c=lin(q[0],q[1],q[2]); } const f=sh?sh(V3.x,V3.y,V3.z):1; this.c.push(c[0]*f,c[1]*f,c[2]*f); if(this.a) this.c.push(typeof al==="function"?al(V3,k):al);
      if(uvr&&uv){ this.u.push(uvr[0]+(uvr[2]-uvr[0])*uv.getX(k),uvr[1]+(uvr[3]-uvr[1])*uv.getY(k)); } else if(uvr&&uvr.length===2) this.u.push(uvr[0],uvr[1]); else this.u.push(WU,WV); }
    if(idx) for(let k=0;k<idx.count;k++) this.i.push(base+idx.getX(k)); else for(let k=0;k<pos.count;k++) this.i.push(base+k);
    this.nv+=pos.count; g.dispose(); return this; };
  Acc.prototype.geo=function(dyn){ const g=new THREE.BufferGeometry(), pa=new THREE.Float32BufferAttribute(this.p,3), na=new THREE.Float32BufferAttribute(this.n,3), ca=new THREE.Float32BufferAttribute(this.c,this.a?4:3);
    if(dyn){ pa.setUsage(THREE.DynamicDrawUsage); na.setUsage(THREE.DynamicDrawUsage); if(dyn==="c") ca.setUsage(THREE.DynamicDrawUsage); }
    g.setAttribute("position",pa); g.setAttribute("normal",na); g.setAttribute("color",ca); g.setAttribute("uv",new THREE.Float32BufferAttribute(this.u,2));
    g.setIndex(this.nv>65535?new THREE.Uint32BufferAttribute(this.i,1):new THREE.Uint16BufferAttribute(this.i,1)); g.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,2,-4),40); return g; };
  const at=(x,y,z,ry,rx,rz,sx_,sy,sz)=>{ E1.set(rx||0,ry||0,rz||0,"YXZ"); Q1.setFromEuler(E1); V4.set(x,y,z); S1.set(sx_||1,sy||1,sz||1); return new THREE.Matrix4().compose(V4,Q1,S1); };
  const box=(w,h,d)=>new THREE.BoxGeometry(w,h,d), cyl=(a,b,h,n,open)=>new THREE.CylinderGeometry(a,b,h,n||12,1,!!open), sph=(r,a,b)=>new THREE.SphereGeometry(r,a||12,b||8), pl=(w,h,a,b)=>new THREE.PlaneGeometry(w,h,a||1,b||1);

  /* ---------------- the paint ---------------- */
  function soften(ctx,r,px){ /* (a region drawn a little out of focus: the far things of the set) */ const w=r[2], h=r[3]; tx.clearRect(0,0,TMP.width,TMP.height); tx.drawImage(ctx.canvas,r[0],r[1],w,h,0,0,w,h); ctx.save(); ctx.filter="blur("+px+"px)"; ctx.drawImage(TMP,0,0,w,h,r[0],r[1],w,h); ctx.restore(); }
  function txt(ctx,s,x,y,px,col,o){ o=o||{}; ctx.save(); ctx.font=(o.w||700)+" "+px+"px "+FONT; ctx.textAlign=o.al||"left"; ctx.textBaseline="alphabetic"; if(o.sk){ ctx.translate(x,y); ctx.transform(1,0,o.sk,1,0,0); x=0; y=0; }
    if(o.line){ ctx.lineJoin="round"; ctx.lineWidth=o.line; ctx.strokeStyle=o.lc||"#000"; ctx.strokeText(s,x,y); } ctx.fillStyle=col; ctx.fillText(s,x,y); ctx.restore(); }
  function fit(ctx,s,px,maxW,w){ ctx.font=(w||700)+" "+px+"px "+FONT; const m=ctx.measureText(s).width; return m>maxW?Math.floor(px*maxW/m):px; }
  function paintStatic(){
    const c=ax; c.clearRect(0,0,1024,1024);
    { const r=RG.WHITE; c.fillStyle="#fff"; c.fillRect(r[0],r[1],r[2],r[3]); } { const r=RG.DARK; c.fillStyle="#17181b"; c.fillRect(r[0],r[1],r[2],r[3]); }
    /* the tyre's tread: knobs in rows */ { const r=RG.TYRE, R=rng(77); c.fillStyle="#141416"; c.fillRect(r[0],r[1],r[2],r[3]); for(let i=0;i<32;i++){ for(let j=0;j<3;j++){ const x=r[0]+i*8+(j&1)*4, y=r[1]+8+j*17; c.fillStyle=j===1?"#26272a":"#202124"; c.fillRect(x,y,6,12); } } c.fillStyle="rgba(120,90,60,0.18)"; for(let i=0;i<60;i++) c.fillRect(r[0]+R()*r[2],r[1]+R()*r[3],2+R()*6,2+R()*4); }
    /* the microphone's cube: MXW, white on the show's red, on four faces */ { const r=RG.CUBE; for(let f=0;f<4;f++){ const x=r[0]+f*64, y=r[1]; const g=c.createLinearGradient(0,y,0,y+64); g.addColorStop(0,"#e3262e"); g.addColorStop(1,"#b3141c"); c.fillStyle=g; c.fillRect(x,y,64,64); c.strokeStyle="rgba(255,255,255,0.85)"; c.lineWidth=2.5; c.strokeRect(x+4,y+4,56,56); txt(c,"MXW",x+32,y+43,fit(c,"MXW",30,50),"#fff",{al:"center"}); } }
    /* the soft atlas: a round blob, a smoke puff, a light bar, a halo */
    sx.clearRect(0,0,512,512);
    { const r=SG.BLOB, g=sx.createRadialGradient(r[0]+64,r[1]+64,0,r[0]+64,r[1]+64,62); g.addColorStop(0,"rgba(255,255,255,1)"); g.addColorStop(0.45,"rgba(255,255,255,0.72)"); g.addColorStop(0.8,"rgba(255,255,255,0.22)"); g.addColorStop(1,"rgba(255,255,255,0)"); sx.fillStyle=g; sx.fillRect(r[0],r[1],128,128); }
    { const r=SG.PUFF, R=rng(5); for(let i=0;i<22;i++){ const a=R()*TAU, d=R()*30, x=r[0]+64+Math.cos(a)*d, y=r[1]+64+Math.sin(a)*d, rr=16+R()*22, g=sx.createRadialGradient(x,y,0,x,y,rr); g.addColorStop(0,"rgba(255,255,255,0.32)"); g.addColorStop(1,"rgba(255,255,255,0)"); sx.fillStyle=g; sx.fillRect(r[0],r[1],128,128); } }
    { const r=SG.BAR, g=sx.createLinearGradient(0,r[1],0,r[1]+32); g.addColorStop(0,"rgba(255,255,255,0)"); g.addColorStop(0.5,"rgba(255,255,255,1)"); g.addColorStop(1,"rgba(255,255,255,0)"); sx.fillStyle=g; sx.fillRect(r[0]+8,r[1],r[2]-16,32); }
    { const r=SG.HALO, g=sx.createRadialGradient(r[0]+64,r[1]+64,0,r[0]+64,r[1]+64,62); g.addColorStop(0,"rgba(255,255,255,1)"); g.addColorStop(0.12,"rgba(255,255,255,0.8)"); g.addColorStop(0.35,"rgba(255,255,255,0.22)"); g.addColorStop(1,"rgba(255,255,255,0)"); sx.fillStyle=g; sx.fillRect(r[0],r[1],128,128); }
    tS.needsUpdate=true; }
  function paintFloor(kind){ const c=fx, R=rng(kind==="night"?11:12); c.clearRect(0,0,256,256);
    if(kind==="night"){ c.fillStyle="#3b3c3f"; c.fillRect(0,0,256,256); for(let i=0;i<2600;i++){ const v=40+R()*46|0; c.fillStyle="rgba("+v+","+v+","+(v+2)+","+(0.35+R()*0.4)+")"; c.fillRect(R()*256,R()*256,1+R()*2.5,1+R()*2.5); }
      c.strokeStyle="rgba(20,20,22,0.55)"; c.lineWidth=1.4; for(let i=0;i<5;i++){ c.beginPath(); let x=R()*256, y=R()*256; c.moveTo(x,y); for(let k=0;k<6;k++){ x+=(R()-0.5)*40; y+=(R()-0.5)*40; c.lineTo(x,y); } c.stroke(); }
      for(let i=0;i<10;i++){ const x=R()*256, y=R()*256, r=6+R()*16, g=c.createRadialGradient(x,y,0,x,y,r); g.addColorStop(0,"rgba(18,18,20,0.35)"); g.addColorStop(1,"rgba(18,18,20,0)"); c.fillStyle=g; c.fillRect(x-r,y-r,2*r,2*r); } }
    else { c.fillStyle="#5d6a35"; c.fillRect(0,0,256,256); for(let i=0;i<5200;i++){ const g0=70+R()*60|0, r0=g0*0.72+R()*30|0, b0=g0*0.38|0; c.fillStyle="rgba("+r0+","+g0+","+b0+","+(0.3+R()*0.5)+")"; const x=R()*256, y=R()*256; c.fillRect(x,y,1,2+R()*4); }
      for(let i=0;i<26;i++){ const x=R()*256, y=R()*256, r=8+R()*26, g=c.createRadialGradient(x,y,0,x,y,r); g.addColorStop(0,"rgba(122,98,64,"+(0.25+R()*0.3)+")"); g.addColorStop(1,"rgba(122,98,64,0)"); c.fillStyle=g; c.fillRect(x-r,y-r,2*r,2*r); } }
    tF.needsUpdate=true; }
  /* the team: the truck's side, the valance, the awning's cloth, the floor tiles, the tool chest, the flag, the plain team colour */
  function paintTeam(o){ const c=ax, col=o.col||"#c8102e", acc=o.acc||"#ffffff", dk=lum(col)>0.55, ink=dk?"#101216":"#ffffff", num=String(o.num==null?"":o.num), name=String(o.name||"").toUpperCase(), sur0=name.split(" ").slice(-1)[0]||name, sur=/^(YOU|ME|PLAYER)$/.test(sur0)?"":sur0;   /* (the player's own rider is "You": his truck carries his number only) */
    { const r=RG.TEAM; c.fillStyle=col; c.fillRect(r[0],r[1],r[2],r[3]); } { const r=RG.ACC; c.fillStyle=acc; c.fillRect(r[0],r[1],r[2],r[3]); }
    /* the truck's side (16 m x 2.9 m): the colour, two sweeps, his number big, his name, a door */
    { const r=RG.TRUCK, x0=r[0], y0=r[1], W=r[2], H=r[3], tc=lum(col)>0.62?darkHex(col,0.80):col; c.save(); c.beginPath(); c.rect(x0,y0,W,H); c.clip();   /* (a white livery a little greyer: it does not glare under the lamps) */
      let g=c.createLinearGradient(0,y0,0,y0+H); g.addColorStop(0,lighten(tc,0.12)); g.addColorStop(0.62,tc); g.addColorStop(1,css(tc,0.62)); c.fillStyle=g; c.fillRect(x0,y0,W,H);
      c.fillStyle=css(col,0.35); c.beginPath(); c.moveTo(x0,y0+H*0.55); c.lineTo(x0+W*0.42,y0+H*0.80); c.lineTo(x0+W,y0+H*0.70); c.lineTo(x0+W,y0+H); c.lineTo(x0,y0+H); c.fill();
      c.fillStyle=acc; c.globalAlpha=0.9; c.beginPath(); c.moveTo(x0,y0+H*0.50); c.lineTo(x0+W*0.42,y0+H*0.75); c.lineTo(x0+W,y0+H*0.64); c.lineTo(x0+W,y0+H*0.68); c.lineTo(x0+W*0.42,y0+H*0.80); c.lineTo(x0,y0+H*0.55); c.fill(); c.globalAlpha=1;
      c.fillStyle="rgba(255,255,255,0.10)"; c.beginPath(); c.moveTo(x0+W*0.08,y0); c.lineTo(x0+W*0.30,y0); c.lineTo(x0+W*0.20,y0+H*0.6); c.lineTo(x0,y0+H*0.6); c.fill();
      /* the gloss of the paint: the sky along the top, soft upright sheens, a chrome strip low down */
      g=c.createLinearGradient(0,y0,0,y0+H); g.addColorStop(0,"rgba(255,255,255,0.22)"); g.addColorStop(0.10,"rgba(255,255,255,0.06)"); g.addColorStop(0.32,"rgba(255,255,255,0)"); g.addColorStop(0.80,"rgba(0,0,0,0)"); g.addColorStop(1,"rgba(0,0,0,0.22)"); c.fillStyle=g; c.fillRect(x0,y0,W,H);
      { const R=rng(hash(col)+7); for(let k=0;k<7;k++){ const cx=x0+W*(0.05+k*0.14+R()*0.05), w=18+R()*46, g2=c.createLinearGradient(cx-w,0,cx+w,0); const a2=0.04+R()*0.07; g2.addColorStop(0,"rgba(255,255,255,0)"); g2.addColorStop(0.5,"rgba(255,255,255,"+a2.toFixed(3)+")"); g2.addColorStop(1,"rgba(255,255,255,0)"); c.fillStyle=g2; c.fillRect(cx-w,y0,2*w,H); } }
      c.fillStyle="rgba(0,0,0,0.30)"; c.fillRect(x0,y0+H*0.90,W,H*0.10); c.fillStyle="rgba(235,238,245,0.75)"; c.fillRect(x0,y0+H*0.905,W,2); c.fillStyle="rgba(255,255,255,0.25)"; c.fillRect(x0,y0+H*0.905+2,W,1);
      /* his number (at -3 m: behind the bike in the close shot) */ const npx=fit(c,num,150,240); txt(c,num,x0+W*0.345,y0+H*0.71,npx,ink,{al:"center",sk:-0.18,line:7,lc:dk?"rgba(255,255,255,0.55)":"rgba(0,0,0,0.45)"});
      /* his name and the plain words (right of him) */ const fp=fit(c,sur,74,330); txt(c,sur,x0+W*0.505,y0+H*0.40,fp,ink,{sk:-0.16}); txt(c,"RACE TEAM",x0+W*0.51,y0+H*0.53,24,acc===col?ink:acc,{sk:-0.16,w:600});
      c.fillStyle="rgba(0,0,0,0.16)"; for(let k=1;k<13;k++) c.fillRect(x0+k*W/13,y0,1.2,H);   /* (the panel seams) */
      /* what the glossy side mirrors: outdoors the far ground (a soft dark band, a little wavy) under a light sky band; at night the floodlights (soft bright spots) */
      { const R2=rng(hash(col)+11); if(P.kind!=="night"){ c.save(); c.globalAlpha=0.16; c.fillStyle="#1d2a22"; c.beginPath(); c.moveTo(x0,y0+H*0.50); for(let k=0;k<=16;k++){ const xx=x0+W*k/16; c.lineTo(xx,y0+H*(0.47+0.035*Math.sin(k*1.7+R2()*2))); } c.lineTo(x0+W,y0+H*0.60); c.lineTo(x0,y0+H*0.60); c.fill();
          c.globalAlpha=0.12; c.fillStyle="#ffffff"; c.fillRect(x0,y0+H*0.30,W,H*0.14); c.restore(); }
        else { for(let k=0;k<11;k++){ const cx=x0+W*(0.04+k*0.093+R2()*0.03), cy=y0+H*(0.18+R2()*0.10), rr=10+R2()*16, g3=c.createRadialGradient(cx,cy,0,cx,cy,rr); g3.addColorStop(0,"rgba(255,250,235,0.42)"); g3.addColorStop(1,"rgba(255,250,235,0)"); c.fillStyle=g3; c.fillRect(cx-rr,cy-rr,2*rr,2*rr); } } }
      /* the side sits behind him: a little less contrast than he has (a lens focused on him) */
      c.fillStyle=P.kind==="night"?"rgba(8,12,20,0.16)":"rgba(200,212,228,0.11)"; c.fillRect(x0,y0,W,H);
      c.fillStyle="rgba(255,255,255,0.35)"; c.fillRect(x0,y0+1,W,2);   /* (the top rail's light) */
      /* the hospitality door (x 5.2 to 6.2 m) with its window */ const dx=x0+W*(5.2-SET.TX0)/16, dw=W/16, dy=y0+H*(1-(3.2-SET.TY0)/(SET.TY1-SET.TY0)); c.fillStyle=css(col,0.5); c.fillRect(dx,dy,dw,y0+H-dy); c.strokeStyle="rgba(0,0,0,0.45)"; c.lineWidth=2; c.strokeRect(dx,dy,dw,y0+H-dy);
      c.fillStyle="rgba(20,26,36,0.85)"; c.fillRect(dx+dw*0.2,dy+10,dw*0.6,26); c.fillStyle="#cfd3da"; c.fillRect(dx+dw*0.78,dy+H*0.42,6,3);
      c.restore(); soften(c,r,3.2); }
    /* the valance (12 m x 0.42 m): his number and name twice, piping top and bottom */
    { const r=RG.VAL, x0=r[0], y0=r[1], W=r[2], H=r[3]; c.fillStyle=col; c.fillRect(x0,y0,W,H); c.fillStyle=acc; c.fillRect(x0,y0,W,3); c.fillRect(x0,y0+H-3,W,3);
      const s=(num?num+"  ":"")+sur; for(const u of [0.30,0.74]){ txt(c,s,x0+W*u,y0+H*0.80,fit(c,s,34,300),ink,{al:"center",sk:-0.15}); } c.fillStyle=acc; for(const u of [0.06,0.52,0.96]){ c.beginPath(); c.moveTo(x0+W*u-16,y0+H-6); c.lineTo(x0+W*u,y0+6); c.lineTo(x0+W*u+10,y0+6); c.lineTo(x0+W*u-6,y0+H-6); c.fill(); } soften(c,r,0.6); }
    /* the awning's cloth from below: the colour lit through, the seams of its panels */
    { const r=RG.FAB, x0=r[0], y0=r[1], W=r[2], H=r[3]; const g=c.createLinearGradient(0,y0,0,y0+H); g.addColorStop(0,lighten(col,0.10)); g.addColorStop(1,lighten(col,0.30)); c.fillStyle=g; c.fillRect(x0,y0,W,H);
      c.fillStyle="rgba(0,0,0,0.12)"; for(let k=1;k<12;k++) c.fillRect(x0+k*W/12-1,y0,2,H); c.fillStyle="rgba(255,255,255,0.10)"; for(let k=0;k<12;k++) c.fillRect(x0+k*W/12+4,y0,W/12-10,H*0.35); soften(c,r,1.4); }
    /* the floor tiles (0.4 m): dark, with a border of the team colour along the front */
    { const r=RG.TILE, x0=r[0], y0=r[1], W=r[2], H=r[3], n=30, m=14, tw=W/n, th=H/m, R=rng(hash(col)); c.fillStyle="#1b1c1f"; c.fillRect(x0,y0,W,H);
      for(let i=0;i<n;i++) for(let j=0;j<m;j++){ const edge=j>=m-2||i===0||i===n-1, v=edge?null:(26+R()*8|0); c.fillStyle=edge?(j===m-1?col:acc===col?"#d8dbe0":acc):"rgb("+v+","+v+","+(v+3)+")"; c.fillRect(x0+i*tw+0.8,y0+j*th+0.8,tw-1.6,th-1.6); c.fillStyle="rgba(255,255,255,0.05)"; c.fillRect(x0+i*tw+2,y0+j*th+2,tw-4,2); }
      soften(c,r,1.5); }
    /* the tool chest's front: the team colour, six drawers with bright handles */
    { const r=RG.CHEST, x0=r[0], y0=r[1], W=r[2], H=r[3]; c.fillStyle=dk?"#1c1d21":col; c.fillRect(x0,y0,W,H); const hs=[0.10,0.10,0.12,0.14,0.20,0.26]; let y=y0+6; for(const h of hs){ const hh=h*(H-12); c.fillStyle="rgba(0,0,0,0.28)"; c.fillRect(x0+6,y+hh-3,W-12,3); c.fillStyle="#c9cdd4"; c.fillRect(x0+W*0.12,y+hh*0.35,W*0.76,4); y+=hh; }
      c.fillStyle="rgba(255,255,255,0.18)"; c.fillRect(x0,y0,W,4); soften(c,r,1.3); }
    /* the feather flag: his number on the team colour */
    { const r=RG.FLAG, x0=r[0], y0=r[1], W=r[2], H=r[3]; c.fillStyle=col; c.fillRect(x0,y0,W,H); c.fillStyle=acc; c.beginPath(); c.moveTo(x0,y0+H*0.62); c.quadraticCurveTo(x0+W*0.6,y0+H*0.55,x0+W,y0+H*0.30); c.lineTo(x0+W,y0+H*0.36); c.quadraticCurveTo(x0+W*0.6,y0+H*0.62,x0,y0+H*0.70); c.fill();
      txt(c,num,x0+W*0.5,y0+H*0.25,fit(c,num,80,W-14),ink,{al:"center",sk:-0.12}); soften(c,r,1.4); }
    tA.needsUpdate=true; }

  /* ---------------- the people: capsules between joints, written into one moving mesh every frame ---------------- */
  /* joints: 0 pelvis, 1 chest top, 2 head, 3/4 shoulder L/R, 5/6 elbow, 7/8 wrist, 9/10 hip, 11/12 knee, 13/14 ankle, 15/16 toe; parts: [a, b, radius, colour slot] */
  const PARTS=[[0,1,0.15,"shirt",1.32,0.78],[9,10,0.125,"pants",1,0.85],[3,5,0.052,"shirt"],[4,6,0.052,"shirt"],[5,7,0.042,"arm"],[6,8,0.042,"arm"],[9,11,0.078,"pants"],[10,12,0.078,"pants"],[11,13,0.058,"pants"],[12,14,0.058,"pants"]];
  function Fig(o){ this.o=o; this.J=new Float32Array(17*3); this.s=o.s||1; this.parts=[]; this.vis=true; this.t=0; this.x=o.x||0; this.z=o.z||0; this.h=o.h||0; this.ph=0; this.state=0; this.wait=0; }
  function person(acc,o,figList){ const f=new Fig(o); figList.push(f); f.pose(0); const J=f.J, s=f.s, cs=o.cols;
    const addCap=(a,b,r,slot,wx,wz)=>{ const ax_=J[a*3],ay=J[a*3+1],az=J[a*3+2],bx=J[b*3],by=J[b*3+1],bz=J[b*3+2], L=Math.max(0.02,Math.hypot(bx-ax_,by-ay,bz-az)-2*r*0.35); const g=new THREE.CapsuleGeometry(r*s,L,3,8); if(wx||wz) g.applyMatrix4(new THREE.Matrix4().makeScale(wz||1,1,wx||1)); const st=acc.nv; acc.add(g,null,slot==="team"?[1,1,1]:(cs[slot]||[0.5,0.5,0.5]),slot==="team"?UV.TEAM:null); f.parts.push({k:"cap",a:a,b:b,st:st,n:acc.nv-st}); };
    for(const p of PARTS){ const slot=p[3]==="arm"?(o.sleeve?"shirt":"skin"):p[3]; addCap(p[0],p[1],p[2],o.team&&slot==="shirt"?"team":slot,p[4],p[5]); }
    { const st=acc.nv; acc.add(new THREE.SphereGeometry(0.105*s,12,9).applyMatrix4(new THREE.Matrix4().makeScale(0.93,1.08,0.88)),null,cs.skin,null); f.parts.push({k:"head",a:2,st:st,n:acc.nv-st}); }
    { const st=acc.nv; if(o.cap){ const g=new THREE.SphereGeometry(0.112*s,12,6,0,TAU,0,PI*0.5); acc.add(g,at(0,0.025*s,0),cs.cap,o.capTeam?UV.TEAM:null); acc.add(box(0.11*s,0.012*s,0.17*s),at(0.11*s,0.03*s,0,0,0,-0.12),cs.cap,o.capTeam?UV.TEAM:null); }
      else { const g=new THREE.SphereGeometry(0.110*s,12,7,0,TAU,0,PI*0.56); acc.add(g,at(-0.012*s,0.012*s,0,0,0,0.18),cs.hair,null); }
      if(o.eyes){ for(const e of [-1,1]){ acc.add(box(0.012*s,0.014*s,0.026*s),at(0.099*s,0.020*s,e*0.036*s),[0.07,0.05,0.04],null); acc.add(box(0.012*s,0.008*s,0.034*s),at(0.097*s,0.040*s,e*0.036*s),cs.hair,null); } } else acc.add(box(0.035*s,0.032*s,0.165*s),at(0.088*s,0.018*s,0),[0.03,0.03,0.035],null); acc.add(box(0.03*s,0.04*s,0.026*s),at(0.104*s,-0.018*s,0,0,0,0.25),cs.skin,null); acc.add(box(0.02*s,0.012*s,0.05*s),at(0.094*s,-0.058*s,0),[cs.skin[0]*0.6,cs.skin[1]*0.45,cs.skin[2]*0.42],null);
      for(const e of [-1,1]) acc.add(box(0.03*s,0.05*s,0.02*s),at(-0.005*s,-0.005*s,e*0.105*s),cs.skin,null); f.parts.push({k:"head",a:2,st:st,n:acc.nv-st}); }
    for(const w of [7,8]){ const st=acc.nv; acc.add(new THREE.SphereGeometry(0.046*s,8,6).applyMatrix4(new THREE.Matrix4().makeScale(1,1.25,0.7)),null,o.gloves?cs.shoe:cs.skin,null); f.parts.push({k:"hand",a:w,b:w===7?5:6,st:st,n:acc.nv-st}); }
    for(const a of [13,14]){ const st=acc.nv; acc.add(new THREE.SphereGeometry(0.06*s,10,6).applyMatrix4(new THREE.Matrix4().makeScale(2.1,0.85,0.92)),at(0.065*s,0.0,0),cs.shoe,null); acc.add(box(0.25*s,0.022*s,0.105*s),at(0.065*s,-0.045*s,0),[0.86,0.86,0.84],null); f.parts.push({k:"foot",a:a,b:a+2,st:st,n:acc.nv-st}); }
    { const st=acc.nv; acc.add(cyl(0.05*s,0.055*s,0.12*s,8,true),null,cs.skin,null); f.parts.push({k:"neck",a:1,b:2,st:st,n:acc.nv-st}); }
    if(o.extra) o.extra(acc,f);
    return f; }
  /* the poses, in the person's own frame (x forward, y up, z right) then placed: walk(phase), stand(t), crouch(t), ride (the child) */
  const LJ=new Float32Array(17*3);
  const setJ=(k,x,y,z)=>{ LJ[k*3]=x; LJ[k*3+1]=y; LJ[k*3+2]=z; };
  function limb(k0,k1,k2,ax_,ay,az,l1,l2,a1,a2,side){ /* from joint k0: the first bone at angle a1 from straight down (forward +), the second bent a2 more */ const x1=ax_+Math.sin(a1)*l1, y1=ay-Math.cos(a1)*l1, a=a1+a2, x2=x1+Math.sin(a)*l2, y2=y1-Math.cos(a)*l2; setJ(k1,x1,y1,az+side); setJ(k2,x2,y2,az+side*1.4); }
  Fig.prototype.pose=function(dt){ const o=this.o, s=this.s; this.t+=dt; const t=this.t, J=LJ; let bob=0, lean=0.05, tw=0;
    if(o.pose==="walk"){ const ph=this.ph*TAU; bob=0.022*Math.cos(2*ph); tw=0.06*Math.sin(ph);
      const P0=0.95*s+bob; setJ(0,0,P0,0); setJ(1,0.03*s,P0+0.50*s,0); setJ(2,0.05*s,P0+0.70*s,0); setJ(3,0.02*s,P0+0.45*s,-0.19*s); setJ(4,0.02*s,P0+0.45*s,0.19*s); setJ(9,0,P0-0.03*s,-0.095*s); setJ(10,0,P0-0.03*s,0.095*s);
      for(let sd=0;sd<2;sd++){ const q=ph+(sd?PI:0), hip=0.40*Math.sin(q), kn=0.08+0.62*Math.pow(Math.max(0,Math.sin(q+1.9)),1.6), sg=sd?1:-1; limb(9+sd,11+sd,13+sd,0,P0-0.03*s,0,0.44*s,0.43*s,hip,-kn,sg*0.095*s); J[(15+sd)*3]=J[(13+sd)*3]+0.17*s; J[(15+sd)*3+1]=Math.max(0.03*s,J[(13+sd)*3+1]-0.05*s); J[(15+sd)*3+2]=J[(13+sd)*3+2];
        const sw=-0.34*Math.sin(q); limb(3+sd,5+sd,7+sd,0.02*s,P0+0.45*s,0,0.29*s,0.26*s,sw,0.32+0.12*Math.sin(q+0.6),sg*0.20*s); }
      lean=0.06; }
    else if(o.pose==="crouch"){ /* the mechanic at the rear wheel: down on his left knee, the right foot forward, the trunk over the wheel, the right hand turning a wrench */
      const P0=0.50*s; setJ(0,0,P0,0); setJ(1,0.30*s,P0+0.41*s,0.02*s); setJ(2,0.44*s,P0+0.53*s,0.03*s); setJ(3,0.28*s,P0+0.38*s,-0.18*s); setJ(4,0.30*s,P0+0.37*s,0.19*s); setJ(9,0,P0-0.03*s,-0.095*s); setJ(10,0,P0-0.03*s,0.095*s);
      setJ(11,0.10*s,0.07*s,-0.12*s); setJ(13,-0.33*s,0.08*s,-0.13*s); setJ(15,-0.48*s,0.04*s,-0.13*s); setJ(12,0.40*s,0.50*s,0.15*s); setJ(14,0.38*s,0.08*s,0.15*s); setJ(16,0.55*s,0.04*s,0.15*s);
      const w=Math.sin(t*5.2)*sst(0.2,0.6,Math.sin(t*0.9)*0.5+0.5), wx=0.66*s+0.035*w, wy=0.50*s+0.03*Math.cos(t*5.2), wz=0.08*s; setJ(8,wx,wy,wz); setJ(6,0.48*s,0.62*s,0.24*s); setJ(7,0.64*s,0.66*s,-0.17*s); setJ(5,0.42*s,0.72*s,-0.26*s); lean=0; }
    else if(o.pose==="ride"){ /* the child on his small bike */ const P0=0.62*s; setJ(0,-0.05*s,P0,0); setJ(1,0.12*s,P0+0.46*s,0); setJ(2,0.20*s,P0+0.64*s,0); setJ(3,0.10*s,P0+0.41*s,-0.19*s); setJ(4,0.10*s,P0+0.41*s,0.19*s); setJ(9,-0.05*s,P0-0.03*s,-0.1*s); setJ(10,-0.05*s,P0-0.03*s,0.1*s);
      setJ(11,0.30*s,P0+0.03*s,-0.2*s); setJ(12,0.30*s,P0+0.03*s,0.2*s); setJ(13,0.18*s,0.30*s,-0.2*s); setJ(14,0.18*s,0.30*s,0.2*s); setJ(15,0.33*s,0.27*s,-0.2*s); setJ(16,0.33*s,0.27*s,0.2*s); setJ(5,0.28*s,P0+0.24*s,-0.27*s); setJ(6,0.28*s,P0+0.24*s,0.27*s); setJ(7,0.50*s,P0+0.30*s,-0.25*s); setJ(8,0.50*s,P0+0.30*s,0.25*s); lean=0; }
    else { /* standing: the weight on one leg, a slow sway; o.look = a hand up (a phone, a cup) */ const sw=0.012*Math.sin(t*0.7+o.seed), P0=0.94*s; setJ(0,sw,P0,0.03*s); setJ(1,0.01*s+sw,P0+0.50*s,0.01*s); setJ(2,0.04*s+sw,P0+0.69*s,0.0); setJ(3,0.0+sw,P0+0.45*s,-0.19*s); setJ(4,0.0+sw,P0+0.45*s,0.19*s); setJ(9,0,P0-0.02*s,-0.095*s); setJ(10,0,P0-0.04*s,0.095*s);
      setJ(11,0.02*s,0.50*s,-0.10*s); setJ(13,0.0,0.07*s,-0.11*s); setJ(15,0.17*s,0.03*s,-0.13*s); setJ(12,0.09*s,0.49*s,0.11*s); setJ(14,0.06*s,0.07*s,0.16*s); setJ(16,0.22*s,0.03*s,0.20*s);
      if(o.mic){ const k=this.ask||0, m_=(a,b)=>a+(b-a)*k; setJ(6,0.04*s,P0+0.17*s,0.23*s); setJ(8,0.10*s,P0-0.07*s,0.22*s); setJ(5,m_(0.24,0.10)*s,P0+m_(0.20,0.12)*s,m_(-0.22,-0.26)*s); setJ(7,m_(0.52,0.25)*s,P0+m_(0.34,0.37)*s,m_(-0.14,-0.13)*s); }
      else if(o.hold){ setJ(5,0.08*s,P0+0.21*s,-0.24*s); setJ(7,0.30*s,P0+0.30*s,-0.08*s); setJ(6,0.08*s,P0+0.21*s,0.24*s); setJ(8,0.30*s,P0+0.30*s,0.06*s); } else { setJ(5,0.02*s,P0+0.17*s,-0.23*s); setJ(7,0.06*s,P0-0.08*s,-0.24*s); setJ(6,0.04*s,P0+0.17*s,0.23*s); setJ(8,0.10*s,P0-0.07*s,0.22*s); } lean=0.02; }
    /* placed: turned to this.h (radians from local +x toward local -z... the set's own yaw), at this.x, this.z */
    const ch=Math.cos(this.h), shh=Math.sin(this.h), ct=Math.cos(lean), st_=Math.sin(lean);
    for(let k=0;k<17;k++){ let x=J[k*3], y=J[k*3+1], z=J[k*3+2]; if(lean&&k>=1&&k<=8) x+=st_*(y-0.9*s)*0.5;
      if(tw&&k>=3&&k<=8){ const zz=z*Math.cos(tw)-x*Math.sin(tw), xx=x*Math.cos(tw)+z*Math.sin(tw); x=xx; z=zz; }
      this.J[k*3]=this.x+x*ch+z*shh; this.J[k*3+1]=y+(o.y||0); this.J[k*3+2]=this.z-x*shh+z*ch; } };
  /* the moving mesh: each part's vertices from its source, turned by the frame of its bone */
  let MS=null, MN=null, MP=null, MNo=null;   /* source positions / normals; the mesh's own arrays */
  const QA=new THREE.Quaternion(), VA=new THREE.Vector3(), VB=new THREE.Vector3(), VC=new THREE.Vector3(), UP=new THREE.Vector3(0,1,0), XA=new THREE.Vector3(1,0,0), ZA_=new THREE.Vector3(0,0,1), M3=new THREE.Matrix4(), MB=new THREE.Matrix4();
  function writePart(p,J,h){ const a=p.a*3; let m=MB;
    if(p.k==="cap"||p.k==="neck"){ const b=p.b*3; VA.set(J[b]-J[a],J[b+1]-J[a+1],J[b+2]-J[a+2]); const L=VA.length()||1; VA.multiplyScalar(1/L); QA.setFromUnitVectors(UP,VA); if(p.k==="cap"&&(p.a===0)){ Q2.setFromAxisAngle(UP,h); QA.multiply(Q2); } VB.set((J[a]+J[b])*0.5,(J[a+1]+J[b+1])*0.5,(J[a+2]+J[b+2])*0.5); if(p.k==="neck"){ VB.set(J[a]+(J[b]-J[a])*0.55,J[a+1]+(J[b+1]-J[a+1])*0.55,J[a+2]+(J[b+2]-J[a+2])*0.55); } m.makeRotationFromQuaternion(QA); m.setPosition(VB); }
    else if(p.k==="hand"){ const b=p.b*3; VA.set(J[a]-J[b],J[a+1]-J[b+1],J[a+2]-J[b+2]).normalize(); QA.setFromUnitVectors(UP,VA.negate()); VB.set(J[a]-VA.x*0.035,J[a+1]-VA.y*0.035,J[a+2]-VA.z*0.035); m.makeRotationFromQuaternion(QA); m.setPosition(VB); }
    else if(p.k==="foot"){ const b=p.b*3; VA.set(J[b]-J[a],0,J[b+2]-J[a+2]); const yaw=Math.atan2(-VA.z,VA.x); m.makeRotationY(yaw); m.setPosition(J[a],J[a+1],J[a+2]); }
    else if(p.k==="head"){ m.makeRotationY(h); m.setPosition(J[a],J[a+1],J[a+2]); }
    else if(p.k==="rigid"){ m.copy(p.m); }
    const e=m.elements, src=MS, sn=MN, dst=MP, dn=MNo; for(let i=p.st,n=p.st+p.n;i<n;i++){ const k=i*3, x=src[k], y=src[k+1], z=src[k+2]; dst[k]=e[0]*x+e[4]*y+e[8]*z+e[12]; dst[k+1]=e[1]*x+e[5]*y+e[9]*z+e[13]; dst[k+2]=e[2]*x+e[6]*y+e[10]*z+e[14];
      const u=sn[k], v=sn[k+1], w=sn[k+2]; dn[k]=e[0]*u+e[4]*v+e[8]*w; dn[k+1]=e[1]*u+e[5]*v+e[9]*w; dn[k+2]=e[2]*u+e[6]*v+e[10]*w; } }
  function hidePart(p){ const dst=MP; for(let i=p.st,n=p.st+p.n;i<n;i++){ const k=i*3; dst[k]=0; dst[k+1]=-50; dst[k+2]=0; } }

  /* ---------------- the build, in slices ---------------- */
  function shadeOf(kind){ const night=kind==="night"; return (x,y,z)=>{ let f=1; if(x>SET.AX0-0.2&&x<SET.AX1+0.2&&z<SET.ZA+0.15&&z>SET.ZT-0.1&&y<3.4){ const u=clamp((z-SET.ZT)/(SET.ZA-SET.ZT),0,1); f=night?0.66+0.30*u:0.56+0.22*u; } else if(night&&z<SET.ZT+0.2){ f=0.72; }   /* (at night the lamps hang at the awning's front: the truck behind lies in their fall-off) */
      if(night&&z<SET.ZT+0.2) f*=0.82+0.18*sst(1.0,3.6,y); f*=0.80+0.20*sst(0,0.5,y); return f; }; }
  function buildSet(kind){
    const a=new Acc(false), sh=shadeOf(kind), night=kind==="night", Z=SET, B=Z.bike, metal=[0.62,0.64,0.68], dark=[0.08,0.085,0.095], black=[0.035,0.035,0.04], white=[0.92,0.93,0.95], red=[0.78,0.08,0.07];
    /* the truck: the side in its paint, a top rail, the skirt, the wheels under it, the ends and the roof plain */
    { const L=Z.TX1-Z.TX0, H=Z.TY1-Z.TY0, cx=(Z.TX0+Z.TX1)/2, cy=(Z.TY0+Z.TY1)/2; a.add(pl(L,H),at(cx,cy,Z.ZT),[1,1,1],UV.TRUCK,{shade:sh});
      a.add(box(L,0.10,2.55),at(cx,Z.TY1+0.04,Z.ZT-1.27),[0.86,0.87,0.9],null,{shade:sh}); a.add(box(L,H,0.02),at(cx,cy,Z.ZT-2.55),[0.5,0.5,0.52],null);
      a.add(box(L,0.62,0.05),at(cx,0.80,Z.ZT-0.06),[0.07,0.075,0.085],null,{shade:sh}); a.add(box(L,0.10,0.06),at(cx,Z.TY0+0.02,Z.ZT-0.02),[0.75,0.76,0.8],null,{shade:sh});
      for(const wx of [3.0,4.3,5.6]) for(const dz of [-0.35]){ a.add(cyl(0.50,0.50,0.30,16).rotateX(PI/2),at(Z.TX0+wx,0.50,Z.ZT-0.55+dz),black,null); }
      for(const e of [Z.TX0,Z.TX1]) a.add(box(0.04,H,2.55),at(e,cy,Z.ZT-1.27),[0.55,0.56,0.6],null,{shade:sh}); }
    /* the hospitality door's steps */ { const x=5.7; for(let k=0;k<3;k++) a.add(box(1.0,0.06,0.30),at(x,0.30+k*0.30,Z.ZT+0.18+(2-k)*0.30),metal,null,{shade:sh}); a.add(box(0.04,1.1,0.04),at(x-0.5,0.85,Z.ZT+0.5),metal,null,{shade:sh}); a.add(box(0.04,1.1,0.04),at(x+0.5,0.85,Z.ZT+0.5),metal,null,{shade:sh}); }
    /* the awning: the cloth (lit from above as if through it: the normals point up), the valance, the arms, two legs at the far ends */
    { const W=Z.AX1-Z.AX0, cx=(Z.AX0+Z.AX1)/2, dz=Z.ZA-Z.ZT, dy=Z.AY1-Z.AY0, L=Math.hypot(dz,dy), ang=Math.atan2(-dy,dz);
      const g=pl(W,L); g.rotateX(PI/2); /* (facing down) */ a.add(g,at(cx,(Z.AY0+Z.AY1)/2,(Z.ZT+Z.ZA)/2,0,ang),[1,1,1],UV.FAB,{up:[0,1,0]});
      const top=pl(W,L); top.rotateX(-PI/2); a.add(top,at(cx,(Z.AY0+Z.AY1)/2+0.01,(Z.ZT+Z.ZA)/2,0,ang),[0.8,0.8,0.8],UV.TEAM);
      a.add(pl(W,Z.VH),at(cx,Z.AY1-Z.VH/2,Z.ZA),[1,1,1],UV.VAL); a.add(pl(W,Z.VH).rotateY(PI),at(cx,Z.AY1-Z.VH/2,Z.ZA-0.01),[0.7,0.7,0.7],UV.TEAM);
      a.add(box(W,0.06,0.06),at(cx,Z.AY1-0.03,Z.ZA-0.04),metal,null);
      for(const x of [Z.AX0+0.15,cx-3.2,cx+3.2,Z.AX1-0.15]){ const g2=cyl(0.025,0.025,L,6); a.add(g2,at(x,(Z.AY0+Z.AY1)/2-0.05,(Z.ZT+Z.ZA)/2,0,PI/2+ang),metal,null); }
      for(const x of [Z.AX0+0.12,Z.AX1-0.12]) a.add(cyl(0.035,0.035,Z.AY1,8),at(x,Z.AY1/2,Z.ZA-0.05),metal,null,{shade:sh}); }
    /* the pit's floor of tiles */ { const g=pl(Z.AX1-Z.AX0,Z.ZA-Z.ZT); g.rotateX(-PI/2); a.add(g,at((Z.AX0+Z.AX1)/2,0.012,(Z.ZT+Z.ZA)/2),[1,1,1],UV.TILE,{shade:(x,y,z)=>sh(x,0.6,z)*(night?1:0.95)}); }
    /* the bike's stand (under his bike) */ { const fx_=Math.cos(B.a), fz=Math.sin(B.a); const x=B.x+fx_*0.02, z=B.z-fz*0.02; a.add(box(0.30,0.38,0.26),at(x,0.19+0.012,z,-B.a),[0.75,0.08,0.06],null,{shade:sh}); a.add(box(0.33,0.025,0.29),at(x,0.392,z,-B.a),black,null,{shade:sh}); a.add(box(0.36,0.04,0.32),at(x,0.03,z,-B.a),[0.6,0.06,0.05],null,{shade:sh}); }
    /* the tool chest: a rolling cabinet and a top box */ { const x=-4.55, z=Z.ZT+0.42; a.add(box(1.30,1.02,0.60),at(x,0.62,z),[1,1,1],UV.TEAM,{shade:sh}); a.add(pl(1.30,1.02),at(x,0.62,z+0.301),[1,1,1],UV.CHEST,{shade:sh}); a.add(box(1.30,0.46,0.50),at(x,1.37,z-0.05),[1,1,1],UV.TEAM,{shade:sh}); a.add(pl(1.30,0.46),at(x,1.37,z+0.201),[1,1,1],UV.CHEST,{shade:sh});
      for(const dx of [-0.55,0.55]) a.add(cyl(0.05,0.05,0.04,10).rotateX(PI/2),at(x+dx,0.06,z+0.22),black,null); a.add(box(1.34,0.03,0.64),at(x,1.135,z),[0.12,0.12,0.13],null,{shade:sh}); }
    /* the workbench and what lies on it */ { const x=1.7, z=Z.ZT+0.40; a.add(box(1.8,0.05,0.70),at(x,0.92,z),[0.42,0.43,0.46],null,{shade:sh}); for(const dx of [-0.85,0.85]) for(const dz of [-0.3,0.3]) a.add(box(0.05,0.9,0.05),at(x+dx,0.46,z+dz),metal,null,{shade:sh}); a.add(box(1.7,0.04,0.6),at(x,0.25,z),[0.3,0.31,0.33],null,{shade:sh});
      const R=rng(3); for(let k=0;k<7;k++) a.add(box(0.12+R()*0.18,0.05+R()*0.12,0.1+R()*0.15),at(x-0.7+k*0.23,0.97+0.04,z-0.1+R()*0.2,R()*0.6),[0.2+R()*0.6,0.2+R()*0.4,0.2+R()*0.3],null,{shade:sh}); { const wx=x+0.55, wy=0.94+0.36, wz=z+0.05; a.add(new THREE.TorusGeometry(0.30,0.065,8,24),at(wx,wy,wz,0.3),black,null,{shade:sh}); a.add(cyl(0.245,0.245,0.035,20).rotateX(PI/2),at(wx,wy,wz,0.3),[0.55,0.56,0.6],null,{shade:sh}); a.add(cyl(0.06,0.06,0.10,10).rotateX(PI/2),at(wx,wy,wz,0.3),[0.30,0.31,0.34],null,{shade:sh}); } }
    /* the tyre stack: six tyres lying, two standing against the truck */ { const x=2.75, z=-6.3; for(let k=0;k<6;k++){ a.add(new THREE.TorusGeometry(0.29,0.075,8,20).rotateX(PI/2),at(x+(k%2)*0.03,0.08+k*0.15,z),black,null,{shade:sh}); }
      a.add(cyl(0.20,0.20,0.9,14,true),at(x,0.45,z),[0.06,0.06,0.07],null,{shade:sh}); for(const dx of [0.9,1.18]) a.add(new THREE.TorusGeometry(0.29,0.075,8,20),at(x+dx,0.38,Z.ZT+0.32,0.1,-0.14),black,null,{shade:sh}); }
    /* the fuel jugs (plain colours, no marks) */ { const jugs=[[-3.25,[0.75,0.10,0.08]],[-2.90,[0.85,0.68,0.10]],[-2.58,[0.12,0.30,0.70]]]; for(const j of jugs){ const z=Z.ZT+0.55; a.add(box(0.26,0.46,0.22),at(j[0],0.25,z,0.15),j[1],null,{shade:sh}); a.add(cyl(0.025,0.03,0.12,8),at(j[0]+0.08,0.53,z,0.15,0,-0.5),[0.1,0.1,0.1],null,{shade:sh}); a.add(box(0.06,0.05,0.16),at(j[0]-0.04,0.50,z,0.15),j[1],null,{shade:sh}); } }
    /* two folding chairs (the team colour) and a cooler */ for(const c of [[1.55,-5.0,-1.40],[2.35,-4.75,-1.85]]){ const x=c[0], z=c[1], h=c[2]; const rot=(lx,lz)=>[x+lx*Math.cos(h)+lz*Math.sin(h),z-lx*Math.sin(h)+lz*Math.cos(h)];
      let q=rot(0,0); a.add(box(0.50,0.06,0.48),at(q[0],0.46,q[1],h,0.08),[1,1,1],UV.TEAM,{shade:sh}); q=rot(-0.25,0); a.add(box(0.06,0.55,0.50),at(q[0],0.76,q[1],h,0,0.2),[1,1,1],UV.TEAM,{shade:sh});
      for(const l of [[-0.22,-0.22],[0.22,-0.22],[-0.22,0.22],[0.22,0.22]]){ q=rot(l[0],l[1]); a.add(cyl(0.012,0.012,0.5,5),at(q[0],0.24,q[1],h,l[1]*0.5,l[0]*0.4),dark,null,{shade:sh}); } for(const s of [-0.26,0.26]){ q=rot(0,s); a.add(box(0.40,0.04,0.06),at(q[0],0.66,q[1],h),dark,null,{shade:sh}); } }
    { const x=2.05, z=-5.55; a.add(box(0.62,0.40,0.40),at(x,0.22,z,0.1),[0.85,0.88,0.92],null,{shade:sh}); a.add(box(0.64,0.07,0.42),at(x,0.44,z,0.1),[0.15,0.35,0.75],null,{shade:sh}); }
    /* the grill (at the awning's right front, out of the aisle): a kettle on three legs */ { const x=GRILL[0], z=GRILL[1]; a.add(new THREE.SphereGeometry(0.30,16,8,0,TAU,PI*0.5,PI*0.5),at(x,0.78,z),(v)=>{ const k=0.16+0.10*clamp((v.y-0.5)/0.3,0,1); return [k,k,k*1.05]; },null); a.add(new THREE.SphereGeometry(0.30,16,6,0,TAU,0,PI*0.40),at(x,0.80,z),(v)=>{ const k=0.20+0.22*clamp((v.y-0.80)/0.3,0,1); return [k,k,k*1.05]; },null); a.add(new THREE.TorusGeometry(0.30,0.012,5,24).rotateX(PI/2),at(x,0.79,z),metal,null); a.add(box(0.14,0.03,0.03),at(x,1.12,z),[0.05,0.05,0.05],null); a.add(cyl(0.035,0.035,0.03,8),at(x+0.05,1.07,z+0.12,0,0.9),[0.4,0.4,0.42],null);
      for(let k=0;k<3;k++){ const an=k*TAU/3; a.add(cyl(0.012,0.012,0.62,5),at(x+Math.cos(an)*0.16,0.30,z+Math.sin(an)*0.16,0,Math.sin(an)*0.25,-Math.cos(an)*0.25),metal,null); } }
    /* the feather flag's pole (the cloth moves: the people's mesh) */ { const x=-3.3, z=-2.35; a.add(cyl(0.016,0.022,3.25,6),at(x,1.62,z),[0.75,0.76,0.8],null); a.add(cyl(0.18,0.20,0.06,10),at(x,0.03,z),dark,null); }
    /* the floodlit night: a lamp head on each awning leg and two light towers far off beside the truck (their glow is soft) */
    if(night){ for(const x of [SET.AX0+0.12,SET.AX1-0.12]) a.add(box(0.32,0.20,0.14),at(x,Z.AY1+0.12,Z.ZA+0.05,0,-0.5),[0.2,0.2,0.22],null); }
    setM=new THREE.Mesh(a.geo(),mat); setM.name="mx-pits-set"; setM.frustumCulled=false; setM.receiveShadow=true; setM.castShadow=true; grp.add(setM); }
  function buildFloor(kind){ const n=kind==="night"?28:56, Lx=90, Lz=90, g=new THREE.PlaneGeometry(Lx,Lz,n,n); g.rotateX(-PI/2); g.translate(0,0,-20); const uv=g.attributes.uv; for(let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i)*Lx/4.5,uv.getY(i)*Lz/4.5);
    const pos=g.attributes.position, col=new Float32Array(pos.count*3), sh=shadeOf(kind), night=kind==="night"; for(let i=0;i<pos.count;i++){ const x=pos.getX(i), z=pos.getZ(i); let f=sh(x,0.5,z); const d=Math.hypot(x,z+3); if(night) f*=0.55+0.45*Math.exp(-d*d/420); f*=1-0.12*sst(20,40,d);
      if(night){ col[i*3]=f; col[i*3+1]=f; col[i*3+2]=f; continue; }
      /* outdoors: the grass is worn where people walk (the aisle in front of the awnings, the ground under them), greener and darker away from it, in big soft patches */
      const n1=0.5+0.5*Math.sin(x*0.37+1.3)*Math.sin(z*0.29+0.4)+0.25*Math.sin(x*0.91-z*0.73+2.1), aisle=Math.exp(-Math.pow((z+1.6)/1.25,2))*(0.55+0.45*n1), under=z<-2.4&&z>-8.6&&x>-7&&x<6?0.45:0, wear=clamp(Math.max(aisle,under)+0.18*(n1-0.5),0,1);
      const dk=0.86+0.22*n1; col[i*3]=f*dk*(1+0.42*wear); col[i*3+1]=f*dk*(1-0.10*wear); col[i*3+2]=f*dk*(1+0.30*wear); } g.setAttribute("color",new THREE.Float32BufferAttribute(col,3));
    floor=new THREE.Mesh(g,matF); floor.name="mx-pits-floor"; floor.frustumCulled=false; floor.receiveShadow=true; grp.add(floor); }
  /* the soft things that stand: contact shadows, the lamps' glow */
  function buildSoft(kind){ const a=new Acc(true), night=kind==="night", Z=SET, B=Z.bike;
    const blob=(x,z,w,d,rot,al,y)=>{ const g=pl(w,d); g.rotateX(-PI/2); a.add(g,at(x,y||0.03,z,rot||0),[0,0,0],UV.sBLOB,{alpha:al}); };
    blob(B.x,B.z,2.05,0.75,-B.a,0.50); blob(-4.55,Z.ZT+0.42,1.7,0.95,0,0.5); blob(1.7,Z.ZT+0.40,2.1,1.0,0,0.42); blob(2.75,-6.3,1.0,1.0,0,0.5); blob(-2.9,Z.ZT+0.55,1.2,0.6,0,0.45); blob(2.05,-5.55,0.9,0.65,0,0.4); blob(1.95,-4.9,1.9,1.0,0,0.35); blob(GRILL[0],GRILL[1],0.95,0.95,0,0.5);
    if(!night){ const RW=rng(77); for(let k=0;k<16;k++){ const x=-7.5+k*1.0+RW()*0.6, z=-1.7+(RW()-0.5)*1.6, w=1.4+RW()*1.6, d=0.8+RW()*1.0, g=pl(w,d); g.rotateX(-PI/2); a.add(g,at(x,0.021+k*0.0004,z,RW()*PI),[0.40,0.31,0.21],UV.sBLOB,{alpha:0.30+RW()*0.25}); } }   /* (trodden earth along the aisle) */ blob(-3.3,-2.35,0.5,0.5,0,0.45);
    /* the contact shadows a little darker and tighter where things stand: the bike's two wheels and its stand, the chair legs */
    { const fx_=Math.cos(B.a), fz_=Math.sin(B.a); for(const d of [-0.72,0.72]) blob(B.x+fx_*d,B.z+fz_*d,0.42,0.22,-B.a,0.55,0.032); blob(B.x,B.z,0.55,0.45,-B.a,0.45,0.033); }
    for(const c of [[1.55,-5.0],[2.35,-4.75]]) blob(c[0],c[1],0.75,0.75,0,0.42,0.031);
    blob(0,(Z.ZT+Z.ZA)/2,Z.AX1-Z.AX0+1.2,Z.ZA-Z.ZT+1.4,0,night?0.0:0.10,0.02); blob(0,Z.ZT+0.35,Z.TX1-Z.TX0,1.6,0,0.55,0.025);
    if(night){ for(let k=0;k<3;k++){ const z=Z.ZT+0.9+k*1.8, y=Z.AY0+(Z.AY1-Z.AY0)*(z-Z.ZT)/(Z.ZA-Z.ZT)-0.06, g=pl(Z.AX1-Z.AX0-0.8,0.22); g.rotateX(PI/2); a.add(g,at((Z.AX0+Z.AX1)/2,y,z),[1,0.97,0.9],UV.sBAR,{alpha:0.95}); }
      for(const x of [Z.AX0+0.12,Z.AX1-0.12]){ a.add(pl(1.6,1.6),at(x,Z.AY1+0.12,Z.ZA+0.15),[1,0.95,0.85],UV.sHALO,{alpha:0.85}); }
      for(let k=0;k<9;k++){ const x=Z.AX0+0.6+k*(Z.AX1-Z.AX0-1.2)/8; a.add(pl(0.34,0.34),at(x,Z.AY1-Z.VH-0.06,Z.ZA+0.03),[1,0.82,0.55],UV.sHALO,{alpha:0.95}); a.add(pl(1.3,1.3),at(x,Z.AY1-Z.VH-0.10,Z.ZA+0.02),[1,0.72,0.42],UV.sHALO,{alpha:0.22}); }   /* (a string of warm bulbs under the valance) */
      /* their light on the floor: warm pools under the awning's front, one long glow on the aisle */
      for(let k=0;k<5;k++){ const x=Z.AX0+1.1+k*(Z.AX1-Z.AX0-2.2)/4, g=pl(2.9,2.3); g.rotateX(-PI/2); a.add(g,at(x,0.014,Z.ZA-0.55),[1,0.80,0.52],UV.sHALO,{alpha:0.30}); }
      { const g=pl(Z.AX1-Z.AX0+2.0,2.6); g.rotateX(-PI/2); a.add(g,at((Z.AX0+Z.AX1)/2,0.012,Z.ZA+0.65),[1,0.84,0.60],UV.sHALO,{alpha:0.16}); } }
    softM=new THREE.Mesh(a.geo(),soft); softM.name="mx-pits-soft"; softM.frustumCulled=false; softM.renderOrder=2; grp.add(softM); }
  /* the people's mesh: the mechanic, two who walk by, a team man with a tablet, one in a chair, the flag's cloth, the wrench, a child on a small bike (outdoors) */
  const SKINS=[[0.86,0.66,0.50],[0.62,0.43,0.30],[0.93,0.76,0.62],[0.45,0.30,0.20],[0.78,0.57,0.42]];
  let flagP=null, wrenchP=null, kidBike=null, kid=null, walkers=[], mech=null, mate=null, sitter=null, rep=null;
  function buildPeople(kind){ const a=new Acc(false), R=rng(kind==="night"?41:42), list=[]; figs=list; walkers=[];
    const cols=(shirt,pants,skin,cap,hair,shoe)=>({shirt:shirt,pants:pants,skin:skin,cap:cap,hair:hair,shoe:shoe});
    const B=SET.bike, fx_=Math.cos(B.a), fz=Math.sin(B.a), rx=-fz, rz=fx_;   /* the bike's forward and its right side (toward the lens) */
    const mx=B.x-0.74*fx_+0.62*rx, mz=B.z-0.74*fz+0.62*rz;
    mech=person(a,{pose:"crouch",x:mx,z:mz,h:Math.atan2(rz,-rx),team:true,cap:true,capTeam:false,gloves:true,cols:cols([1,1,1],[0.10,0.10,0.12],SKINS[0],[0.06,0.06,0.07],[0.1,0.08,0.06],[0.05,0.05,0.06]),seed:1},list);
    { const st=a.nv; a.add(box(0.22,0.022,0.03),at(0.09,0,0),[0.7,0.72,0.76],null); wrenchP={k:"rigid",st:st,n:a.nv-st,m:new THREE.Matrix4()}; }
    const wA=person(a,{pose:"walk",x:-6,z:-2.15,h:0,cols:cols([0.16,0.30,0.55],[0.20,0.22,0.27],SKINS[1],[0.9,0.9,0.92],[0.1,0.08,0.06],[0.85,0.85,0.88]),cap:true,seed:2},list);
    const wB=person(a,{pose:"walk",x:6,z:-1.75,h:PI,cols:cols([0.82,0.80,0.76],[0.42,0.36,0.28],SKINS[2],[0.1,0.1,0.1],[0.35,0.24,0.14],[0.3,0.25,0.2]),seed:3,s:0.96},list);
    wA.speed=1.30; wB.speed=1.15; wA.wait=1.5; wB.wait=6.0; walkers.push(wA,wB);
    mate=person(a,{pose:"stand",x:-3.7,z:-5.6,h:-1.1,team:true,hold:true,cap:true,cols:cols([1,1,1],[0.12,0.12,0.14],SKINS[3],[0.08,0.08,0.09],[0.05,0.05,0.05],[0.06,0.06,0.07]),seed:4,
      extra:(acc,f)=>{ const st=acc.nv; acc.add(box(0.02,0.17,0.25),at(0,0,0),[0.05,0.05,0.06],null); f.tab={k:"rigid",st:st,n:acc.nv-st,m:new THREE.Matrix4()}; f.parts.push(f.tab); }},list);
    sitter=person(a,{pose:"stand",x:2.35,z:-4.75,h:-1.85,team:true,cols:cols([0.25,0.25,0.27],[0.32,0.38,0.55],SKINS[4],[0.1,0.1,0.1],[0.2,0.15,0.1],[0.9,0.9,0.9]),seed:5,s:0.98},list); sitter.sit=true;   /* (in the team's shirt: another man in every pit) */
    /* the reporter: seen in the wide shot only (in the close one his arm comes in from the edge), beside the lens and turned to the rider, the MXW microphone in his left hand */
    { const R_=SET.reporter2, dx=SET.rider.x-R_.x, dz=SET.rider.z-R_.z; rep=person(a,{pose:"stand",mic:true,sleeve:true,eyes:true,x:R_.x,z:R_.z,h:Math.atan2(-dz,dx),cols:cols([0.24,0.27,0.33],[0.13,0.14,0.17],SKINS[0],[0.1,0.1,0.1],[0.13,0.09,0.06],[0.06,0.05,0.05]),seed:7,s:0.95,
      extra:(acc,f)=>{ const st=acc.nv, C=UV.CUBE, w=(C[2]-C[0])/4, face=i=>[C[0]+w*i,C[1],C[0]+w*(i+1),C[3]], c_=0.056, red=[0.80,0.10,0.12];
        acc.add(cyl(0.0155,0.0135,0.18,10),at(0,0.08,0),[0.05,0.05,0.06],null);
        for(let i=0;i<4;i++){ const g=new THREE.PlaneGeometry(c_,c_).rotateY(i*PI/2), v=new THREE.Vector3(0,0,c_/2).applyAxisAngle(UP,i*PI/2); acc.add(g,at(v.x,0.205,v.z),[1,1,1],face(i)); }
        acc.add(new THREE.PlaneGeometry(c_,c_).rotateX(-PI/2),at(0,0.205+c_/2,0),red,null); acc.add(new THREE.PlaneGeometry(c_,c_).rotateX(PI/2),at(0,0.205-c_/2,0),red,null);
        acc.add(new THREE.SphereGeometry(0.033,12,9),at(0,0.268,0),[0.10,0.105,0.12],null);
        f.mic={k:"rigid",st:st,n:acc.nv-st,m:new THREE.Matrix4()}; f.parts.push(f.mic);
        { const s2=acc.nv; acc.add(box(0.012,0.085,0.062),at(0,0,0),[0.96,0.96,0.94],null); acc.add(box(0.013,0.022,0.064),at(0,0.03,0),[0.80,0.10,0.12],null); f.pass={k:"rigid",st:s2,n:acc.nv-s2,m:new THREE.Matrix4()}; f.parts.push(f.pass); } }},list); rep.ask=0; rep.askTo=0; rep.on=false; }
    if(kind!=="night"){ kid=person(a,{pose:"ride",x:-7,z:-1.15,h:0,s:0.62,cols:cols([0.95,0.55,0.1],[0.15,0.15,0.18],SKINS[2],[0.9,0.1,0.1],[0.1,0.1,0.1],[0.1,0.1,0.1]),seed:6,cap:true,capTeam:false,
        extra:(acc,f)=>{ const st=acc.nv, s=0.62, pc=[0.95,0.55,0.1]; acc.add(new THREE.TorusGeometry(0.17,0.05,6,14),at(0.33,0.22,0),[0.05,0.05,0.05],null); acc.add(new THREE.TorusGeometry(0.15,0.05,6,14),at(-0.30,0.20,0),[0.05,0.05,0.05],null);
          acc.add(box(0.55,0.10,0.10),at(0.0,0.42,0,0,0,0.05),pc,null); acc.add(box(0.36,0.07,0.16),at(-0.12,0.52,0),[0.1,0.1,0.1],null); acc.add(cyl(0.02,0.02,0.45,6),at(0.28,0.45,0,0,0,-0.45),[0.7,0.7,0.72],null); acc.add(box(0.03,0.03,0.42),at(0.38,0.66,0),[0.1,0.1,0.1],null); acc.add(box(0.22,0.06,0.18),at(0.33,0.40,0,0,0,0.3),pc,null);
          f.bike={k:"rigid",st:st,n:acc.nv-st,m:new THREE.Matrix4()}; f.parts.push(f.bike); }},list); kid.speed=2.3; kid.wait=9; walkers.push(kid); } else kid=null;
    /* the flag's cloth: a strip of 2 x 13 points, its own colour */ { const g=new THREE.PlaneGeometry(0.78,2.75,1,12); const st=a.nv; a.add(g,at(0,0,0),[1,1,1],UV.FLAG); flagP={k:"flag",st:st,n:a.nv-st}; }
    const geo=a.geo(true); MP=geo.attributes.position.array; MNo=geo.attributes.normal.array; MS=new Float32Array(MP); MN=new Float32Array(MNo);
    if(rep){ hideFig(rep); rep.on=false; }   /* (built at the set's own point: away until the wide shot of an interview asks for him) */
    figM=new THREE.Mesh(geo,mat); figM.name="mx-pits-people"; figM.frustumCulled=false; figM.receiveShadow=true; figM.castShadow=true; grp.add(figM); }
  /* the moving soft things: the people's contact shadows and the grill's smoke (billboards toward the lens) */
  const NPUFF=9; let movA=null, movC=null, movN=0;
  function buildMoving(){ const a=new Acc(true); const n=6+NPUFF; for(let k=0;k<n;k++){ const sh_=k<4||k>=n-2; a.add(pl(1,1),null,sh_?[0,0,0]:[0.86,0.86,0.88],sh_?UV.sBLOB:UV.sPUFF,{alpha:0}); } const g=a.geo("c"); movA=g.attributes.position.array; movC=g.attributes.color.array; movN=n;
    mov=new THREE.Mesh(g,soft); mov.name="mx-pits-moving"; mov.frustumCulled=false; mov.renderOrder=3; grp.add(mov); puffs=[]; const R=rng(9); for(let k=0;k<NPUFF;k++) puffs.push({age:R()*4.5,life:3.6+R()*1.6,x:0,y:0,z:0,ox:(R()-0.5)*0.16,oz:(R()-0.5)*0.16,s:0.6+R()*0.6}); }
  function quad(k,cx,cy,cz,ux,uy,uz,vx,vy,vz,r,g,b,al){ const p=movA, o=k*12; /* plane geometry corner order: (-,+),(+,+),(-,-),(+,-) */
    p[o]=cx-ux+vx; p[o+1]=cy-uy+vy; p[o+2]=cz-uz+vz; p[o+3]=cx+ux+vx; p[o+4]=cy+uy+vy; p[o+5]=cz+uz+vz; p[o+6]=cx-ux-vx; p[o+7]=cy-uy-vy; p[o+8]=cz-uz-vz; p[o+9]=cx+ux-vx; p[o+10]=cy+uy-vy; p[o+11]=cz+uz-vz;
    const c=movC, q=k*16; for(let i=0;i<4;i++){ c[q+i*4]=r; c[q+i*4+1]=g; c[q+i*4+2]=b; c[q+i*4+3]=al; } }
  function plan(kind){ const L=[]; L.push(()=>{ if(!P.painted){ paintStatic(); P.painted=true; } }); L.push(()=>paintFloor(kind)); L.push(()=>buildFloor(kind)); L.push(()=>buildSet(kind)); L.push(()=>buildSoft(kind)); L.push(()=>buildPeople(kind)); L.push(()=>buildMoving()); return L; }
  function clear(){ for(const m of [floor,setM,softM,figM,mov]){ if(m){ grp.remove(m); m.geometry.dispose(); } } floor=setM=softM=figM=mov=null; P.built=false; kindBuilt=""; }
  function kindOf(v){ const C=v&&v.C; return C&&C.kind==="outdoor"?"day":"night"; }
  /* P.warm(view): build in slices (one piece every 60 ms, each a few ms); P.need(view): what is left, now */
  P.warm=function(v){ v=v||VIEW; if(!v||!doc) return; const k=kindOf(v); if(kindBuilt===k&&(P.built||steps)) return; if(kindBuilt&&kindBuilt!==k) clear(); kindBuilt=k; P.kind=k; steps=plan(k); si=0; clearTimeout(timer);
    const go=()=>{ if(!steps) return; const t0=Date.now(); while(si<steps.length&&Date.now()-t0<6) steps[si++](); if(si>=steps.length){ steps=null; P.built=true; compile(v); } else timer=setTimeout(go,60); }; timer=setTimeout(go,30); };
  P.need=function(v){ v=v||VIEW; if(!doc) return false; const k=kindOf(v); if(kindBuilt!==k||(!P.built&&!steps)) P.warm(v); clearTimeout(timer); if(steps){ while(si<steps.length) steps[si++](); steps=null; P.built=true; compile(v); } return P.built; };
  function compile(v){ try{ const r=v&&v.renderer, sc=v&&v.scene, cam=v&&v.cam; if(r&&sc&&cam&&r.compile){ if(r.compileAsync) r.compileAsync(grp,cam,sc).catch(()=>{}); else r.compile(grp,cam,sc); } }catch(e){} }
  P.dress=function(o){ const key=[o.col,o.acc,o.num,o.name,P.kind].join("|"); if(P.dressed===key) return; P.dressed=key; if(!P.painted){ paintStatic(); P.painted=true; } paintTeam(o); };
  /* P.mood(m): the set's own light, never the scene's: "am" a cool morning before the race, "pm" the low sun after it (outdoors); the floodlit night stays white */
  P.mood=function(m){ const day=P.kind==="day", c=!day?[1,1,1]:m==="am"?[0.94,0.98,1.04]:[1.06,0.97,0.86]; mat.color.setRGB(c[0],c[1],c[2]); matF.color.setRGB(c[0]*0.98,c[1]*0.98,c[2]*0.98); };
  P.place=function(x,y,z,cx,cz){ grp.position.set(x,y,z); grp.rotation.set(0,Math.atan2(cx,cz),0); grp.updateMatrixWorld(true); INV.copy(grp.matrixWorld).invert(); FOOT[2]=0; };
  P.toWorld=function(lx,ly,lz,out){ V3.set(lx,ly,lz).applyMatrix4(grp.matrixWorld); out[0]=V3.x; out[1]=V3.y; out[2]=V3.z; return out; };
  /* ---------------- standing up: the race world hidden, the sky, the rain and the lens' glass kept ---------------- */
  const HID=new Map(); let obr=null, obrOn=false;
  function keep(o){ if(o===grp||o.isLight||o.isCamera||(o.userData&&o.userData.pitsKeep)) return true; if(o.name==="mx-rain"||(o.userData&&o.userData.wx)) return true; const m=o.material; if(m&&m.isShaderMaterial&&m.uniforms&&m.uniforms.uK&&m.uniforms.uV&&m.depthTest===false) return true; return false; }
  function hideNow(){ const v=VIEW, sc=scene; if(!sc) return; const w=v&&v.world, sky=w&&w.ctx&&w.ctx.skyMesh, rg=v&&v.R&&v.R.grp;
    const off=o=>{ if(o.visible){ if(!HID.has(o)) HID.set(o,true); o.visible=false; } };
    for(const o of sc.children){ if(o===rg||keep(o)) continue; if(w&&o===w.root){ for(const c of o.children){ if(c===sky||keep(c)||farOf(c)) continue; off(c); } continue; } off(o); } }
  function restore(){ for(const [o] of HID) o.visible=true; HID.clear(); }
  /* at night the stadium stays round the pits (its stands and their people, the wall, the light ribbons, the suites, the lamps' glow, the roof): the mood and the crowd of the place; the track, its blocks, its crew and its riders go */
  const FAR=/^mx-(stand-rows|stand-people|ribbons|suites|wall|glows)$/;
  function farOf(c){ if(P.kind!=="night") return false; if(FAR.test(c.name||"")) return true; const g=c.geometry, m=c.material; if(c.isMesh&&!c.name&&m&&m.isMeshBasicMaterial&&g){ if(!g.boundingSphere) g.computeBoundingSphere(); const r=g.boundingSphere?g.boundingSphere.radius:0; return r>100&&r<1000; } return false; }
  P.show=function(on,sc){ if(sc) scene=sc; if(!scene) return; if(on){ if(!P.built) P.need(VIEW); if(grp.parent!==scene) scene.add(grp); grp.visible=true; P.on=true; hideNow();
      if(!obrOn){ obr=scene.onBeforeRender; const own=obr; scene.onBeforeRender=function(a,b,c,d){ if(own) try{ own.call(this,a,b,c,d); }catch(e){} if(P.on) hideNow(); }; obrOn=true; } }
    else { P.on=false; if(grp.parent) grp.parent.remove(grp); restore(); if(obrOn){ scene.onBeforeRender=obr||function(){}; obr=null; obrOn=false; } } };
  /* ---------------- every frame while it stands ---------------- */
  const CR=new THREE.Vector3(), CU=new THREE.Vector3(), IQ=new THREE.Quaternion();
  P.frame=function(dt,cam){ if(!P.on||!figM) return; dt=Math.min(dt||0,0.1); t+=dt;
    /* the people who walk by: across the aisle, a rest out of the picture, back again */
    const cut=P.close!==P.close0; P.close0=P.close;
    for(const w of walkers){ if(w.wait>0){ w.wait-=dt; if(P.close&&w!==kid) w.wait=Math.max(w.wait,0.4); hideFig(w); continue; }
      if(w!==kid){ if(P.close){ const dir0=Math.cos(w.h0!=null?w.h0:w.h)>0?1:-1, edge=dir0>0?-1.05:1.75;   /* (from the right he waits out of the close picture: its right edge is the reporter's arm) */
          if(cut&&!w.stop&&(dir0>0?w.x>edge:w.x<edge)&&Math.abs(w.x)<2.4){ w.x=dir0>0?-7.4:7.4; w.wait=0.6; hideFig(w); continue; }   /* (at the cut to the close shot: one behind his head is gone) */
          if(!w.stop&&(dir0>0?w.x+w.speed*dt>=edge&&w.x<edge:w.x-w.speed*dt<=edge&&w.x>edge)){ w.stop=true; w.h0=w.h; w.o.pose="stand"; w.h=Math.atan2(-(SET.rider.z-w.z),SET.rider.x-w.x); }   /* he stops and watches the interview */
          if(w.stop){ w.pose(dt); drawFig(w); continue; } }
        else if(w.stop){ w.stop=false; w.o.pose="walk"; w.h=w.h0; w.h0=null; } }
      const dir=Math.cos(w.h)>0?1:-1; w.x+=dir*w.speed*dt; w.ph=(w.ph+w.speed*dt/1.45)%1; if(w===kid) w.ph=0;
      if(Math.abs(w.x)>7.5){ w.h=w.h===0?PI:0; w.x=Math.sign(w.x)*7.4; w.wait=3+((hash(w.o.seed+"|"+Math.floor(t))>>>4)%60)/10; if(w!==kid) w.z=w.h===0?-2.15:-1.75; hideFig(w); continue; } w.pose(dt); drawFig(w); }
    mech.pose(dt); drawFig(mech); { const J=mech.J, k=8*3; VA.set(J[k]-J[6*3],J[k+1]-J[6*3+1],J[k+2]-J[6*3+2]).normalize(); QA.setFromUnitVectors(XA,VA); Q2.setFromAxisAngle(ZA_,0.5*Math.sin(t*5.2)); QA.multiply(Q2); wrenchP.m.makeRotationFromQuaternion(QA); wrenchP.m.setPosition(J[k]+VA.x*0.03,J[k+1]+VA.y*0.03,J[k+2]+VA.z*0.03); writePart(wrenchP,J,0); }
    mate.pose(dt); drawFig(mate); if(mate.tab){ const J=mate.J; mate.tab.m.makeRotationY(mate.h+0.25); mate.tab.m.setPosition((J[21]+J[24])*0.5+0.04,(J[22]+J[25])*0.5+0.06,(J[23]+J[26])*0.5); writePart(mate.tab,J,0); }
    if(!sitter.done){ sitPose(sitter); drawFig(sitter); sitter.done=true; }
    /* the flag's cloth: a slow wave down its length */ { const a=flagP, s=MS, d=MP, n=MNo, x0=-3.3+0.02, z0=-2.35; let k=a.st; for(let j=0;j<=12;j++) for(let i=0;i<=1;i++,k++){ const v=j/12, u=i, y=3.18-v*2.75, w=0.06*Math.sin(t*1.9-v*3.1+u*0.7)*(0.3+u*0.7)+0.10*u*(1-v*0.3), xx=x0+u*0.78*(0.94+0.06*v)-0.03*v*u; const o=k*3; d[o]=xx; d[o+1]=y-(u?0.14*(1-v)*(1-v):0); d[o+2]=z0+w; n[o]=-0.18*Math.cos(t*1.9-v*3.1); n[o+1]=0; n[o+2]=1; } }
    figM.geometry.attributes.position.needsUpdate=true; figM.geometry.attributes.normal.needsUpdate=true;
    /* the moving soft things: shadows under the people, the smoke facing the lens */
    if(cam){ IQ.copy(grp.quaternion).invert().multiply(cam.quaternion); CR.set(1,0,0).applyQuaternion(IQ); CU.set(0,1,0).applyQuaternion(IQ); }
    let k=0; for(const w of [walkers[0],walkers[1],mech,mate]){ if(!w){ quad(k++,0,-50,0,0,0,0,0,0,0,0,0,0,0); continue; } const J=w.J, vis=!(w.wait>0); quad(k++,J[0],0.035,J[2],0.42,0,0,0,0,0.30,0,0,0,vis?0.42:0); }
    const gx=GRILL[0], gy=0.95, gz=GRILL[1]; for(const p of puffs){ p.age+=dt; if(p.age>p.life){ p.age=0; } const u=p.age/p.life, h=u*u*0.15+u*1.25, sz=(0.12+0.62*u)*p.s, al=0.30*sst(0,0.10,u)*(1-sst(0.25,1,u));
      const cx=gx+p.ox+0.55*u*u+0.12*Math.sin(t*0.7+p.s*7), cz=gz+p.oz+0.15*u, cy=gy+h; quad(k++,cx,cy,cz,CR.x*sz,CR.y*sz,CR.z*sz,CU.x*sz,CU.y*sz,CU.z*sz,0.70,0.70,0.72,al); }
    quad(movN-1,FOOT[0],0.03,FOOT[1],0.46,0,0,0,0,0.34,0,0,0,FOOT[2]);   /* (the rider's own shadow where his boots meet the ground) */
    if(rep){ rep.ask+=(rep.askTo-rep.ask)*Math.min(1,dt*5); rep.pose(dt); }
    mov.geometry.attributes.position.needsUpdate=true; mov.geometry.attributes.color.needsUpdate=true; };
  const FOOT=[0,0,0], INV=new THREE.Matrix4(), MT=new THREE.Vector3(), MD=new THREE.Vector3();
  /* the reporter, from the interview after its bones are written (so the very frame of a cut has him or not): on = the wide shot of an interview with words; ask = he asks (the microphone at his mouth) */
  P.rep=function(wide,ask,quiet){ P.close=!wide&&!quiet; const on=wide&&!quiet; if(!rep||!figM) return; rep.askTo=ask?1:0; if(!on){ if(rep.on){ hideFig(rep); rep.on=false; figM.geometry.attributes.position.needsUpdate=true; quad(movN-2,0,-50,0,0,0,0,0,0,0,0,0,0,0); mov.geometry.attributes.position.needsUpdate=true; mov.geometry.attributes.color.needsUpdate=true; } return; }
    const J=rep.J, k=rep.ask, ch=Math.cos(rep.h), sh=Math.sin(rep.h);
    /* where the microphone points: his mouth (asking) or the rider's chin */
    const mx=J[6]+ch*0.10, my=J[7]-0.07, mz=J[8]-sh*0.10, rx=SET.rider.x+0.06, ry=1.52, rz=SET.rider.z;
    MT.set(rx+(mx-rx)*k,ry+(my-ry)*k,rz+(mz-rz)*k); MD.set(MT.x-J[21],MT.y-J[22],MT.z-J[23]).normalize(); QA.setFromUnitVectors(UP,MD); Q2.setFromAxisAngle(UP,rep.h+0.6); QA.multiply(Q2);
    rep.mic.m.makeRotationFromQuaternion(QA); rep.mic.m.setPosition(J[21],J[22],J[23]); rep.pass.m.makeRotationY(rep.h); rep.pass.m.setPosition((J[9]+J[12])*0.5+ch*0.115,(J[10]+J[13])*0.5-0.19,(J[11]+J[14])*0.5-sh*0.115); drawFig(rep); rep.on=true; figM.geometry.attributes.position.needsUpdate=true; figM.geometry.attributes.normal.needsUpdate=true;
    quad(movN-2,J[0],0.034,J[2],0.42,0,0,0,0,0.30,0,0,0,0.42); mov.geometry.attributes.position.needsUpdate=true; mov.geometry.attributes.color.needsUpdate=true; };
  P.foot=function(wx,wz,al){ V3.set(wx,0,wz).applyMatrix4(INV); FOOT[0]=V3.x; FOOT[1]=V3.z; FOOT[2]=al==null?0.55:al; };
  function drawFig(f){ for(const p of f.parts) writePart(p,f.J,f.h); if(f.bike){ f.bike.m.makeRotationY(f.h); f.bike.m.setPosition(f.x,0,f.z); writePart(f.bike,f.J,f.h); } }
  function hideFig(f){ for(const p of f.parts) hidePart(p); }
  function sitPose(f){ f.pose(0); const J=f.J, h=f.h, c=Math.cos(h), s=Math.sin(h), L=(lx,ly,lz,k)=>{ J[k*3]=f.x+lx*c+lz*s; J[k*3+1]=ly; J[k*3+2]=f.z-lx*s+lz*c; };
    L(-0.05,0.55,0,0); L(-0.10,1.05,0,1); L(-0.06,1.24,0,2); L(-0.12,1.00,-0.19,3); L(-0.12,1.00,0.19,4); L(-0.05,0.53,-0.1,9); L(-0.05,0.53,0.1,10); L(0.38,0.56,-0.11,11); L(0.38,0.56,0.11,12); L(0.42,0.10,-0.12,13); L(0.45,0.10,0.13,14); L(0.6,0.05,-0.12,15); L(0.62,0.05,0.13,16);
    L(-0.02,0.76,-0.25,5); L(-0.02,0.76,0.25,6); L(0.20,0.66,-0.20,7); L(0.22,0.66,0.20,8); }
  /* a merged piece for the others (the microphone, the towel): [[geometry, matrix, colour, uv rect]] -> geometry with colours and uvs, for P.mat */
  P.merge=function(list){ const a=new Acc(false); for(const e of list) a.add(e[0],e[1]||null,e[2]||[1,1,1],e[3]||null); return a.geo(); };
  P.dispose=function(){ P.show(false); clear(); };
  return P;
}
