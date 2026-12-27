/* MOTOCROSS WAR 3D - THE STARTING GATE ITSELF (the audit of the start, 2026-12-27: "the metal gate looks like a white picket plank"; "make it the real thing: bars that fall toward the rider or away, per era,
   a starter's box, the 30-second board").
   Four things, all small and merged so that the gate costs what it cost before (the plates, the pad, the steel, the board: 4 draw calls):
     1. THE PLATES (1990 and after, and every year the race does not name): one steel plate per gate place in the rider's pitch, hinged at the lower edge, dark steel with a worn yellow top band, a white number sticker
        (the place's number) on both faces, rubber at the foot; a hinge pipe and two end frames stand under them. When the gate drops they fall BACKWARD, toward the riders, flat under the front wheels (the gate team: THE FALL, below).
     2. 1980 to 1989: a low galvanised bar of plates without the sticker and without the paint, the same fall. Before 1980: no plates: a RUBBER BAND at the height of the front wheel's hub between two posts, which the
        starter's man lets go and which swings out of the way along the edge of the strip.
     3. THE STARTER'S STAND: a small steel platform with a ladder and a rail beside the strip, a little ahead of the row (parts of the gate's steel: they sink with it). The starter on it is one of the crew
        (package 9: r3d-crew.js draws him, a jointed man in a vest and a cap who holds the board up and turns to watch the field go; gateNow() tells it where the stand is and what the board does).
     4. THE 30-SECOND BOARD: a red board with a white 30 on a pole in the starter's hand, face to the riders; at "sideways" it is turned edge-on; for the revs and the drop it is down. board(stage) with the booth's stage names
        ("board", "side", anything else = down). No random, nothing allocated per frame (set() and board() only turn two objects).
   gateSteel(o) -> {plates: Mesh | null (the hinged meshes: the page's pads), statics: [geometry], board: Mesh | null, set(a), fall(t, rs, RST, gate) (the plates only), stage(name), stand: [x, y, z] (the gate's own frame: where the starter's feet are), now: the stage}
   gateNow() -> the gate built last (r3d-crew.js)
   o = {THREE, util: {paint, merge, xf, lin, canvas, tex}, steelPart (r3d-world.js's baked-shade part), slots, pad, gw, year, hw (the strip's half width), ground(lat) -> metres to the ground under the stand}.
   ES module. */
const PI=Math.PI;
let ATLAS=null, LAST=null;
export function gateNow(){ return LAST; }
/* the plates' art: 8 x 8 cells of 128 x 64 pixels; cell 0 plain worn steel, cell 1 the same with the yellow band, cells 8 to 63 the numbers 1 to 56 on a white sticker */
function atlas(U,THREE){
  if(ATLAS) return ATLAS; const cw=128, ch=64, c=U.canvas(cw*8,ch*8), x=c.getContext("2d");
  let s=7; const R=()=>{ s=(s*16807)%2147483647; return s/2147483647; };
  const cell=(i,n,band)=>{ const ox=(i%8)*cw, oy=Math.floor(i/8)*ch; x.save(); x.beginPath(); x.rect(ox,oy,cw,ch); x.clip(); x.translate(ox,oy);
    x.fillStyle="#6b6e75"; x.fillRect(0,0,cw,ch); for(let k=0;k<70;k++){ x.fillStyle="rgba("+(R()<0.5?"255,255,255":"0,0,0")+","+(0.03+R()*0.07).toFixed(3)+")"; x.fillRect(R()*cw,R()*ch,6+R()*40,1+R()*2); }   /* brushed steel */
    x.fillStyle="#2c2e33"; x.fillRect(0,ch-9,cw,9);   /* the rubber at the foot */
    if(band){ x.fillStyle="#e2ae14"; x.fillRect(0,0,cw,13); x.fillStyle="rgba(0,0,0,.18)"; for(let k=0;k<5;k++) x.fillRect(R()*cw,R()*12,4+R()*18,1+R()*2); x.fillStyle="rgba(20,20,22,.55)"; x.fillRect(0,13,cw,2); }
    if(n){ x.fillStyle="#f1efe8"; x.fillRect(34,19,60,30); x.strokeStyle="rgba(0,0,0,.45)"; x.lineWidth=1.5; x.strokeRect(34.5,19.5,59,29); x.fillStyle="#141416"; x.font="800 27px Arial,Helvetica,sans-serif"; x.textAlign="center"; x.textBaseline="middle"; x.fillText(String(n),64,35.5); }
    x.fillStyle="rgba(120,80,40,.16)"; for(let k=0;k<6;k++) x.fillRect(R()*cw,ch-24+R()*14,10+R()*30,2+R()*5);   /* dirt thrown up from the front */
    x.restore(); };
  cell(0,0,false); cell(1,0,true); for(let n=1;n<=56;n++) cell(7+n,n,true);
  const t=U.tex(c,true); t.anisotropy=2; ATLAS=t; return t; }
