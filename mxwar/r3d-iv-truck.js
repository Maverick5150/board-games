/* MOTOCROSS WAR 3D - THE TEAM TRUCK BEHIND THE INTERVIEW (2026-12-28; the brief: "a plain grey box now: panels, doors, an awning, team colours, made-up words only").
   The side of a race team's box truck, the way it stands in a paddock: the cab in the team's colour (its door with the window and the handle, the steps, the mirror, the tank, the bumper, the lamps,
   the windscreen); the box high on its chassis, its roof's rim, the rail along its foot and the marker lamps; the wheels (a front axle and a pair at the back: the tyre, the side wall, the rim, the
   hub), the mud guard and the flaps; the lockers in the skirt between the axles; the side door up a fold-out stair with its side plates, posts and hand rails; the awning out over the work place on
   its rafters, braces and legs, its edge in the team's colour with a white piping. The side of the box is painted (one picture made here on a canvas when the stage is built): the team's colour, a
   white sweep, the seams of the panels, and words that belong to nobody ("RACE TEAM", "MOTOCROSS - SUPERCROSS"): no company's name or mark.
   On the Fire TV (lo) the truck stays as it was, piece for piece (no picture, no more triangles, no more draw calls). The better screens: one more draw call (the painted side, only while this stage
   stands) and about 2,000 more triangles in the stage's one mesh.
   ES module (three.js r160). ivTruck({S, boxAt, cylAt, wp, gyF, yawAlong, team, tyres, fence, lo}) -> null (lo) | {attach(statics): the painted side goes onto the stage's mesh, dispose()} */
import * as THREE from "../ui/vendor/three-0.160.0.module.min.js";
const PI=Math.PI;
const css=c=>"#"+((c>>>0)&0xffffff).toString(16).padStart(6,"0");
const shade=(c,k)=>{ const r=Math.min(255,Math.round(((c>>16)&255)*k)), g=Math.min(255,Math.round(((c>>8)&255)*k)), b=Math.min(255,Math.round((c&255)*k)); return (r<<16)|(g<<8)|b; };
const lum=c=>(0.2126*((c>>16)&255)+0.7152*((c>>8)&255)+0.0722*(c&255))/255;

