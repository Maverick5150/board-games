/* MOTOCROSS WAR 3D - THE STARTING GATE ITSELF (the audit of the start, 2026-12-27: "the metal gate looks like a white picket plank"; "make it the real thing: bars that fall toward the rider or away, per era,
   a starter's box, the 30-second board").
   Four things, all small and merged so that the gate costs what it cost before (the plates, the pad, the steel, the board: 4 draw calls):
     1. THE FRAMES (1990 and after, and every year the race does not name): one welded frame of square steel tube per gate place: a top tube with worn yellow paint, a middle and a foot tube, uprights, a small white plate with the
        place's number. One sees the front wheels through it (it was a closed plate, a wall in front of the wheels). When the gate drops the frames fall BACK, TOWARD THE RIDER, flat on the ground, and he rides over them: that is how
        every gate since about 1990 works: whoever goes too early holds it up with his own front wheel. The front tyres stand a hand (10 cm) behind them, as on television: a frame falls onto its
        rider's tyre and is pushed flat under it (the gate team: THE FALL, below).
     2. 1980 to 1989: a low galvanised bar on short uprights that falls FORWARD, away from the rider; the wheels stand right at it. Before 1980: a RUBBER BAND at the height of the front wheel's hub between two posts, which the
        starter's man lets go and which swings out of the way along the edge of the strip. out.shift = how far the whole gate stands from the course's own mark, so that the front wheels are at it (m, drawing only).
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
  cell(0,0,false); cell(1,0,true);
  /* 2: yellow paint worn down to the steel at the edges, mud along the foot; 3: galvanised steel */
  const skin=(i,base,wear,n,mud)=>{ const ox=(i%8)*cw, oy=Math.floor(i/8)*ch; x.save(); x.beginPath(); x.rect(ox,oy,cw,ch); x.clip(); x.translate(ox,oy); x.fillStyle=base; x.fillRect(0,0,cw,ch);
    for(let k=0;k<n;k++){ x.fillStyle=wear[(R()*wear.length)|0]; x.globalAlpha=0.10+0.45*R(); x.fillRect(R()*cw,R()*ch,2+R()*16,1+R()*3); } x.globalAlpha=1;
    for(let k=0;k<mud;k++){ const r=1+R()*4; x.fillStyle="rgba(74,50,32,"+(0.25+R()*0.5).toFixed(2)+")"; x.beginPath(); x.arc(R()*cw,ch*(0.35+0.65*R()),r,0,7); x.fill(); } x.restore(); };
  skin(2,"#d2a015",["#8a7a4a","#5d5f64","#f0c640","#3b3a36"],60,5); skin(3,"#85898e",["#a4a8ac","#6b6e73","#4e5054","#7a6a55"],90,7); for(let n=1;n<=56;n++) cell(7+n,n,true);
  const t=U.tex(c,true); t.anisotropy=2; ATLAS=t; return t; }
let BTEX=null;
function boardTex(U){ if(BTEX) return BTEX; const c=U.canvas(256,200), x=c.getContext("2d"); x.fillStyle="#c91f2a"; x.fillRect(0,0,256,200); x.fillStyle="#f4f1e8"; x.fillRect(0,0,256,10); x.fillRect(0,190,256,10); x.fillRect(0,0,10,200); x.fillRect(246,0,10,200);
  x.fillStyle="#f4f1e8"; x.font="900 132px Arial,Helvetica,sans-serif"; x.textAlign="center"; x.textBaseline="middle"; x.fillText("30",128,92); x.font="700 30px Arial,Helvetica,sans-serif"; x.fillText("SECONDS",128,170);
  BTEX=U.tex(c,true); return BTEX; }
/* ---- THE FALL (the gate team, 2026-12-27; the owner: "the gate falls backward toward the riders in a quarter of a second ... everybody moves within 0.1 s") ----
   The frames are hinged at their foot and fall BACKWARD, toward the riders, on the RACE clock (t = the race's seconds since the drop: what the riders ride on, so a slow device and a slowed replay see the plates and the
   launch together): slow off the latch, fastest as they land (a falling plate), flat after FALL s, then a small bounce on the dirt. The front tyre stands a hand behind its frame (out.shift), so a frame falls onto it: it leans on the
   tyre, is pushed back a little as the bike moves off, and is slapped flat under the wheel as the tyre reaches it (within 10 cm of the bike's travel, about 0.05 s: the only moment a frame and a tyre are drawn through each other).
   Every frame is turned in the mesh's own vertices from the copy made at build: one draw call as before, nothing allocated in a frame, nothing done once all of them lie still. The 1980s bar falls forward and the
   band swings away on their own clock (set). fall(t, rs, RST, gate): race3d.js every frame of the race (rs, RST: its riders and their drawn states) -> how far the fall is, as set(a) counts it (0 .. 1: the shadow's) */