let BTEX=null;
function boardTex(U){ if(BTEX) return BTEX; const c=U.canvas(256,200), x=c.getContext("2d"); x.fillStyle="#c91f2a"; x.fillRect(0,0,256,200); x.fillStyle="#f4f1e8"; x.fillRect(0,0,256,10); x.fillRect(0,190,256,10); x.fillRect(0,0,10,200); x.fillRect(246,0,10,200);
  x.fillStyle="#f4f1e8"; x.font="900 132px Arial,Helvetica,sans-serif"; x.textAlign="center"; x.textBaseline="middle"; x.fillText("30",128,92); x.font="700 30px Arial,Helvetica,sans-serif"; x.fillText("SECONDS",128,170);
  BTEX=U.tex(c,true); return BTEX; }
/* ---- THE FALL (the gate team, 2026-12-27; the owner: "the gate falls backward toward the riders in a quarter of a second ... everybody moves within 0.1 s") ----
   The plates are hinged at their back lower edge and fall BACKWARD, toward the riders, on the RACE clock (t = the race's seconds since the drop: what the riders ride on, so a slow device and a slowed replay see the plates and the
   launch together): slow off the latch, fastest as they land (a falling plate), flat after FALL s, then a small bounce on the dirt. The front tyre stands right behind its plate (GATE_AT), so a plate falls onto it: it leans on the
   tyre, is pushed back a little as the bike moves off, and is slapped flat under the wheel as the tyre reaches it (within 10 cm of the bike's travel, about 0.05 s: the only moment a plate and a tyre are drawn through each other).
   Every plate is turned in the mesh's own vertices from the copy made at build: one draw call as before, nothing allocated in a frame, nothing done once all of them lie still.
   GATE_AT: metres along the start from the riders' line (the middle of the front row's bikes) to the gate's foot: the front tyre (0.74 + 0.35 m ahead of a bike's middle) stands 0.1 m behind its plate (the gate stood 2 m
   ahead, the tyres 0.9 m short of it: "lined up on the gate" from far away, not from the low cameras); race3d.js courseOf moves the view's gate there, so everything that stands by the gate (r3d-world.js, r3d-gatecrew.js, the
   start strip's ruts) moves with it. fall(t, rs, RST, gate): race3d.js every frame of the race (rs, RST: its riders and their drawn states) -> how far the fall is (0 .. 1) */