export function ivTruck(o){ const {S,boxAt,cylAt,wp,gyF,yawAlong,team,tyres,fence}=o, col=team, bx=-6.2;
  if(o.lo){ /* (the Fire TV: the truck as it was) */
    boxAt(bx,0,7.5,2.7,2.5,0.55,0x8c929c,yawAlong+PI/2); boxAt(bx,0,7.52,0.5,2.52,1.7,col,yawAlong+PI/2); boxAt(bx-0.0,-4.7,2.2,2.0,2.4,0.5,0x7a808a,yawAlong+PI/2); boxAt(bx+1.2,3.6,0.12,2.3,2.0,0.6,0x5e646e,yawAlong+PI/2);
    for(const bb of [-3.2,2.8]) for(const sd of [-1.26,1.26]){ const q=wp(bx+sd,bb); S.box(q[0],gyF(q[0],q[1])+0.5,q[1],1.0,1.0,0.32,0x16171a,yawAlong); } boxAt(-3.4,3.3,0.5,1.0,1.2,0,0x6a5a46,yawAlong); boxAt(-3.3,-1.8,0.6,0.55,0.6,0,0xb83a2c,yawAlong); tyres(-2.6,3.0,2,0.34);
    { const aw=bx+1.25+0.02; boxAt(aw+0.55,-0.4,1.1,0.06,5.2,2.34,0xe7e4da,yawAlong); for(let k=0;k<9;k++) boxAt(aw+0.55,-0.4-2.4+k*0.6,1.12,0.062,0.3,2.345,(k&1)?col:0xf2f2ee,yawAlong);
      for(const bb of [-2.9,2.1]) cylAt(aw+1.05,bb,0.03,0.03,2.35,0,0xc2c6cc,6); boxAt(aw+0.01,0.3,0.03,1.75,3.4,0.45,0x5e646e,yawAlong); for(let k=0;k<12;k++) boxAt(aw+0.03,-1.35+k*0.25,0.02,1.75,0.025,0.45,0x7b818b,yawAlong);
      boxAt(aw+0.01,-3.1,0.03,0.9,0.9,0.9,0x2c3038,yawAlong); boxAt(aw+0.02,4.1-0.4,0.02,0.9,1.1,0.7,0xd9dde3,yawAlong);
      tyres(aw+0.5,3.4,4,0.34); }
    fence(-9,5,-10.4,1.1); return null; }
  /* ---- the better screens ---- the whole truck stands on one ground height (its middle), turned with the stage: its long side runs along b, its depth along a (toward the lens) */
  const c0=wp(bx,0), g0=gyF(c0[0],c0[1]), R=yawAlong+PI/2, as=bx+1.25;   /* (as: the side that faces the lens) */
  const A0=wp(0,0), A1=wp(1,0), B1=wp(0,1), dA=[A1[0]-A0[0],A1[1]-A0[1]], dB=[B1[0]-A0[0],B1[1]-A0[1]];
  const sA=Math.sin(R)*dA[0]+Math.cos(R)*dA[1]>0?1:-1, tilt=(drop,run)=>sA*Math.atan2(drop,run);   /* (a box whose depth falls by drop over run toward the lens) */
  const PB=(a,b,sx,sy,sz,y0,c,rx)=>{ const q=wp(a,b); S.box(q[0],g0+y0+sy/2,q[1],sx,sy,sz,c,R,rx||0,0); };   /* (sx along b, sz along a, y0 its foot over the ground) */
  const rzA=Math.atan2(-dA[0],dA[1]), rzB=Math.atan2(-dB[0],dB[1]);
  const CA=(a,b,r,w,y,c,seg)=>{ const q=wp(a,b); S.cyl(q[0],g0+y,q[1],r,r,w,c,seg,1,1,PI/2,rzA); };   /* (a cylinder lying along a: a wheel) */
  const CB=(a,b,r,w,y,c,seg)=>{ const q=wp(a,b); S.cyl(q[0],g0+y,q[1],r,r,w,c,seg,1,1,PI/2,rzB); };   /* (lying along b: the tank) */
  const CY=(a,b,r,h,y,c,seg)=>{ const q=wp(a,b); S.cyl(q[0],g0+y+h/2,q[1],r,r,h,c,seg||6); };   /* (standing: posts and legs) */
  const BODY=0xd9dce1, DARK=0x1c1e22, MET=0xa9aeb6, POLE=0xc2c6cc, GLASS=0x1a2230, TC=col, TD=shade(col,0.72), WHITE=0xf1f1ee;
  const wheel=b=>{ CA(as-0.20,b,0.50,0.300,0.50,0x18191b,16); CA(as-0.20,b,0.44,0.304,0.50,0x242527,16); CA(as-0.20,b,0.30,0.308,0.50,0x8a8f96,14); CA(as-0.20,b,0.255,0.312,0.50,0x3e4248,14);
    CA(as-0.20,b,0.13,0.324,0.50,0x9a9fa6,10); CA(as-0.20,b,0.065,0.336,0.50,0x2a2d32,8); };   /* (in rings, each a little smaller and further out: the tread, the side wall, the rim's lip, its dark dish, the hub's ring, the hub) */
  /* the box on its chassis: the roof's rim, the rail along its foot, the marker lamps; the frame under it runs on under the cab */
  PB(bx,0,7.5,2.30,2.5,1.00,BODY); PB(bx,0,7.56,0.06,2.56,3.30,0xaeb3ba); PB(as+0.012,0,7.5,0.05,0.03,0.98,0x9aa0a8); PB(bx-0.05,-1.175,9.55,0.30,2.0,0.70,DARK);
  for(const b of [-3.3,-1.1,1.1,3.3]){ PB(as+0.01,b,0.08,0.05,0.02,1.07,0xd9861c); PB(as+0.01,b,0.08,0.05,0.02,3.17,0xd9861c); }
  for(const b of [-3.72,3.72]) PB(as+0.012,b,0.07,2.30,0.03,1.00,0x9aa0a8); PB(as+0.02,3.58,0.16,0.07,0.02,1.10,0xb3261e); PB(bx,3.66,0.10,0.12,2.30,0.42,DARK);   /* (the corner posts, a tail lamp, the rear bar) */
  /* the skirt between the axles, its lockers with their handles */
  PB(as-0.05,-0.65,2.7,0.60,0.05,0.38,0x2c3036); for(const b of [-1.35,0.0]){ PB(as-0.02,b,1.2,0.44,0.02,0.46,0x8d939b); PB(as-0.005,b,0.20,0.035,0.02,0.80,DARK); }
  /* the wheels: one axle under the cab, a pair at the back; the mud guard over the pair, the flaps */
  for(const b of [-5.40,1.25,2.55]) wheel(b); PB(as-0.18,1.90,2.50,0.05,0.38,1.00,DARK); PB(as-0.20,3.22,0.03,0.52,0.42,0.22,0x121315); PB(as-0.20,-4.82,0.03,0.40,0.36,0.30,0x121315);
  /* the side door up its stair: the frame, the door in a darker team colour with its window and handle; three treads coming down toward the lens, the side plates, the posts and the rails */
  const DB=-2.55; PB(as+0.010,DB,0.96,2.06,0.02,1.04,0x2c3038); PB(as+0.020,DB,0.88,2.00,0.02,1.07,TD); PB(as+0.032,DB,0.52,0.44,0.01,2.30,GLASS); PB(as+0.040,DB+0.30,0.04,0.24,0.03,1.84,0x2a2d32);
  for(let k=0;k<3;k++){ const y=0.26*(k+1)-0.01, a=as+0.25+0.27*(2-k); PB(a,DB,0.92,0.045,0.27,y,0x9ea3aa); PB(a+0.13,DB,0.92,0.03,0.02,y-0.025,0x6e737a); }
  for(const sd of [-1,1]){ const b=DB+sd*0.48; PB(as+0.50,b,0.025,0.20,Math.hypot(0.86,0.85),0.475,0x5e636b,tilt(0.85,0.86)); CY(as+0.86,b,0.021,1.20,0.0,POLE); CY(as+0.06,b,0.021,0.90,1.06,POLE);
    PB(as+0.46,b,0.036,0.036,Math.hypot(0.80,0.76),1.562,POLE,tilt(0.76,0.80)); }
  /* the awning: the cloth sloping out from the top of the side, its rafters and braces, the edge in the team's colour with a white piping, the two legs with their feet */
  const AW0=-1.85, AW1=3.35, aw=AW1-AW0, am=(AW0+AW1)/2, out=2.40, yi=3.14, yo=2.64, rl=Math.hypot(out,yi-yo), sl=tilt(yi-yo,out);
  PB(as+out/2,am,aw,0.035,rl,(yi+yo)/2-0.0175,0x2e3137,sl); PB(as+0.08,am,aw+0.08,0.15,0.16,yi-0.08,0xb9bdc3);
  for(const b of [AW0+0.15,am,AW1-0.15]) PB(as+out/2,b,0.045,0.05,rl,(yi+yo)/2-0.07,0x9ca1a8,sl);
  PB(as+out+0.01,am,aw+0.04,0.27,0.025,yo-0.25,TC); PB(as+out+0.025,am,aw+0.04,0.035,0.012,yo-0.25,WHITE); PB(as+out+0.025,am,aw+0.04,0.03,0.012,yo-0.01,WHITE);
  for(const b of [AW0+0.15,AW1-0.15]){ CY(as+out-0.04,b,0.034,yo-0.02,0.0,POLE,8); PB(as+out-0.04,b,0.20,0.02,0.20,0.0,0x55595f);
    PB(as+0.46,b,0.035,0.035,Math.hypot(0.88,0.70),2.5025,0xb6bac0,tilt(-0.70,0.88)); }
  /* the cab in front, in the team's colour: its roof in steps; the door with its seams, window and handle; the steps behind the front wheel; the mirror on its arm; the tank; the bumper, the
     windscreen, the grille and the lamps on its front */
  const CB0=-6.15, CB1=-3.88, cm=(CB0+CB1)/2, cl=CB1-CB0, fr=CB0;
  PB(bx,cm,cl,2.00,2.5,0.95,TC); PB(bx,cm+0.10,cl-0.20,0.23,2.42,2.95,TC); PB(bx,cm+0.40,cl-0.80,0.14,2.30,3.18,TD);
  PB(as+0.006,CB0+0.95,0.025,1.66,0.012,1.12,0x23262b); PB(as+0.006,CB0+2.0,0.025,1.66,0.012,1.12,0x23262b); PB(as+0.008,CB0+1.47,0.92,0.62,0.02,2.12,GLASS); PB(as+0.022,CB0+1.86,0.20,0.04,0.03,1.80,0x2a2d32);
  PB(as+0.08,-4.52,0.55,0.05,0.24,0.42,MET); PB(as+0.04,-4.52,0.55,0.05,0.22,0.74,MET);
  PB(as+0.26,CB0+0.12,0.05,0.05,0.46,2.66,DARK); PB(as+0.50,CB0+0.12,0.10,0.46,0.08,2.30,DARK);
  CB(as-0.22,-3.48,0.27,0.62,0.66,MET,14);
  PB(bx,fr+0.04,0.16,0.34,2.56,0.58,0x2c3036); PB(bx,fr-0.006,0.02,0.82,2.20,1.98,GLASS); PB(bx,fr-0.006,0.02,0.56,1.40,1.15,0x15171a); for(const sd of [-0.95,0.95]) PB(bx+sd,fr-0.012,0.02,0.15,0.32,1.02,0xe8e6dc);
  /* what stands about in front of it: a box, a crate, the tyres; the fence far behind */
  boxAt(-3.4,3.3,0.5,1.0,1.2,0,0x6a5a46,yawAlong); boxAt(-3.3,-1.2,0.6,0.55,0.6,0,0xb83a2c,yawAlong); tyres(-3.1,2.1,2,0.34); tyres(as+0.52,3.6,4,0.34); fence(-9,5,-10.4,1.1);
  /* the painted side of the box: one picture on a plane just off it, facing the lens; its words read left to right whichever way the stage is turned */
  const n=new THREE.Vector3(dA[0],0,dA[1]).normalize(), rt=new THREE.Vector3(n.z,0,-n.x), up=new THREE.Vector3(0,1,0), flip=rt.x*dB[0]+rt.z*dB[1]<0;
  const tex=paint(col,flip), mat=new THREE.MeshLambertMaterial({map:tex}), geo=new THREE.PlaneGeometry(7.46,2.27), plane=new THREE.Mesh(geo,mat);
  const pc=wp(as+0.006,0); plane.matrixAutoUpdate=false; plane.matrix.makeBasis(rt,up,n).setPosition(pc[0],g0+1.035+2.27/2,pc[1]); plane.matrixWorldNeedsUpdate=true; plane.frustumCulled=false; plane.name="mx-iv-truck-side"; plane.renderOrder=1;
  return { attach(m){ m.add(plane); }, dispose(){ if(plane.parent) plane.parent.remove(plane); geo.dispose(); mat.dispose(); tex.dispose(); } }; }