const FALL=0.25, RT=0.35, WR=0.34, AX=0.74, HALF=PI/2, SL=0.03, SW=0.10;   /* (RT: the tyre and a centimetre) */
function fallAng(t){ if(t<=0) return 0; if(t<FALL){ const u=t/FALL; return HALF*u*u; } const b=t-FALL; return b<0.13?HALF-0.12*Math.sin(PI*b/0.13):b<0.2?HALF-0.035*Math.sin(PI*(b-0.13)/0.07):HALF; }
/* the angle (from upright, toward the rider) at which a plate of length L hinged at the origin meets a tyre whose middle is at (cx, cy) (cx < 0: behind the hinge); HALF = it never does */
function meet(cx,cy,L,R){ const d=Math.hypot(cx,cy); if(cx>=0||d<=R) return HALF; const ph=Math.atan2(-cx,cy), tl=Math.sqrt(d*d-R*R); let tc=HALF; if(tl<=L) tc=ph-Math.asin(R/d); else { const kq=(L*L+d*d-R*R)/(2*L*d); if(kq<1) tc=ph-Math.acos(kq); } return tc<0.02?0.02:tc>HALF?HALF:tc; }
function fallOf(out,g,slots,pad,gw,mx,my,L,th){   /* (mx, my: the hinge, the mesh's origin in the gate's frame; L: the frame's height above it; th: its back face from the hinge line) */
  const R=RT+th, mesh0=out.plates;
  const pos=g.attributes.position, nor=g.attributes.normal, P0=Float32Array.from(pos.array), N0=Float32Array.from(nor.array), ang=new Float32Array(slots).fill(-1), map=new Int16Array(slots).fill(-1);
  const cx0=new Float32Array(slots), cy0=new Float32Array(slots), gap=new Float32Array(slots), aS=new Float32Array(slots), f0=new Float32Array(slots), per=pos.count/slots*3; let mapped=false, done=false;
  function turn(k,a){ if(Math.abs(ang[k]-a)<2e-4) return false; ang[k]=a; const c=Math.cos(a), s=Math.sin(a), pa=pos.array, na=nor.array;
    for(let j=k*per,e=j+per;j<e;j+=3){ const dx=P0[j], dy=P0[j+1], nx=N0[j], ny=N0[j+1]; pa[j]=dx*c-dy*s; pa[j+1]=dx*s+dy*c; na[j]=nx*c-ny*s; na[j+1]=nx*s+ny*c; } return true; }
  function all(a){ let ch=false; for(let k=0;k<slots;k++) ch=turn(k,a)||ch; if(ch){ pos.needsUpdate=true; nor.needsUpdate=true; } }
  /* which rider stands at which plate and where his front tyre is (once, at the drop): cx0, cy0 = the tyre's middle from the hinge, gap = from the tyre to the plate, aS = the plate's angle on the tyre when the slap begins */
  function mapRiders(rs,RST,st){ const c=Math.cos(st.th), s=Math.sin(st.th); map.fill(-1);
    for(let i=0;i<rs.length;i++){ const r=rs[i], q=RST[i]; if(!q||r.gone||(r.D||0)<-0.5) continue; const dx=q.x-st.x, dz=q.z-st.z, f=dx*c+dz*s, l=-dx*s+dz*c, k=Math.floor((l+gw/2)/pad); if(k<0||k>=slots||map[k]>=0) continue;
      const cx=f+AX-mx, cy=(q.y||0)-0.02+WR-(st.y+0.01+my); if(meet(cx,cy,L,R)>=HALF) continue; map[k]=i; f0[k]=f; cx0[k]=cx; cy0[k]=cy; gap[k]=Math.max(SL,-cx-R); aS[k]=meet(cx+gap[k]-SL,cy,L,R); }
    mapped=true; }
  const base=out.set; out.set=function(a){ done=false; mapped=false; all(0); base(a); };   /* (set: the frames' own turn of the mesh, for the replay and the pictures) */
  out.fall=function(t,rs,RST,st){ if(mesh0.rotation.z!==0) mesh0.rotation.z=0; if(!(t>0)){ if(!mapped&&rs&&RST&&st) mapRiders(rs,RST,st); all(0); done=false; return 0; }
    if(done) return 1; if(!mapped&&rs&&RST&&st) mapRiders(rs,RST,st);
    const fa=fallAng(t), ct=Math.cos(st.th), sn=Math.sin(st.th); let ch=false, still=t>FALL+0.2;
    for(let k=0;k<slots;k++){ let a=fa; const i=map[k];
      const q=i>=0?RST[i]:null; if(q){ const adv=Math.max(0,(q.x-st.x)*ct+(q.z-st.z)*sn-f0[k]), b=adv-(gap[k]-SL); let cap;   /* (adv: how far his bike has come, as drawn) */
        if(b<0) cap=meet(cx0[k]+adv,cy0[k],L,R);   /* leaning on his tyre, pushed back a little as it comes */
        else { const u=b>=SW?1:b/SW; cap=aS[k]+(HALF-aS[k])*u*u; }   /* the slap: flat under the wheel */
        if(cap<a){ a=cap; still=false; } }
      ch=turn(k,a)||ch; }
    if(ch){ pos.needsUpdate=true; nor.needsUpdate=true; } if(still) done=true; return t>=FALL+0.2?1:t>=FALL?0.62+0.38*(t-FALL)/0.2:0.62*t/FALL; };
}
export function gateSteel(o){
  const THREE=o.THREE, U=o.util, y=o.year|0, slots=o.slots, pad=o.pad, gw=o.gw, steelPart=o.steelPart, lin=U.lin, out={plates:null,statics:[],board:null,set(){},stage(){},stand:null,now:"",shift:0,ht:0}; LAST=out;
  const box=(w,h,d,x,yy,z,rgb,k)=>steelPart(new THREE.BoxGeometry(w,h,d).translate(x,yy,z),rgb,k||1), steel=lin("#2c2f3a"), dark=lin("#1d1f24"), zinc=lin("#8d9096");
  const band=y>0&&y<1980, low=y>0&&y<1990&&!band;
  /* ---- the frames / the bar / the band ---- */
  if(!band){
    const HT=low?0.40:0.52, w=pad-0.055, P=[], A=[], N=[], C=[], I=[]; let v=0;
    const face=(a,b,c,d,nx,ny,nz,uv,sh)=>{ [a,b,c,d].forEach((p,i)=>{ P.push(p[0],p[1],p[2]); N.push(nx,ny,nz); A.push(uv[i][0],uv[i][1]); C.push(sh,sh,sh); }); I.push(v,v+1,v+2,v,v+2,v+3); v+=4; };
    const cellUV=(cell,u0,v0,u1,v1)=>{ const cx=(cell%8)/8, cy=1-(Math.floor(cell/8)+1)/8, q=(u,w2)=>[cx+(u*0.96+0.02)/8,cy+(w2*0.92+0.04)/8]; return [q(u0,v0),q(u1,v0),q(u1,v1),q(u0,v1)]; };
    /* a bar from (x0,y0,z0) to (x1,y1,z1): four long faces, no ends; al: which way it runs ("z" across the track, "y" up) */
    const bar=(x0,x1,y0,y1,z0,z1,al,cell,sh,o2)=>{ const u=cellUV(cell,o2,0,Math.min(1,o2+0.6),1), a=al==="z";
      face([x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],1,0,0,u,sh); face([x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0],-1,0,0,u,sh*0.96);
      if(a){ face([x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0],0,1,0,u,sh*1.12); face([x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1],0,-1,0,u,sh*0.45); }
      else { face([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],0,0,1,u,sh*0.80); face([x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0],0,0,-1,u,sh*0.80); } };
    for(let k=0;k<slots;k++){ const z=-gw/2+pad*(k+0.5), z0=z-w/2, z1=z+w/2, tn=0.92+((k*37)%11)/70, o2=((k*7)%5)*0.08, T=low?3:2, B=low?3:0;
      bar(-0.05,0,HT-0.05,HT,z0,z1,"z",T,(low?0.95:0.98)*tn,o2);                                   /* the top tube */
      if(!low) bar(-0.043,-0.007,0.235,0.271,z0+0.04,z1-0.04,"z",B,0.62*tn,o2);                      /* the middle one */
      bar(-0.05,0,0.03,0.075,z0,z1,"z",B,(low?0.80:0.55)*tn,o2);                                     /* the foot */
      for(const e of [z0,z1-0.045]) bar(-0.048,-0.002,0.075,HT-0.05,e,e+0.045,"y",B,(low?0.86:0.66)*tn,o2);
      const m=low?1:4; for(let q=1;q<=m;q++){ const c=z0+0.0225+(w-0.045)*q/(m+1); bar(-0.036,-0.012,0.075,HT-0.05,c-0.014,c+0.014,"y",B,(low?0.80:0.60)*tn,o2); }
      if(!low){ const uv=(()=>{ const c=8+(k%56), cx=(c%8)/8, cy=1-(Math.floor(c/8)+1)/8, q=(u,h)=>[cx+u/1024,cy+(64-h)/512]; return [q(35,48),q(93,48),q(93,20),q(35,20)]; })(), pw=0.115, y0=0.300, y1=0.412;   /* (the place's number: the sticker of the atlas on a small plate of its own, readable from both sides) */
        face([0.006,y0,z+pw],[0.006,y0,z-pw],[0.006,y1,z-pw],[0.006,y1,z+pw],1,0,0,uv,0.92*tn); face([-0.056,y0,z-pw],[-0.056,y0,z+pw],[-0.056,y1,z+pw],[-0.056,y1,z-pw],-1,0,0,uv,0.88*tn); } }
    const PY=0.05; for(let i=1;i<P.length;i+=3) P[i]-=PY;   /* (the hinge: a pipe at the foot; the fallen frame lies on the ground, not in it) */
    const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(P,3)); g.setAttribute("normal",new THREE.Float32BufferAttribute(N,3)); g.setAttribute("uv",new THREE.Float32BufferAttribute(A,2)); g.setAttribute("color",new THREE.Float32BufferAttribute(C,3)); g.setIndex(I);
    const m=new THREE.MeshLambertMaterial({map:atlas(U,THREE),vertexColors:true}); m.userData.keepMaps=true;   /* (the atlas is shared: never freed with a gate) */
    const mesh=new THREE.Mesh(g,m); mesh.name="mx-gate"; mesh.position.set(0.075,PY,0); out.plates=mesh; g.computeBoundingSphere(); g.boundingSphere.radius+=0.6;   /* (it turns about its foot: drawn only while somebody looks at it) */
    /* a = 0 up, 1 down: the fall itself is quick and hard, then it jumps once, a hand high, and lies still */
    const dir=low?-1:1; out.set=function(a){ const f=Math.min(1,a/0.62), h=a>0.62&&a<1?0.055*Math.sin((a-0.62)/0.38*PI):0; mesh.rotation.z=dir*PI*(0.5*f*f-h); };
    if(!low) fallOf(out,g,slots,pad,gw,0.075,PY,HT-PY,0.05);   /* (the gate team: the frames fall on the race clock, each onto its own rider's tyre: THE FALL, above) */
    out.ht=HT; out.shift=low?-0.865:-0.85;   /* (tyre to bar, tyre to frame: about 10 cm, as on television; a frame that falls onto its tyre is THE FALL's) */
    /* the pipe it hangs on along the foot, a flat sill under it, the two end posts with the cylinder that lets it go */
    out.statics.push(U.xf(steelPart(new THREE.CylinderGeometry(0.030,0.030,gw+0.4,7,1,true).rotateX(PI/2),dark,1),0.10,0.03,0,0,0,0), box(0.16,0.012,gw+0.3,0.13,0.008,0,zinc,0.55));
    for(const sd of [-1,1]) out.statics.push(box(0.10,HT+0.08,0.10,0.10,(HT+0.08)/2,sd*(gw/2+0.10),steel), box(0.62,0.07,0.14,-0.08,0.05,sd*(gw/2+0.10),steel), box(0.34,0.10,0.10,-0.16,0.16,sd*(gw/2+0.11),low?zinc:lin("#8a2a1e"),0.9));
  } else {
    /* the rubber band: a flat strip of black rubber at the hub's height from the post on the left to the post on the right; it swings away round the left post */
    const bg=new THREE.BoxGeometry(gw+0.4,0.05,0.012); bg.translate((gw+0.4)/2,0,0); const mesh=new THREE.Mesh(bg,new THREE.MeshLambertMaterial({color:0x14100d})); mesh.position.set(0.05,0.52,gw/2+0.2); mesh.rotation.y=PI/2; mesh.frustumCulled=false;
    /* (the strip lies along z: its local x runs along z after the turn; the swing is a turn about the post) */
    out.plates=mesh; out.set=function(a){ mesh.rotation.y=PI/2-a*1.45; mesh.position.y=0.52-a*0.46; }; out.shift=-0.85;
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