export const GATE_AT=1.15;
const FALL=0.25, RT=0.35, AX=0.74, HALF=PI/2, SL=0.03, SW=0.10;
function fallAng(t){ if(t<=0) return 0; if(t<FALL){ const u=t/FALL; return HALF*u*u; } const b=t-FALL; return b<0.13?HALF-0.12*Math.sin(PI*b/0.13):b<0.2?HALF-0.035*Math.sin(PI*(b-0.13)/0.07):HALF; }
/* the angle (from upright, toward the rider) at which a plate of length L hinged at the origin meets a tyre whose middle is at (cx, cy) (cx < 0: behind the hinge); HALF = it never does */
function meet(cx,cy,L){ const d=Math.hypot(cx,cy); if(cx>=0||d<=RT) return HALF; const ph=Math.atan2(-cx,cy), tl=Math.sqrt(d*d-RT*RT); let tc=HALF; if(tl<=L) tc=ph-Math.asin(RT/d); else { const kq=(L*L+d*d-RT*RT)/(2*L*d); if(kq<1) tc=ph-Math.acos(kq); } return tc<0.02?0.02:tc>HALF?HALF:tc; }
function fallOf(out,g,slots,pad,gw,hx,hy,L){
  const pos=g.attributes.position, nor=g.attributes.normal, P0=Float32Array.from(pos.array), N0=Float32Array.from(nor.array), ang=new Float32Array(slots).fill(-1), map=new Int16Array(slots).fill(-1);
  const cx0=new Float32Array(slots), cy0=new Float32Array(slots), gap=new Float32Array(slots), aS=new Float32Array(slots), per=pos.count/slots*3; let mapped=false, done=false;
  function turn(k,a){ if(Math.abs(ang[k]-a)<2e-4) return false; ang[k]=a; const c=Math.cos(a), s=Math.sin(a), pa=pos.array, na=nor.array;
    for(let j=k*per,e=j+per;j<e;j+=3){ const dx=P0[j]-hx, dy=P0[j+1]-hy, nx=N0[j], ny=N0[j+1]; pa[j]=hx+dx*c-dy*s; pa[j+1]=hy+dx*s+dy*c; na[j]=nx*c-ny*s; na[j+1]=nx*s+ny*c; } return true; }
  function all(a){ let ch=false; for(let k=0;k<slots;k++) ch=turn(k,a)||ch; if(ch){ pos.needsUpdate=true; nor.needsUpdate=true; } }
  /* which rider stands at which plate and where his front tyre is (once, at the drop): cx0, cy0 = the tyre's middle from the hinge, gap = from the tyre to the plate, aS = the plate's angle on the tyre when the slap begins */
  function mapRiders(rs,RST,st){ const c=Math.cos(st.th), s=Math.sin(st.th); map.fill(-1);
    for(let i=0;i<rs.length;i++){ const r=rs[i], q=RST[i]; if(!q||r.gone||(r.D||0)<-0.5) continue; const dx=q.x-st.x, dz=q.z-st.z, f=dx*c+dz*s, l=-dx*s+dz*c, k=Math.floor((l+gw/2)/pad); if(k<0||k>=slots||map[k]>=0) continue;
      const cx=f+AX-0.075-hx, cy=(q.y||0)-st.y+RT-hy; if(meet(cx,cy,L)>=HALF) continue; map[k]=i; cx0[k]=cx; cy0[k]=cy; gap[k]=Math.max(SL,-cx-RT); aS[k]=meet(cx+gap[k]-SL,cy,L); }
    mapped=true; }
  out.set=function(a){ done=false; mapped=false; all(a*HALF); };
  out.fall=function(t,rs,RST,st){ if(!(t>0)){ if(!mapped&&rs&&RST&&st) mapRiders(rs,RST,st); all(0); done=false; return 0; }
    if(done) return 1; if(!mapped&&rs&&RST&&st) mapRiders(rs,RST,st);
    const fa=fallAng(t); let ch=false, still=t>FALL+0.2;
    for(let k=0;k<slots;k++){ let a=fa; const i=map[k];
      if(i>=0&&rs[i]){ const adv=Math.max(0,rs[i].D||0), b=adv-(gap[k]-SL); let cap;
        if(b<0) cap=meet(cx0[k]+adv,cy0[k],L);   /* leaning on his tyre, pushed back a little as it comes */
        else { const u=b>=SW?1:b/SW; cap=aS[k]+(HALF-aS[k])*u*u; }   /* the slap: flat under the wheel */
        if(cap<a){ a=cap; still=false; } }
      ch=turn(k,a)||ch; }
    if(ch){ pos.needsUpdate=true; nor.needsUpdate=true; } if(still) done=true; return t>=FALL?1:t/FALL; };
}
export function gateSteel(o){
  const THREE=o.THREE, U=o.util, y=o.year|0, slots=o.slots, pad=o.pad, gw=o.gw, steelPart=o.steelPart, lin=U.lin, out={plates:null,statics:[],board:null,set(){},stage(){},stand:null,now:""}; LAST=out;
  const box=(w,h,d,x,yy,z,rgb,k)=>steelPart(new THREE.BoxGeometry(w,h,d).translate(x,yy,z),rgb,k||1), steel=lin("#2c2f3a"), dark=lin("#1d1f24"), zinc=lin("#8d9096");
  const band=y>0&&y<1980, low=y>0&&y<1990&&!band;
  /* ---- the plates / the bar / the band ---- */
  if(!band){
    const ph=low?0.34:0.5, th=0.045, w=pad-0.06, P=[], A=[], N=[], C=[], I=[]; let v=0;
    const face=(a,b,c,d,nx,ny,nz,cell,sh)=>{ const u0=(cell%8)/8, v0=1-(Math.floor(cell/8)+1)/8, du=1/8, dv=1/8, uv=[[u0,v0],[u0+du,v0],[u0+du,v0+dv],[u0,v0+dv]]; [a,b,c,d].forEach((p,i)=>{ P.push(p[0],p[1],p[2]); N.push(nx,ny,nz); A.push(uv[i][0],uv[i][1]); C.push(sh,sh,sh); }); I.push(v,v+1,v+2,v,v+2,v+3); v+=4; };
    for(let k=0;k<slots;k++){ const z=-gw/2+pad*(k+0.5), z0=z-w/2, z1=z+w/2, x1=0, x0=-th, y0=0.02, y1=y0+ph, tone=(low?1.05:0.9)+((k*37)%11)/60, cellF=low?0:(8+(k%56)), cellS=low?0:1;
      /* (local x: forward; the face toward the riders is -x, the one the front lenses see +x; the front cell numbers read the right way round from either side) */
      face([x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],1,0,0,low?0:7+(k%56)+1,tone);
      face([x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0],-1,0,0,low?0:7+(k%56)+1,tone*0.92);
      face([x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0],0,1,0,low?0:1,tone*1.1);
      face([x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1],0,-1,0,0,0.5);
      face([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],0,0,1,cellS,tone*0.8);
      face([x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0],0,0,-1,cellS,tone*0.8); }
    const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(P,3)); g.setAttribute("normal",new THREE.Float32BufferAttribute(N,3)); g.setAttribute("uv",new THREE.Float32BufferAttribute(A,2)); g.setAttribute("color",new THREE.Float32BufferAttribute(C,3)); g.setIndex(I);
    const m=new THREE.MeshLambertMaterial({map:atlas(U,THREE),vertexColors:true,side:THREE.DoubleSide}); m.userData.keepMaps=true;   /* (the atlas is shared: never freed with a gate) */
    const mesh=new THREE.Mesh(g,m); mesh.position.set(0.075,0.0,0); mesh.frustumCulled=false; out.plates=mesh;
    fallOf(out,g,slots,pad,gw,-th,0.02,ph);   /* (the gate team: they fall BACKWARD now, toward the riders, each plate on its own: below) */
    /* the hinge pipe along the foot, the end frames, a rail on the dirt IN FRONT of the plates, the latch's (they fall back toward the riders, so nothing stands behind them) */
    out.statics.push(U.xf(steelPart(new THREE.CylinderGeometry(0.045,0.045,gw+0.4,8,1,true).rotateX(PI/2),dark,1),0.075,0.045,0,0,0,0));
    for(const sd of [-1,1]){ out.statics.push(box(0.1,0.62,0.1,0.13,0.31,sd*(gw/2+0.08),steel), box(0.46,0.08,0.12,0.3,0.07,sd*(gw/2+0.08),steel)); }
    out.statics.push(box(0.06,0.06,gw+0.2,0.2,0.05,0,zinc,0.85));
  } else {
    /* the rubber band: a flat strip of black rubber at the hub's height from the post on the left to the post on the right; it swings away round the left post */
    const bg=new THREE.BoxGeometry(gw+0.4,0.05,0.012); bg.translate((gw+0.4)/2,0,0); const mesh=new THREE.Mesh(bg,new THREE.MeshLambertMaterial({color:0x14100d})); mesh.position.set(0.05,0.52,gw/2+0.2); mesh.rotation.y=PI/2; mesh.frustumCulled=false;
    /* (the strip lies along z: its local x runs along z after the turn; the swing is a turn about the post) */
    out.plates=mesh; out.set=function(a){ mesh.rotation.y=PI/2-a*1.45; mesh.position.y=0.52-a*0.46; };
    for(const sd of [-1,1]) out.statics.push(box(0.1,0.9,0.1,0.05,0.45,sd*(gw/2+0.2),lin("#5a3a22")), box(0.4,0.06,0.3,0.05,0.03,sd*(gw/2+0.2),lin("#5a3a22")));
  }
  /* ---- the starter's stand and the starter ---- */
  const sd=1, zs=gw/2+2.5+0.0, xs=1.5, hs=0.95, S=out.statics, wood=lin("#8a8d93");
  for(const ax of [-0.5,0.5]) for(const az of [-0.5,0.5]) S.push(box(0.07,hs,0.07,xs+ax,hs/2,zs+az,steel));
  S.push(box(1.2,0.07,1.2,xs,hs,zs,zinc,0.95));
  S.push(box(0.04,0.04,1.2,xs-0.58,hs+0.55,zs,steel), box(0.04,0.04,1.2,xs+0.58,hs+0.55,zs,steel), box(1.2,0.04,0.04,xs,hs+0.55,zs+0.58,steel), box(0.04,0.55,0.04,xs-0.58,hs+0.27,zs+0.58,steel), box(0.04,0.55,0.04,xs+0.58,hs+0.27,zs+0.58,steel), box(0.04,0.55,0.04,xs-0.58,hs+0.27,zs-0.58,steel), box(0.04,0.55,0.04,xs+0.58,hs+0.27,zs-0.58,steel));
  S.push(box(0.04,hs+0.3,0.5,xs+0.4,0.5,zs-0.8,steel,0.9).rotateZ(0)); for(let r=0;r<4;r++) S.push(box(0.05,0.04,0.46,xs+0.4+0.02,0.2+r*0.23,zs-0.8,zinc));
  out.stand=[xs,hs+0.04,zs];   /* (package 9: the man on it is r3d-crew.js's: the box figure that stood here is gone) */
  /* ---- the board: a red 30 on a pole, a hand above the man's head, face to the riders (-x), turned edge-on at "side", down otherwise ---- */
  if(y===0||y>=1972){
    const grp=new THREE.Group(), pole=new THREE.Mesh(new THREE.CylinderGeometry(0.018,0.018,1.5,5),new THREE.MeshLambertMaterial({color:0x30323a})), bm=new THREE.MeshBasicMaterial({map:boardTex(U)}); bm.userData.keepMaps=true;
    /* (package 9) both faces read 30: the back is the same plane turned round (from behind its picture runs the right way), one geometry, no mirrored 03 */
    const bf=new THREE.PlaneGeometry(1.0,0.78), bb=new THREE.PlaneGeometry(1.0,0.78).rotateY(PI), bg2=new THREE.BufferGeometry(), cat=k=>{ const a=bf.attributes[k].array, b=bb.attributes[k].array, c=new Float32Array(a.length+b.length); c.set(a); c.set(b,a.length); return new THREE.BufferAttribute(c,bf.attributes[k].itemSize); };
    for(const k of ["position","normal","uv"]) bg2.setAttribute(k,cat(k)); { const i0=Array.from(bf.index.array), n0=bf.attributes.position.count; bg2.setIndex(i0.concat(Array.from(bb.index.array).map(v=>v+n0))); } bf.dispose(); bb.dispose();
    const bd=new THREE.Mesh(bg2,bm); bd.position.set(0,0.95,0); bd.rotation.y=-PI/2;   /* (the plane faces -x: the riders) */
    pole.position.set(0,0.2,0); grp.add(pole,bd); grp.position.set(xs-0.02,hs+0.04+2.0,zs+0.36); grp.visible=false; grp.frustumCulled=false; out.board=grp;
    out.stage=function(name){ out.now=name||""; if(name==="board"){ grp.visible=true; grp.rotation.y=0; } else if(name==="side"){ grp.visible=true; grp.rotation.y=PI/2; } else grp.visible=false; };
  }
  return out; }