/* the side of the box as a picture (7.46 m by 2.27 m): the team's colour, a white sweep low along it and rising to the back, the seams of the panels, the words; darker toward the ground as the
   stage's own boxes are. flip: the stage is turned the other way (the cab at the picture's right) */
function paint(col,flip){ const W=1024, H=312, cv=document.createElement("canvas"); cv.width=W; cv.height=H; const g=cv.getContext("2d"), X=u=>(flip?1-u:u)*W;
  const light=lum(col)>0.58, ink=light?"#16181c":"#ffffff", edge=light?"rgba(255,255,255,0.45)":"rgba(8,10,14,0.55)";
  g.fillStyle=css(col); g.fillRect(0,0,W,H);
  const sweep=(y0,y1,t,c)=>{ g.beginPath(); g.moveTo(X(-0.01),H*y0); g.bezierCurveTo(X(0.40),H*y0,X(0.70),H*(y1+0.16),X(1.01),H*y1); g.lineTo(X(1.01),H*(y1+t)); g.bezierCurveTo(X(0.70),H*(y1+0.16+t),X(0.40),H*(y0+t),X(-0.01),H*(y0+t)); g.closePath(); g.fillStyle=c; g.fill(); };
  sweep(0.88,0.60,0.085,"rgba(246,246,242,0.96)"); sweep(0.985,0.725,0.026,light?"rgba(22,24,28,0.70)":"rgba(246,246,242,0.80)");
  g.fillStyle="rgba(0,0,0,0.12)"; for(let k=1;k<6;k++) g.fillRect(Math.round(W*k/6)-1,0,2,H);
  const cx=X(0.57), fam="Arial Black, Arial, Helvetica, sans-serif"; g.textAlign="center"; g.textBaseline="alphabetic"; let fs=104; g.font="italic 900 "+fs+"px "+fam;
  const w=g.measureText("RACE TEAM").width, mw=W*0.56; if(w>mw){ fs=Math.floor(fs*mw/w); g.font="italic 900 "+fs+"px "+fam; }
  g.lineJoin="round"; g.lineWidth=6; g.strokeStyle=edge; g.strokeText("RACE TEAM",cx,H*0.50); g.fillStyle=ink; g.fillText("RACE TEAM",cx,H*0.50);
  let ts=24; const tag="M O T O C R O S S   \u00b7   S U P E R C R O S S"; g.font="bold "+ts+"px Arial, Helvetica, sans-serif"; const tw=g.measureText(tag).width; if(tw>W*0.46){ ts=Math.floor(ts*W*0.46/tw); g.font="bold "+ts+"px Arial, Helvetica, sans-serif"; }
  g.fillStyle=ink; g.fillText(tag,cx,H*0.615);
  g.globalCompositeOperation="multiply"; const gr=g.createLinearGradient(0,0,0,H); gr.addColorStop(0,"#ffffff"); gr.addColorStop(0.48,"#ffffff"); gr.addColorStop(1,"#b8b8b8"); g.fillStyle=gr; g.fillRect(0,0,W,H); g.globalCompositeOperation="source-over";
  const tex=new THREE.CanvasTexture(cv); tex.colorSpace=THREE.SRGBColorSpace; tex.anisotropy=4; tex.needsUpdate=true; return tex; }
