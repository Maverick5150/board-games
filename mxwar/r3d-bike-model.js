/* MOTOCROSS WAR 3D — THE BIKE'S MODEL (owner: bike): a modern 450 cc four-stroke Supercross bike built in code (an ORIGINAL design: no brand shapes, no
   logos), at three levels of detail. Pure geometry: no materials, no textures, no scene (r3d-bike.js makes those).
   Bike local axes: +X forward, +Y up, +Z right (the exhaust and the brake discs are on the right, the chain on the left). Metres.
   A part is a THREE.BufferGeometry added to a Builder with a matrix and a material record {c (linear rgb), mt (metalness), rg (roughness), tint (0 fixed
   colour, 1 team colour, 2 accent colour), ao}; the Builder writes one indexed BufferGeometry with position, normal, color, uv and aMat = (metalness,
   roughness, tint, ambient occlusion). One shader (r3d-bike.js) turns those into physically based plastics, anodized metal, rubber and chrome.
   buildBike(d) -> { body, steer, fork, swing, shock, wheelF, wheelR } for d = 2 (close), 1 (mid); buildFar() -> one static geometry (far).
   The moving groups (poseBike in r3d-bike.js): body (the frame, engine, bodywork, exhaust: the chassis matrix), steer (bars, triple clamps, upper fork tubes, the
   front plate's bracket: turns about the steering axis), fork (lower legs, front fender, caliper: steer + slides up the fork), swing (swingarm, chain,
   rear brake, linkage: pivots, built relative to the pivot with the arm along -X), shock (a unit-length bone along +Y, stretched between its mounts),
   wheelF / wheelR (tyre with real knobs, rim, spokes, hub, disc, sprocket: built round the axle, spin about +Z). */
import * as THREE_NS from "../ui/vendor/three-0.160.0.module.min.js";
const THREE=THREE_NS;
import {lin} from "./r3d-util.js";
import {OLD,twinShock,dressAir,dressTank,dressDrum,dressPipe} from "./r3d-olddays.js";   /* the old seasons (1972-1999): twin shocks, finned cylinder, round tank, drum brakes */
import {eraBike,eraFar} from "./r3d-era-bike.js";   /* the whole bike of an older season (1974 to 2009), built with this file's helpers (eraKit below) */

const PI=Math.PI, TAU=PI*2;
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const clamp=(x,a,b)=>x<a?a:x>b?b:x, sstep=(a,b,x)=>{ const t=clamp((x-a)/(b-a),0,1); return t*t*(3-2*t); };
const spow=(x,p)=>Math.sign(x)*Math.pow(Math.abs(x),p);

/* ---------------- the numbers of the bike ---------------- */
const WB=1.48, WR=0.34, RAKE=27*PI/180;
const UA=V(-Math.sin(RAKE),Math.cos(RAKE),0), NF=V(Math.cos(RAKE),Math.sin(RAKE),0);   /* up the fork / forward, square to it */
const FA=V(0.74,WR,0), RA=V(-0.74,WR,0), A0=FA.clone().addScaledVector(NF,-0.022);       /* the steering axis passes the axle's foot point, 22 mm behind the fork line */
const axisPt=s=>A0.clone().addScaledVector(UA,s);                                        /* a point on the steering axis, s metres up from the axle's height */
const forkPt=s=>FA.clone().addScaledVector(UA,s);                                         /* a point on the fork tubes' line, s up from the axle */
const PIVOT=V(-0.17,0.44,0), ARM=Math.hypot(RA.x-PIVOT.x,RA.y-PIVOT.y);
export const BIKE={WB:WB,WR:WR,FA:FA,RA:RA,HEAD:axisPt(0.800),PIVOT:PIVOT,GRIP:V(0.22,1.22,0.37),PEG:V(-0.07,0.43,0.21),TRAVEL:0.30,SAG:0.10,
  /* the rig the rider and the pose read: */
  RAKE:RAKE,UP:UA,FWD:NF,STEER_PT:A0,ARM:ARM,SEAT:V(-0.30,0.957,0),KNEE:V(0.13,0.86,0.21),
  SHOCK_TOP:V(-0.25,0.84,0),SHOCK_BOT:V(-0.20,0.352,0),SHOCK_STROKE:0.11,STEER_MAX:0.34,CHAIN_SPROCKET:V(-0.255,0.46,0)};
export {axisPt,forkPt,UA,NF,A0};
/* brief 100 (the CEO: "show them kick starting the bike"): THE KICK LEVER. A pivot on the right of the engine behind the clutch cover, an arm 0.20 m long standing up and back along the engine when the bike is ridden (angle KTH0 from the
   bike's +X, counter-clockwise seen from the right) and a foot bar (0.08 m, along z) on a knuckle at its end, folded flat against the arm until the rider flips it out. Its geometry is built at the READY angle and unfolded; the bike's vertex
   shader (r3d-bike.js) turns the arm about the pivot by s * KDEL (s 0 = ready, 1 = the bottom of the stroke) and folds the bar (f 0 = folded, 1 = out), from two numbers carried in the instance colour: no extra draw call, no extra part.
   kickTip(s, o) = the middle of the foot bar's top in the bike's frame (the rider's boot rests there), kickAxis(s, o) = the arm's direction. */
export const KICK={PX:-0.06,PY:0.41,ZA:0.170,ZB:0.188,ZE:0.272,ARM:0.20,TH0:125*PI/180,DEL:108*PI/180,BAR:0.011};
/* brief 115 (the CEO, 2026-12-24: "You should see them hitting the throttle. You see them hitting the clutch, the brake"): THE CONTROLS MOVE. A part built with ctl = 1 the front brake lever (right), 2 the clutch lever (left), 3 the throttle
   (the right grip and its tube), 4 the rear brake pedal (right), 5 the gear lever (left) (6 the plate's back, 7 bare metal the mud barely holds to: the brake discs, package 3) carries 64 * ctl in aMat.z; the bike's vertex shader (r3d-bike.js) turns it about its pivot by the state in the instance colour: no extra part, no extra draw
   call. LV = the levers' pivots (x, y, z on the right) and axis (they swing toward the grip: back and a little up), PL = the angle at rest (a little out) and the pull (rad); TH the throttle's turn; BP / GS the pedals' pivots and turns. */
export const CTL={LV:[0.420,1.101,0.262],AX:[0.5524,0.8336,0],PL:[-0.05,0.17],TH:[0.400,1.120,0.9],BP:[-0.055,0.395,-0.24],GS:[-0.020,0.405,0.20]};
export function kickTip(s,o){ const a=KICK.TH0+s*KICK.DEL; o=o||[0,0,0]; o[0]=KICK.PX+KICK.ARM*Math.cos(a); o[1]=KICK.PY+KICK.ARM*Math.sin(a); o[2]=(KICK.ZB+KICK.ZE)*0.5; return o; }

/* ---------------- brief 116: THE OUTLINE OF A REAL 450 (the CEO, 2026-12-24: "That does not look like a real dirt bike. I mean, look how long the seat is.") ----------------
   Measured on studio photographs of three makes' bikes of today with a 10 cm grid laid through both axles (they agree within 3 cm): a short crescent seat (0.70 m, deep in the middle, thin at both ends) that stops 13 cm in FRONT of the
   rear axle, a thin rear fender that goes on from it alone and kicks up, a side panel that is a slanted wedge and not a box, shrouds that are wings standing off a slim tank, bars high and close to the rider, the engine 9 cm higher with air
   under it. EVERY level of detail is built from these rows (the far bike takes fewer of them), so the outline never changes with the distance. x forward, y up, z to the right (the right half; metres). */
/* the seat, front to back: x, the top, the side's lower edge, half width at the top's shoulder, half width at the lower edge */
const SEATR=[[0.090,1.002,0.990,0.030,0.036],[0.055,0.996,0.956,0.050,0.063],[-0.020,0.975,0.917,0.064,0.085],[-0.110,0.961,0.882,0.078,0.101],[-0.200,0.956,0.868,0.090,0.112],[-0.310,0.960,0.886,0.099,0.117],[-0.420,0.968,0.915,0.103,0.115],[-0.520,0.978,0.945,0.100,0.107],[-0.590,0.984,0.966,0.096,0.100],[-0.612,0.981,0.971,0.086,0.089]];
/* the fenders: x, the crown's top, half width, how far the side is turned down */
const RFND=[[-0.500,0.958,0.100,0.050],[-0.600,0.973,0.108,0.062],[-0.700,0.990,0.106,0.050],[-0.800,1.004,0.099,0.036],[-0.900,1.016,0.091,0.026],[-0.980,1.026,0.083,0.018],[-1.018,1.030,0.076,0.013],[-1.035,1.032,0.058,0.009]];
const FFND=[[0.335,0.880,0.052,0.016],[0.390,0.922,0.064,0.024],[0.450,0.956,0.070,0.036],[0.520,0.976,0.086,0.050],[0.620,0.985,0.102,0.060],[0.720,0.976,0.107,0.060],[0.810,0.948,0.102,0.052],[0.890,0.904,0.088,0.040],[0.950,0.856,0.068,0.026],[0.985,0.824,0.042,0.013]];
/* the side panel, the black cover under it and the shroud: rows from front to back, each from the top edge to the lower edge [x, y, z] (the rows lean, so the slanted edges are true edges). The panel is a slim wedge along the seat: a point at the
   front, 16 cm deep over the silencer; the airbox cover fills the corner behind the frame, 1 cm further in and always black: together they were one coloured box */
const PNL=[[[-0.095,0.900,0.103],[-0.108,0.893,0.108],[-0.122,0.886,0.109]],
  [[-0.230,0.890,0.113],[-0.240,0.858,0.122],[-0.252,0.824,0.122]],
  [[-0.360,0.913,0.118],[-0.382,0.840,0.130],[-0.410,0.752,0.124]],
  [[-0.500,0.945,0.112],[-0.512,0.872,0.125],[-0.530,0.796,0.119]],
  [[-0.640,0.976,0.100],[-0.650,0.932,0.109],[-0.664,0.888,0.104]]];
const CVR=[[[-0.060,0.905,0.092],[-0.135,0.775,0.105],[-0.212,0.640,0.100]],
  [[-0.190,0.880,0.100],[-0.245,0.755,0.114],[-0.300,0.628,0.106]],
  [[-0.330,0.850,0.106],[-0.368,0.762,0.115],[-0.410,0.682,0.108]],
  [[-0.440,0.800,0.104],[-0.452,0.760,0.107],[-0.470,0.722,0.102]]];
const SHR=[[[0.432,0.922,0.148],[0.388,0.846,0.184],[0.328,0.745,0.190],[0.262,0.646,0.172]],
  [[0.330,0.968,0.112],[0.302,0.884,0.170],[0.266,0.785,0.178],[0.224,0.682,0.163]],
  [[0.215,0.998,0.086],[0.205,0.928,0.144],[0.190,0.850,0.154],[0.172,0.768,0.146]],
  [[0.095,0.996,0.072],[0.090,0.945,0.118],[0.083,0.893,0.132],[0.075,0.838,0.131]],
  [[-0.030,0.950,0.084],[-0.032,0.922,0.108],[-0.036,0.893,0.119],[-0.042,0.856,0.122]],
  [[-0.140,0.900,0.100],[-0.142,0.890,0.108],[-0.145,0.878,0.114],[-0.150,0.864,0.115]]];
/* the tank's cover between the shrouds: x, the top, half width, its side's lower end */
const TANK=[[0.372,0.985,0.034,0.930],[0.320,1.020,0.058,0.900],[0.240,1.032,0.080,0.885],[0.160,1.022,0.084,0.885],[0.080,0.998,0.076,0.885],[0.010,0.970,0.066,0.885]];
/* the frame: the twin spar (x, y, z, how deep the beam is) and the tubes under the engine; the exhaust header */
const SPAR=[[0.352,1.035,0.030,0.070],[0.285,0.975,0.054,0.078],[0.185,0.905,0.078,0.082],[0.070,0.846,0.096,0.082],[-0.050,0.776,0.113,0.084],[-0.130,0.690,0.115,0.078],[-0.172,0.580,0.108,0.066],[-0.184,0.470,0.100,0.070],[-0.165,0.388,0.092,0.050]];
const CRDL=[[0.318,0.860,0.018],[0.268,0.660,0.030],[0.228,0.500,0.056],[0.190,0.405,0.078],[0.100,0.350,0.086],[-0.060,0.346,0.088],[-0.160,0.385,0.092]];
const HDR=[[0.155,0.735,0.030],[0.235,0.702,0.062],[0.274,0.600,0.092],[0.258,0.492,0.126],[0.200,0.456,0.150],[0.118,0.508,0.158],[0.020,0.602,0.152],[-0.080,0.655,0.140],[-0.200,0.664,0.128],[-0.350,0.674,0.120]];
/* the silencer: a short oval can from P along D, tucked in behind the right panel: L = length, R = the scale of its old profile's radius, SX / SZ = the oval (0.120 high, 0.100 wide) */
const MUF={L:0.38,R:1.0,SX:1.10,SZ:0.92,P:V(-0.345,0.672,0.118),D:V(-0.900,0.435,0.010).normalize()};
/* the front end: the clamps' places up the steering axis, the outer tubes from UP0 to UP1 up the fork, the number plate's middle and size (it leans back with the fork) */
const FRK={LO:0.693,HI:0.893,UP0:0.335,UP1:0.925};
export const PLATE={X:0.425,Y:1.100,W:0.225,H:0.262};
/* the grips, levers and controls are built round the grip's OLD place (0.400, 1.120): the finished parts are moved by BARS (steerBuild), as every pivot the shader turns them about must be (see the end of this file) */
export const BARS={x:-0.18,y:0.10};

/* ---------------- the material records ---------------- */
/* tint: 0 fixed colour, 1 team colour (the livery and the side-panel number decal apply), 2 accent colour, 3 team colour by graphic style (no part uses it since brief 116: the fenders are kind 3).
   kind (milestone 2): 0 plain, 1 spoke (dithers away and leaves the blur disc when the wheel turns fast), 2 tyre (the sidewall's moulded marks, dirt packed between the knobs),
   3 solid team colour with no graphics (the fenders, the fork guards), 4 skid plate / under-side parts (they take the mud first), 5 the seat cover (gripper ribs), 6 the front number plate's face (the rider's number from the side-panel atlas), 7 the kick lever (brief 100: swung in the vertex shader by the code in the instance colour). Packed into aMat.z = tint + 4 * kind + 32 * (a wheel or shock part). */
const K=(hex,mt,rg,tint,ao,kind)=>({c:lin(hex),mt:mt,rg:rg,tint:tint||0,ao:ao==null?1:ao,kind:kind||0});
export const MAT={
  alu:K("#82868d",0.90,0.38), aluD:K("#6c7078",0.88,0.42), aluB:K("#c4c7cd",0.95,0.26),
  caseM:K("#2c2e33",0.62,0.56), cover:K("#4a4d53",0.80,0.44), cyl:K("#202127",0.55,0.50), head:K("#3c3e45",0.72,0.46),
  steel:K("#9a9da5",0.92,0.34), exh:K("#77726c",0.90,0.32), heat:K("#4d4f7a",0.88,0.32), heatG:K("#9a7a46",0.90,0.30), muff:K("#83878d",0.84,0.44), capR:K("#2c2e33",0.80,0.44), cap:K("#18191c",0.35,0.42),
  black:K("#111215",0.25,0.55), blackM:K("#0d0e10",0.0,0.82), seat:K("#17181b",0.0,0.82,0,1,5), rubber:K("#0c0c0e",0.0,0.90), tread:K("#1c1a1a",0.0,0.88,0,1,2), side:K("#17171a",0.0,0.84),
  gold:K("#b88f3e",0.92,0.34), upper:K("#8a6a2e",0.72,0.40), forkO:K("#5b5e63",0.80,0.34), anod:K("#17181c",0.85,0.38), anodG:K("#2a2c33",0.85,0.36), rimK:K("#2c2e35",0.80,0.42),
  rim:K("#c8cbd2",0.93,0.30), hub:K("#3c3f45",0.85,0.42), spoke:K("#8d9097",0.85,0.42,0,1,1), disc:K("#8a8d92",0.80,0.46), discD:K("#3c3e44",0.8,0.45),
  plastic:{c:[1,1,1],mt:0.0,rg:0.17,tint:1,ao:1,kind:0}, accent:{c:[1,1,1],mt:0.0,rg:0.26,tint:2,ao:1,kind:0}, grip:K("#1a1a1d",0.0,0.85), lever:K("#b6b9c0",0.9,0.35), bolt:K("#8c8f97",0.9,0.4),
  spring:{c:[1,1,1],mt:0.55,rg:0.35,tint:2,ao:1,kind:0}, shockB:K("#17181c",0.8,0.38), chain:K("#4b4842",0.85,0.42), rad:K("#4a4d55",0.75,0.5), slit:K("#050506",0.0,0.9),
  tank:K("#1c1d21",0.0,0.46),   /* brief 116 */
  /* (package 3, the bikes close up: "frame, engine, swing arm and silencer look like one casting of light grey plastic") every metal has its own colour and shine: the frame's spars are tint 3, satin aluminium or the make's painted
     steel (KTM orange, GasGas red, Husqvarna blue: r3d-bike.js frameOf), the swing arm a duller cast alloy, the engine's cases and covers dark magnesium (natural alloy before 2000: MATO below), the rear sprocket dark anodized alloy */
  frame:{c:[1,1,1],mt:0.90,rg:0.32,tint:3,ao:1,kind:0}, swingA:K("#858a90",0.84,0.52), sprk:K("#3f4146",0.75,0.50),
  /* milestone 2 */
  guard:{c:[1,1,1],mt:0.0,rg:0.22,tint:1,ao:1,kind:3}, hose:K("#0f0f11",0.0,0.58), cable:K("#0c0c0e",0.0,0.46), skid:K("#141518",0.05,0.48,0,1,4),
  plateK:K("#1a1a1e",0.0,0.40), plateF:{c:[1,1,1],mt:0.0,rg:0.22,tint:1,ao:1,kind:6}, link:K("#7d7a74",0.88,0.40,0,1,1), linkD:K("#3a3936",0.8,0.5,0,1,1), blurFar:K("#5c5f66",0.55,0.55), outlet:K("#08080a",0.2,0.7)
};   /* (package 3: the chain's link plates are kind 1, as the spokes: at speed they thin out over the chain's own dark band, so a fast chain runs as a blur and a slow one shows its links) */
/* the old seasons (before 2000, package 3): natural alloy engine cases and covers, silver rims; eraMat(k) = the record of the season on the screen */
const MATO={caseM:K("#7e8187",0.80,0.48), cover:K("#a2a5ab",0.88,0.38), rimK:K("#b3b7be",0.92,0.30)};
const eraMat=k=>OLD.cur().old&&MATO[k]?MATO[k]:MAT[k];

/* ---------------- the builder ---------------- */
const _v=new THREE.Vector3(), _n=new THREE.Vector3(), _nm=new THREE.Matrix3(), _I=new THREE.Matrix4();
export function Builder(){ this.P=[]; this.N=[]; this.C=[]; this.U=[]; this.A=[]; this.I=[]; }
Builder.prototype.add=function(g,o){
  o=o||{}; const pa=g.attributes.position, na=g.attributes.normal, cnt=pa.count, base=this.P.length/3, m=o.m||_I, flip=m.determinant()<0;
  _nm.getNormalMatrix(m);
  const c=o.c||[1,1,1], mt=o.mt==null?0:o.mt, rg=o.rg==null?0.5:o.rg, tn=(o.tint||0)+4*(o.kind||0)+(o.noGrad?32:0)+64*(o.ctl||0), ao0=o.ao==null?1:o.ao, uvm=o.uv||"side", grad=!o.noGrad, cv=o.cv;   /* (package 3: o.cv(x, y, z) = how light the colour is at this point: a flat metal side gets the light and dark of the horizon and the ground it mirrors, at no triangle) */
  for(let i=0;i<cnt;i++){
    _v.fromBufferAttribute(pa,i).applyMatrix4(m); _n.fromBufferAttribute(na,i).applyMatrix3(_nm).normalize();
    this.P.push(_v.x,_v.y,_v.z); this.N.push(_n.x,_n.y,_n.z); const ck=cv?cv(_v.x,_v.y,_v.z):1; this.C.push(c[0]*ck,c[1]*ck,c[2]*ck);
    if(uvm==="side") this.U.push((_v.x+1.2)/2.4,0.5+0.5*clamp((_v.y-0.45)/0.75,0,1));
    else if(uvm==="top") this.U.push((_v.x+1.2)/2.4,0.5*clamp(0.5+_v.z*2.6,0,1));
    else this.U.push(0,0);
    this.A.push(mt,rg,tn,ao0*(grad?0.62+0.38*sstep(0.18,0.85,_v.y):1));
  }
  const ix=g.index;
  if(ix){ for(let i=0;i<ix.count;i+=3){ const a=ix.getX(i)+base, b=ix.getX(i+1)+base, d=ix.getX(i+2)+base; if(flip) this.I.push(a,d,b); else this.I.push(a,b,d); } }
  else for(let i=0;i<cnt;i+=3){ const a=base+i; if(flip) this.I.push(a,a+2,a+1); else this.I.push(a,a+1,a+2); }
  return this;
};
Builder.prototype.shift=function(k0,dx,dy){ for(let i=k0;i<this.P.length;i+=3){ this.P[i]+=dx; this.P[i+1]+=dy; } return this; };   /* (brief 116: moves what was added since this.P.length was k0) */
Builder.prototype.mark=function(name){ (this.marks||(this.marks=[])).push([name,this.I.length/3]); return this; };
Builder.prototype.addM=function(g,o){ /* the part and its mirror image (the left side), for parts built on the right (z > 0) */
  this.add(g,o); const m=new THREE.Matrix4().makeScale(1,1,-1); if(o&&o.m) m.multiply(o.m); this.add(g,Object.assign({},o,{m:m,ctl:(o&&o.ctlL)||0})); return this; };   /* (brief 115: ctlL = the left one's own control) */
Builder.prototype.geometry=function(){
  const g=new THREE.BufferGeometry(); if(this.marks) g.userData.marks=this.marks;
  g.setAttribute("position",new THREE.Float32BufferAttribute(this.P,3)); g.setAttribute("normal",new THREE.Float32BufferAttribute(this.N,3));
  g.setAttribute("color",new THREE.Float32BufferAttribute(this.C,3)); g.setAttribute("uv",new THREE.Float32BufferAttribute(this.U,2));
  g.setAttribute("aMat",new THREE.Float32BufferAttribute(this.A,4)); g.setIndex(this.P.length/3>65535?new THREE.Uint32BufferAttribute(this.I,1):new THREE.Uint16BufferAttribute(this.I,1));
  return g;
};
const withMat=(mat,extra)=>Object.assign({},mat,extra||{});
const Tm=(x,y,z,rx,ry,rz,sx,sy,sz)=>new THREE.Matrix4().compose(V(x||0,y||0,z||0),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx||0,ry||0,rz||0)),V(sx==null?1:sx,sy==null?1:sy,sz==null?1:sz));
const fromAxis=(p,dirV,len)=>{ /* a matrix that puts a +Y cylinder of length len with its base at p along dirV */
  const q=new THREE.Quaternion().setFromUnitVectors(V(0,1,0),dirV.clone().normalize()); return new THREE.Matrix4().compose(p,q,V(1,1,1)); };

/* ---------------- shape makers (indexed, smooth normals) ---------------- */
function makeGeo(P,I,N,U){
  const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(P,3));
  g.setIndex(I); if(N) g.setAttribute("normal",new THREE.Float32BufferAttribute(N,3)); else g.computeVertexNormals();
  return g;
}
/* make the shell point outward: a closed shell's signed volume must be positive */
function orient(P,I){
  let vol=0; for(let i=0;i<I.length;i+=3){ const a=I[i]*3,b=I[i+1]*3,c=I[i+2]*3;
    vol+=P[a]*(P[b+1]*P[c+2]-P[b+2]*P[c+1])-P[a+1]*(P[b]*P[c+2]-P[b+2]*P[c])+P[a+2]*(P[b]*P[c+1]-P[b+1]*P[c]); }
  if(vol<0) for(let i=0;i<I.length;i+=3){ const t=I[i+1]; I[i+1]=I[i+2]; I[i+2]=t; }
}
/* a tube along a Catmull-Rom path; rad = a number, a function of t (0..1) returning r or [rN, rB] (an ellipse) */
export function sweep(pts,rad,seg,o){
  o=o||{}; const curve=new THREE.CatmullRomCurve3(pts,false,"centripetal"), ns=o.ns||Math.max(4,(pts.length-1)*(o.per||4));
  const fr=curve.computeFrenetFrames(ns,false), rr=typeof rad==="function"?rad:(()=>rad), P=[], I=[];
  for(let i=0;i<=ns;i++){ const t=i/ns, p=curve.getPointAt(t), r=rr(t), ra=Array.isArray(r)?r[0]:r, rb=Array.isArray(r)?r[1]:r, nn=fr.normals[i], bb=fr.binormals[i];
    for(let j=0;j<seg;j++){ const a=j/seg*TAU, c=Math.cos(a), s=Math.sin(a); P.push(p.x+nn.x*c*ra+bb.x*s*rb,p.y+nn.y*c*ra+bb.y*s*rb,p.z+nn.z*c*ra+bb.z*s*rb); } }
  for(let i=0;i<ns;i++) for(let j=0;j<seg;j++){ const a=i*seg+j, b=i*seg+(j+1)%seg, c=(i+1)*seg+j, d=(i+1)*seg+(j+1)%seg; I.push(a,b,c,b,d,c); }
  let cap0=-1;
  if(o.caps){ for(const e of [0,ns]){ const p=curve.getPointAt(e/ns), ci=P.length/3; P.push(p.x,p.y,p.z); const r0=rr(e/ns), ra=Array.isArray(r0)?r0[0]:r0, rb=Array.isArray(r0)?r0[1]:r0; const nn=fr.normals[e], bb=fr.binormals[e];
      const rb0=P.length/3; for(let j=0;j<seg;j++){ const a=j/seg*TAU; P.push(p.x+nn.x*Math.cos(a)*ra+bb.x*Math.sin(a)*rb,p.y+nn.y*Math.cos(a)*ra+bb.y*Math.sin(a)*rb,p.z+nn.z*Math.cos(a)*ra+bb.z*Math.sin(a)*rb); }
      for(let j=0;j<seg;j++){ const a=rb0+j, b=rb0+(j+1)%seg; if(e===0) I.push(ci,b,a); else I.push(ci,a,b); } } }
  orient(P,I); return makeGeo(P,I);
}
/* a loft through closed sections (arrays of Vector3 of equal length), ends capped by fans */
export function loft(secs,o){
  o=o||{}; const ns=secs.length, nj=secs[0].length, P=[], I=[];
  secs.forEach(s=>s.forEach(p=>P.push(p.x,p.y,p.z)));
  for(let i=0;i<ns-1;i++) for(let j=0;j<nj;j++){ const a=i*nj+j, b=i*nj+(j+1)%nj, c=(i+1)*nj+j, d=(i+1)*nj+(j+1)%nj; I.push(a,b,c,b,d,c); }
  const base=P.length/3;
  if(o.caps!==false){ for(const e of [0,ns-1]){ const s=secs[e], cx=s.reduce((q,p)=>q+p.x,0)/nj, cy=s.reduce((q,p)=>q+p.y,0)/nj, cz=s.reduce((q,p)=>q+p.z,0)/nj, ci=P.length/3; P.push(cx,cy,cz);
      const r0=P.length/3; s.forEach(p=>P.push(p.x,p.y,p.z)); for(let j=0;j<nj;j++){ const a=r0+j, b=r0+(j+1)%nj; if(e===0) I.push(ci,b,a); else I.push(ci,a,b); } } }
  orient(P,I);
  return makeGeo(P,I);
}
/* (package 3) a box section through stations [x, cz, cy, half width, half height]: four faces with their own vertices, so each face takes the light flat, as a box does; both ends capped
   (4 faces x 2 triangles a station gap + 2 x 2 for the caps: the TV's swing arm, 44 triangles an arm instead of the octagon's 48) */
export function boxLoft(st){ const P=[], I=[], C=s=>[[s[1]+s[3],s[2]+s[4]],[s[1]-s[3],s[2]+s[4]],[s[1]-s[3],s[2]-s[4]],[s[1]+s[3],s[2]-s[4]]], ns=st.length;
  for(let f=0;f<4;f++){ const o=P.length/3; st.forEach(s=>{ const c=C(s), a=c[f], b=c[(f+1)%4]; P.push(s[0],a[1],a[0], s[0],b[1],b[0]); });
    for(let i=0;i<ns-1;i++){ const a=o+i*2, b=a+1, c=a+2, d=a+3; I.push(a,b,c,b,d,c); } }
  [[0,0],[ns-1,1]].forEach(([e,last])=>{ const o=P.length/3, c=C(st[e]); c.forEach(q=>P.push(st[e][0],q[1],q[0])); if(!last) I.push(o+3,o+2,o+1,o+3,o+1,o); else I.push(o,o+1,o+2,o,o+2,o+3); });
  orient(P,I); return makeGeo(P,I); }
/* (round 12, the owner: "the rear of the bike from planks ... round the edges 8 mm") A BOX SECTION WITH ROUNDED EDGES. Eight points round each station: the four faces stay flat and each edge is a chamfer c wide whose two
   sides carry the normals of the faces either side of it, so the edge takes the light as a round of c does (the box had four planks with knife edges; a smooth octagon read as a rod). Only twice the box's triangles.
   roundBox: stations [x, cz, cy, half width (z), half height (y)] along x (a swing arm); frameLoft: stations along any line, given as [centre, D (the depth's way), Nn (the width's way), half depth, half width].
   o.caps: 1 the first end, 2 the last, 3 both (default). Every triangle faces the way its normals do (tri3), so the winding never depends on which way the stations run */
function tri3(P,N,I,a,b,c){ const ax=P[a*3],ay=P[a*3+1],az=P[a*3+2], ux=P[b*3]-ax,uy=P[b*3+1]-ay,uz=P[b*3+2]-az, vx=P[c*3]-ax,vy=P[c*3+1]-ay,vz=P[c*3+2]-az;
  const nx=uy*vz-uz*vy, ny=uz*vx-ux*vz, nz=ux*vy-uy*vx, sx=N[a*3]+N[b*3]+N[c*3], sy=N[a*3+1]+N[b*3+1]+N[c*3+1], sz=N[a*3+2]+N[b*3+2]+N[c*3+2];
  if(nx*sx+ny*sy+nz*sz<0) I.push(a,c,b); else I.push(a,b,c); }
function frameLoft(st,c,o){
  o=o||{}; const caps=o.caps==null?3:o.caps, ns=st.length, P=[], N=[], I=[];
  for(const s of st){ const p=s[0], D=s[1], W=s[2], hd=s[3], hw=s[4], cc=Math.min(c,hd*0.7,hw*0.7), nW=W, nD=D, mW=W.clone().negate(), mD=D.clone().negate();
    const pts=[[hd-cc,hw,nW],[hd,hw-cc,nD],[hd,-hw+cc,nD],[hd-cc,-hw,mW],[-hd+cc,-hw,mW],[-hd,-hw+cc,mD],[-hd,hw-cc,mD],[-hd+cc,hw,nW]];
    for(const q of pts){ const v=p.clone().addScaledVector(D,q[0]).addScaledVector(W,q[1]); P.push(v.x,v.y,v.z); N.push(q[2].x,q[2].y,q[2].z); } }
  for(let i=0;i<ns-1;i++) for(let j=0;j<8;j++){ const a=i*8+j, b=i*8+(j+1)%8; tri3(P,N,I,a,b,a+8); tri3(P,N,I,b,b+8,a+8); }
  for(const e of [0,ns-1]){ if(!(caps&(e===0?1:2))) continue; const p=st[e][0], q=st[e===0?1:ns-2][0], ax=p.clone().sub(q).normalize(), c0=P.length/3; P.push(p.x,p.y,p.z); N.push(ax.x,ax.y,ax.z);
    for(let j=0;j<8;j++){ const k=(e*8+j)*3; P.push(P[k],P[k+1],P[k+2]); N.push(ax.x,ax.y,ax.z); } for(let j=0;j<8;j++) tri3(P,N,I,c0,c0+1+j,c0+1+(j+1)%8); }
  return makeGeo(P,I,N);
}
const XA=V(1,0,0);
export function roundBox(st,c,o){
  const ns=st.length, sl=(i,k)=>{ const a=st[Math.max(0,i-1)], b=st[Math.min(ns-1,i+1)], dx=b[0]-a[0]; return Math.abs(dx)>1e-9?(b[k]-a[k])/dx:0; };   /* a column's slope along x: the faces lean with the taper */
  return frameLoft(st.map((s,i)=>{ const ty=sl(i,2)+sl(i,4), oz=sl(i,1)+sl(i,3);
    /* the depth's way is y, the width's way z: tilted with the taper of the top and of the outer face (the bottom and the inner face mirror them: near enough for a cast arm) */
    return [V(s[0],s[2],s[1]),V(-ty,1,0).normalize(),V(-oz,0,1).normalize(),s[4],s[3]]; }),c,o);
}
/* section helpers: a closed loop in the (z, y) plane at station x */
export function superSec(x,cz,cy,hw,hh,e,n,off){ const s=[]; for(let k=0;k<n;k++){ const a=(k+(off||0))/n*TAU; s.push(V(x,cy+hh*spow(Math.sin(a),2/e),cz+hw*spow(Math.cos(a),2/e))); } return s; }
/* sections resampled through a Catmull-Rom: sub extra stations between each pair */
export function smoothSecs(secs,sub){
  if(sub<=1) return secs; const nj=secs[0].length, curves=[]; for(let j=0;j<nj;j++) curves.push(new THREE.CatmullRomCurve3(secs.map(s=>s[j]),false,"centripetal"));
  const out=[], ns=(secs.length-1)*sub; for(let i=0;i<=ns;i++){ const t=i/ns; out.push(curves.map(c=>c.getPoint(t))); } return out;
}
/* a superellipsoid blob: radii rx, ry, rz, squareness e (2 = ellipsoid, 4 = pillow); its long axis is X */
export function blob(rx,ry,rz,e,nu,nv){
  const P=[], I=[]; e=e||2.5; nu=nu||8; nv=nv||12;
  for(let i=0;i<=nu;i++){ const f=-PI/2+PI*i/nu, cr=spow(Math.cos(f),2/e), sx=spow(Math.sin(f),2/e);
    for(let j=0;j<nv;j++){ const t=j/nv*TAU; P.push(rx*sx,ry*cr*spow(Math.sin(t),2/e),rz*cr*spow(Math.cos(t),2/e)); } }
  for(let i=0;i<nu;i++) for(let j=0;j<nv;j++){ const a=i*nv+j, b=i*nv+(j+1)%nv, c=(i+1)*nv+j, d=(i+1)*nv+(j+1)%nv; I.push(a,b,c,b,d,c); }
  orient(P,I); return makeGeo(P,I);
}
const cyl=(r0,r1,h,seg,open)=>new THREE.CylinderGeometry(r1,r0,h,seg||8,1,!!open);   /* r0 at the bottom (y 0), r1 at the top; y centred */
/* a cylinder from point a to point b (radius r0 at a, r1 at b) as a geometry already in place */
function rod(a,b,r0,r1,seg,open){ const d=b.clone().sub(a), len=d.length(), g=cyl(r0,r1,len,seg,open); g.translate(0,len/2,0); g.applyMatrix4(fromAxis(a,d)); return g; }
/* a lathe round +Y from [radius, y] points */
const lathe=(pts,seg)=>new THREE.LatheGeometry(pts.map(p=>new THREE.Vector2(Math.max(p[0],1e-4),p[1])),seg||16);
const Zaxis=Tm(0,0,0,PI/2,0,0);                                 /* a lathe's +Y axis becomes +Z (the wheel's axle) */

/* brief 116: AN OPEN SHEET through rows of points (a body panel, the seat's cover, one side of a fender). out = which way its face looks; o.su / o.sv = extra points between the rows / along a row (Catmull-Rom); o.roll = [x, y, z]: the
   border is turned in by this much (a strip round it, sharing the border's points: the edge takes a soft highlight), o.e = which borders (1 the first row, 2 the rows' ends, 4 the last row, 8 the rows' beginnings) */
export function sheet(rows,out,o){
  o=o||{}; let R=rows.map(r=>r.map(p=>V(p[0],p[1],p[2])));
  if(o.sv>1) R=R.map(r=>{ const c=new THREE.CatmullRomCurve3(r,false,"centripetal"), n=(r.length-1)*o.sv, q=[]; for(let i=0;i<=n;i++) q.push(c.getPoint(i/n)); return q; });
  if(o.su>1) R=smoothSecs(R,o.su);
  const nu=R.length, nv=R[0].length, P=[], I=[]; R.forEach(r=>r.forEach(p=>P.push(p.x,p.y,p.z)));
  for(let i=0;i<nu-1;i++) for(let j=0;j<nv-1;j++){ const a=i*nv+j, b=a+1, c=a+nv, d=c+1; I.push(a,b,c,b,d,c); }
  let dot=0; for(let i=0;i<I.length;i+=3){ const a=I[i]*3,b=I[i+1]*3,c=I[i+2]*3, ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],vx=P[c]-P[a],vy=P[c+1]-P[a+1],vz=P[c+2]-P[a+2]; dot+=(uy*vz-uz*vy)*out[0]+(uz*vx-ux*vz)*out[1]+(ux*vy-uy*vx)*out[2]; }
  if(o.roll){ const e=o.e||15, q=o.roll, side=[[],[],[],[]]; for(let j=0;j<nv;j++){ side[0].push(j); side[2].push((nu-1)*nv+nv-1-j); } for(let i=0;i<nu;i++){ side[1].push(i*nv+nv-1); side[3].push((nu-1-i)*nv); }
    const twin={}, tw=k=>{ if(twin[k]==null){ twin[k]=P.length/3; P.push(P[k*3]+q[0],P[k*3+1]+q[1],P[k*3+2]+q[2]); } return twin[k]; };
    side.forEach((s,k)=>{ if(!(e&(1<<k))) return; for(let i=0;i<s.length-1;i++){ const a=s[i], b=s[i+1], na=tw(a), nb=tw(b); I.push(b,a,na,b,na,nb); } }); }
  if(dot<0) for(let i=0;i<I.length;i+=3){ const t=I[i+1]; I[i+1]=I[i+2]; I[i+2]=t; }
  return makeGeo(P,I);
}
/* a frame beam: an upright rounded rectangle (h deep, t thick) led along [x, y, z, h], n = points round it, su = steps between two points */
function beam(path,t,n,su,round){
  const c=new THREE.CatmullRomCurve3(path.map(p=>V(p[0],p[1],p[2])),false,"centripetal"), m=round>1?round-1:(path.length-1)*su, secs=[], fr=[];
  for(let i=0;i<=m;i++){ const u=i/m, p=c.getPoint(u), T=c.getTangent(u), q=u*(path.length-1), k=Math.min(path.length-2,Math.floor(q)), h=path[k][3]+(path[k+1][3]-path[k][3])*(q-k), D=V(-T.y,T.x,0).normalize(), N=T.clone().cross(D).normalize(), s=[];
    if(round){ fr.push([p,D,N,h/2,t/2]); continue; }   /* (round 12: the TV's spar, its edges rounded 8 mm: frameLoft) */
    for(let j=0;j<n;j++){ const a=(j+0.5)/n*TAU, cd=n===4?Math.sign(Math.sin(a)):spow(Math.sin(a),0.45), cn=n===4?Math.sign(Math.cos(a)):spow(Math.cos(a),0.45); s.push(p.clone().addScaledVector(D,cd*h/2).addScaledVector(N,cn*t/2)); }
    secs.push(s); }
  if(round) return frameLoft(fr,0.008,{caps:0});   /* (round = how many stations along the curve: the TV's six; both ends are inside the head tube's and the pivot's castings) */
  return n===4?loftFlat(secs):loft(secs,{});   /* (package 3: the four-sided spar of the TV with flat faces: an aluminium beam, not a pillow) */
}
/* (package 3) a loft whose faces keep their own vertices: each side between two corners takes the light flat, the corners stay sharp; capped at both ends as loft is (same triangles) */
function loftFlat(secs){ const P=[], I=[], ns=secs.length, nj=secs[0].length;
  for(let j=0;j<nj;j++){ const o=P.length/3; secs.forEach(s=>{ const a=s[j], b=s[(j+1)%nj]; P.push(a.x,a.y,a.z,b.x,b.y,b.z); });
    for(let i=0;i<ns-1;i++){ const a=o+i*2, b=a+1, c=a+2, d=a+3; I.push(a,b,c,b,d,c); } }
  for(const e of [0,ns-1]){ const s=secs[e], cx=s.reduce((q,p)=>q+p.x,0)/nj, cy=s.reduce((q,p)=>q+p.y,0)/nj, cz=s.reduce((q,p)=>q+p.z,0)/nj, ci=P.length/3; P.push(cx,cy,cz);
    const r0=P.length/3; s.forEach(p=>P.push(p.x,p.y,p.z)); for(let j=0;j<nj;j++){ const a=r0+j, b=r0+(j+1)%nj; if(e===0) I.push(ci,b,a); else I.push(ci,a,b); } }
  orient(P,I); return makeGeo(P,I); }
/* package 3: THE WELD SEAMS of the close bike: a bead round each spar where it meets the head stock, the middle casting and the pivot casting (the beam's own rounded section, a little bigger), and a ring round both ends of the head tube */
function welds(B){
  const c=new THREE.CatmullRomCurve3(SPAR.map(p=>V(p[0],p[1],p[2])),false,"centripetal"), mt=withMat(MAT.frame,{ao:0.78});
  for(const u of [0.085,0.47,0.80]){ const p=c.getPoint(u), T=c.getTangent(u), D=V(-T.y,T.x,0).normalize(), N=T.clone().cross(D).normalize(), q=u*(SPAR.length-1), k=Math.min(SPAR.length-2,Math.floor(q)), h=SPAR[k][3]+(SPAR[k+1][3]-SPAR[k][3])*(q-k), pts=[];
    for(let j=0;j<=12;j++){ const a=j/12*TAU; pts.push(p.clone().addScaledVector(D,spow(Math.sin(a),0.45)*h*0.535).addScaledVector(N,spow(Math.cos(a),0.45)*0.0168)); }
    B.addM(sweep(pts,0.0030,4,{ns:24,caps:false}),mt); }
  for(const s of [0.722,0.866]){ const g=new THREE.TorusGeometry(0.0368,0.0030,4,18); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0,0,1),UA)); const p=axisPt(s); g.translate(p.x,p.y,p.z); B.add(g,mt); }
}
/* rows across the bike from half rows [z, y] (the middle first): left edge ... middle ... right edge */
const across=(x,half)=>half.slice(1).reverse().map(p=>[x,p[1],-p[0]]).concat(half.map(p=>[x,p[1],p[0]]));
/* the seat's cover: one row of the table SEATR as half a section (n = points from the middle to the lower edge: 3 far, 4 middle, 7 close): a gently crowned top, a rounded shoulder, the side going out and down */
function seatRow(r,n){ const x=r[0], y=r[1], yl=r[2], a=r[3], b=r[4], h=y-yl, k=Math.min(1,h/0.050);
  return across(x,n<=3?[[0,y],[a*0.94,y-0.012*k],[b,yl]]:n===4?[[0,y],[a*0.70,y-0.003*k],[a+(b-a)*0.15,y-0.026*k],[b,yl]]:[[0,y],[a*0.42,y-0.001*k],[a*0.74,y-0.005*k],[a*0.94,y-0.014*k],[a+(b-a)*0.18,y-0.029*k],[a+(b-a)*0.62,yl+0.45*(y-0.029*k-yl)],[b,yl]]); }
/* a fender's upper face from one row of RFND / FFND: a rib along the middle, a low crown, the sides turned down; and its lower face, a little inside and under it (end = the tail's or the nose's row, where the two faces meet) */
function fendTop(r,n){ const x=r[0], y=r[1], w=r[2], dp=r[3], k=Math.min(1,dp/0.030); return across(x,n<=3?[[0,y+0.004],[w*0.74,y-0.007*k],[w,y-dp]]:n===4?[[0,y+0.007],[w*0.32,y],[w*0.86,y-0.009*k],[w,y-dp]]:[[0,y+0.007],[w*0.15,y+0.006],[w*0.27,y],[w*0.62,y-0.002*k],[w*0.87,y-0.009*k],[w*0.97,y-0.010*k-(dp-0.010*k)*0.40],[w,y-dp]]); }
function fendLow(r,n,end){ const x=r[0], y=r[1], w=r[2], dp=r[3], k=Math.min(1,dp/0.030), q=end?0:1; return across(x,n<=3?[[0,y+0.002-0.010*q],[w*0.78,y-0.008*k-0.010*k*q],[w,y-dp]]:[[0,y+0.004-0.011*q],[w*0.55,y-0.002-0.008*q],[w*0.86,y-0.012*k-0.010*k*q],[w,y-dp]]); }
/* rows and points picked out of a table (the farther levels of detail take fewer; the ends always stay) */
const pick=(t,ks)=>ks.map(k=>t[k]), pickv=(t,ks,vs)=>ks.map(k=>vs.map(v=>t[k][v]));

/* ---------------- wheels ---------------- */
/* the tyre's cross section (radius, half width) from the bead to the crown, one side; the knobs stand on it */
const TYRE_F={bead:[[0.2685,0.0235],[0.2755,0.0300],[0.289,0.0385],[0.305,0.0420],[0.317,0.0350],[0.3225,0.0190],[0.3245,0.0]], knobH:0.0155, w:0.041, name:"front"};
const TYRE_R={bead:[[0.2430,0.0285],[0.2535,0.0345],[0.268,0.0525],[0.286,0.0585],[0.304,0.0540],[0.318,0.0400],[0.3225,0.0200],[0.3235,0.0]], knobH:0.0165, w:0.0585, name:"rear"};
function tyreGeo(ty,seg,d){
  const bl=ty.bead.length, bd=d>=2?ty.bead:TV?[ty.bead[0],ty.bead[Math.round(bl*0.45)],[ty.bead[bl-1][0],0]]:ty.bead.filter((p,i)=>i%2===0||i===ty.bead.length-1);
  const pts=[]; bd.forEach(p=>pts.push([p[0],-p[1]])); for(let i=bd.length-2;i>=0;i--) pts.push([bd[i][0],bd[i][1]]);
  /* a lathe wants increasing "y" (here: z) for outward normals: build from -z to +z */
  const g=lathe(pts.map(p=>[p[0],p[1]]),seg); g.applyMatrix4(Zaxis); return g;
}
/* the knobs: truncated pyramids standing on the crown. rows = [z of the row, angular offset in steps]; hl, hw = half length and half width at the base */
function crownAt(ty,z){ z=Math.abs(z); const b=ty.bead; for(let i=b.length-1;i>=1;i--){ if(z<=b[i-1][1]+1e-9){ const z0=b[i][1], z1=b[i-1][1], t=z1===z0?0:(z-z0)/(z1-z0); return b[i][0]+(b[i-1][0]-b[i][0])*clamp(t,0,1); } } return b[0][0]; }
function addKnobs(B,ty,N,rows,mat,hl,hw,lite){
  const sl=[-1,1,1,-1], sw=[-1,-1,1,1];
  for(let k=0;k<N;k++) rows.forEach(r=>{
    const thc=(k+r[1])/N*TAU, zc=r[0], P=[], I=[], base=[], top=[];
    for(let q=0;q<4;q++){
      const zb=zc+sw[q]*hw, tb=thc+sl[q]*hl/0.33, zt=zc+sw[q]*hw*0.74, tt=thc+sl[q]*hl*0.74/0.33, rb=crownAt(ty,zb)-0.002, rt=WR-zt*zt/0.30;
      base.push(V(Math.cos(tb)*rb,Math.sin(tb)*rb,zb)); top.push(V(Math.cos(tt)*rt,Math.sin(tt)*rt,zt)); }
    const faces=[[top[0],top[1],top[2],top[3]],[base[0],base[1],top[1],top[0]],[base[1],base[2],top[2],top[1]],[base[2],base[3],top[3],top[2]],[base[3],base[0],top[0],top[3]]];
    const fl=lite?[faces[0],faces[1],faces[3]]:faces;
    const mid=V(0,0,0); base.concat(top).forEach(p=>mid.add(p)); mid.multiplyScalar(1/8);
    fl.forEach(f=>{ const b0=P.length/3; f.forEach(p=>P.push(p.x,p.y,p.z));
      /* point the face away from the knob's middle */
      const e1=f[1].clone().sub(f[0]), e2=f[2].clone().sub(f[0]), nrm=e1.cross(e2), c=f[0].clone().add(f[2]).multiplyScalar(0.5).sub(mid);
      if(nrm.dot(c)>=0) I.push(b0,b0+1,b0+2,b0,b0+2,b0+3); else I.push(b0,b0+2,b0+1,b0,b0+3,b0+2); });
    B.add(makeGeo(P,I),withMat(mat,{uv:"none",noGrad:true}));
  });
}
function wheelBuild(d,rear){
  const B=new Builder(), ty=rear?TYRE_R:TYRE_F, seg=d>=2?36:d===1?28:12, nk=rear?24:26;   /* (package 3: the middle bike's wheels 28 corners on every tier, 18 before: the nearest bikes of HIGH beyond the close level showed corners in the rim) */
  /* tyre carcass */
  B.add(tyreGeo(ty,seg,d),withMat(MAT.tread,{uv:"none",noGrad:true}));
  /* knobs: centre, mid and shoulder rows, staggered */
  if(d>=2){ const zs=rear?[0.0185,0.039]:[0.0135,0.030];
    addKnobs(B,ty,nk,[[0,0,0],[zs[0],0.5,0.12],[-zs[0],0.5,-0.12],[zs[1],0.0,0.45],[-zs[1],0.0,-0.45]],MAT.tread,rear?0.0155:0.014,rear?0.0105:0.0095); }
  else if(d===1){ const zs=rear?0.030:0.024; if(TV) addKnobs(B,ty,15,[[0,0,0],[rear?0.036:0.027,0.5,0],[rear?-0.036:-0.027,0.5,0]],MAT.tread,rear?0.0195:0.0190,rear?0.0135:0.0105,true); else addKnobs(B,ty,rear?18:20,[[0,0,0],[zs,0.5,0.25],[-zs,0.5,-0.25]],MAT.tread,rear?0.019:0.017,rear?0.0135:0.0125,true); }
  /* the rim: bead seat, lips, barrel */
  const rb=rear?0.2413:0.2667, rl=rear?0.2535:0.2755, rw=rear?0.0273:0.0203, ri=rb-0.012;
  const rimPts=d>=2?[[rl,rw-0.004],[rl,rw],[ri+0.004,rw],[ri,rw-0.005],[ri-0.004,0],[ri,-rw+0.005],[ri+0.004,-rw],[rl,-rw],[rl,-rw+0.004]]:(TV?[[rl,rw],[ri-0.002,0],[rl,-rw]]:[[rl,rw],[ri,rw*0.80],[ri,-rw*0.80],[rl,-rw]]); const rim=lathe(rimPts,seg); rim.applyMatrix4(Zaxis); B.add(rim,withMat(eraMat("rimK"),{uv:"none",noGrad:true}));
  /* hub: shell, flanges, end caps */
  const hubW=rear?0.052:0.044, hubPts=[[0.012,-hubW-0.016],[0.026,-hubW-0.016],[0.026,-hubW],[0.040,-hubW],[0.040,-hubW+0.007],[0.030,-hubW+0.012],[0.030,hubW-0.012],[0.040,hubW-0.007],[0.040,hubW],[0.026,hubW],[0.026,hubW+0.016],[0.012,hubW+0.016]];
  const hub=lathe(d>=2?hubPts:(TV?[[0.012,-hubW-0.016],[0.040,-hubW],[0.040,hubW],[0.012,hubW+0.016]]:[[0.012,-hubW-0.016],[0.040,-hubW],[0.030,-hubW+0.012],[0.030,hubW-0.012],[0.040,hubW],[0.012,hubW+0.016]]),d>=2?16:8); hub.applyMatrix4(Zaxis); B.add(hub,withMat(MAT.hub,{uv:"none",noGrad:true}));
  /* spokes: 36 laced in two sets (d2), 16 (d1) */
  const nsp=d>=2?18:d===1?(TV?8:9):0;   /* (number 30f: the wheel was a disc with four spokes a side on the TV) */
  for(let k=0;k<nsp;k++) for(const sd of [-1,1]){ const th=k/nsp*TAU+(sd>0?PI/nsp:0), off=(sd>0?1:-1)*0.5, a=V(Math.cos(th)*0.040,Math.sin(th)*0.040,sd*hubW*0.9), th2=th+off*0.62, b=V(Math.cos(th2)*(ri-0.003),Math.sin(th2)*(ri-0.003),sd*rw*0.35);
    B.add(TV?strip2(a,b,0.0030):rod(a,b,0.0025,0.0025,3,true),withMat(MAT.spoke,{uv:"none",noGrad:true})); }   /* (package 3: the TV's spokes flat strips, 4 triangles instead of 6: they are a pixel wide there) */
  /* brake disc (right, +z): wave rotor and its carrier; the rear has the sprocket on the left */
  const drum=rear?OLD.cur().drumR:OLD.cur().drumF;
  if(d>=1&&drum) dressDrum({THREE,Builder,V,Tm,cyl,withMat,MAT,sweep,lathe,rod,Zaxis},B,rear,d,TV);
  /* (package 3, "hubcaps like a car": a solid carrier filled the disc from the hub to the braking band, and the TV's band had 12 corners) THE BRAKE DISC: a thin wave band (#8a8d92) with its ring of dark holes, held to the hub by five or six
     narrow dark arms with open space between them, so the wheel is seen through the disc as through the spokes; the band has 48 / 24 / 16 corners (close / middle / the TV's middle), the middle bikes' holes and arms on the outer face only (the budget) */
  /* (package 3: the front disc and its caliper are on the LEFT, as on every modern motocross bike, the hose crossing behind the plate from the right lever: seen from the right a bike showed two discs) */
  if(d>=1&&!drum){ const R=rear?0.119:0.133, zd=rear?0.052:-0.047, zs=Math.sign(zd), nw=d>=2?48:(TV?16:24), P=[], I=[], rIn=R-0.028;
    for(let i=0;i<nw;i++){ const t=i/nw*TAU, ro=R+(d>=2?0.0045*Math.cos(t*(rear?10:12)):0); P.push(Math.cos(t)*ro,Math.sin(t)*ro,zd+0.0025,Math.cos(t)*rIn,Math.sin(t)*rIn,zd+0.0025,Math.cos(t)*ro,Math.sin(t)*ro,zd-0.0025,Math.cos(t)*rIn,Math.sin(t)*rIn,zd-0.0025); }
    for(let i=0;i<nw;i++){ const j=(i+1)%nw, a=i*4, b=j*4; I.push(a,b,a+1,b,b+1,a+1, a+2,a+3,b+2,b+2,a+3,b+3); if(d>=2) I.push(a,a+2,b,b,a+2,b+2, a+1,b+1,a+3,b+1,b+3,a+3); }
    orient(P,I); B.add(makeGeo(P,I),withMat(MAT.disc,{uv:"none",noGrad:true,ctl:7}));   /* (package 3: ctl 7 = bare metal the pads keep clean: the mud barely sticks, r3d-bike.js) */
    /* (the disc's holes: a ring of dark dashes a little inside the rim, on both faces) */
    { const nh=d>=2?24:12, HP=[], HI=[], r0=R-0.0225, r1=R-0.0105; for(const sz of [zs,-zs]){ const nk=sz===zs||d>=2?nh:(TV?6:12); for(let i=0;i<nk;i++){ const t0=(i+0.12)/nk*TAU, t1=(i+0.62)/nk*TAU, b=HP.length/3, z=zd+sz*0.0027;
        HP.push(Math.cos(t0)*r0,Math.sin(t0)*r0,z,Math.cos(t1)*r0,Math.sin(t1)*r0,z,Math.cos(t1)*r1,Math.sin(t1)*r1,z,Math.cos(t0)*r1,Math.sin(t0)*r1,z);
        if(sz>0) HI.push(b,b+2,b+1,b,b+3,b+2); else HI.push(b,b+1,b+2,b,b+2,b+3); } }   /* (package 3: each face's dashes now face out from it: they faced the disc and were never drawn; the inner face has its own, coarser on the TV: from the other side the disc was a plain washer) */
      const hg=new THREE.BufferGeometry(); hg.setAttribute("position",new THREE.Float32BufferAttribute(HP,3)); hg.setIndex(HI); hg.computeVertexNormals(); B.add(hg,withMat(MAT.discD,{uv:"none",noGrad:true})); }
    /* the carrier's arms from the hub's flange to the band (the middle bikes: flat strips on the outer face) */
    const na=rear?5:6, a0=0.040, a1=rIn+0.004, al=a1-a0;
    for(let k=0;k<na;k++){ const t=(k+0.25)/na*TAU, mx=Math.cos(t)*(a0+al/2), my=Math.sin(t)*(a0+al/2);
      if(d<2){ const c=Math.cos(t), s=Math.sin(t), q=[-s*0.0075,c*0.0075], AP=[], AI=[]; for(const sz of [zs]){ const b=AP.length/3, z=zd+sz*0.0030; AP.push(c*a0+q[0],s*a0+q[1],z,c*a1+q[0],s*a1+q[1],z,c*a1-q[0],s*a1-q[1],z,c*a0-q[0],s*a0-q[1],z); if(sz>0) AI.push(b,b+2,b+1,b,b+3,b+2); else AI.push(b,b+1,b+2,b,b+2,b+3); }
        const ag=new THREE.BufferGeometry(); ag.setAttribute("position",new THREE.Float32BufferAttribute(AP,3)); ag.setIndex(AI); ag.computeVertexNormals(); B.add(ag,withMat(MAT.discD,{uv:"none",noGrad:true})); }
      else B.add(new THREE.BoxGeometry(al,d>=2?0.017:0.015,0.0052),withMat(MAT.discD,{m:Tm(mx,my,zd,0,0,t),uv:"none",noGrad:true})); } }
  if(d>=1){
    if(rear){ /* THE REAR SPROCKET (left; package 3: dark anodized alloy, 48 teeth on the close bike, the TV's 8 bumps became 16): a toothed ring on a carrier */
      const nt=d>=2?48:(TV?16:24), ro=0.1220, ri2=0.1165, zS=-0.056, SP=[], SI=[];
      if(d>=2){ for(let i=0;i<nt*2;i++){ const t=i/(nt*2)*TAU, r=(i%2?ri2:ro); SP.push(Math.cos(t)*r,Math.sin(t)*r,zS+0.0035,Math.cos(t)*0.092,Math.sin(t)*0.092,zS+0.0035,Math.cos(t)*r,Math.sin(t)*r,zS-0.0035,Math.cos(t)*0.092,Math.sin(t)*0.092,zS-0.0035); }
        const nn=nt*2; for(let i=0;i<nn;i++){ const j=(i+1)%nn, a=i*4, b=j*4; SI.push(a,b,a+1,b,b+1,a+1, a+2,a+3,b+2,b+2,a+3,b+3, a,a+2,b,b,a+2,b+2); } }
      else { const nn=nt*2; for(const sz of [1,-1]){ const o=SP.length/3; for(let i=0;i<nn;i++){ const t=i/nn*TAU, r=(i%2?ri2:ro); SP.push(Math.cos(t)*r,Math.sin(t)*r,zS+sz*0.0035); } for(let k=0;k<nt;k++){ const t=k/nt*TAU; SP.push(Math.cos(t)*0.092,Math.sin(t)*0.092,zS+sz*0.0035); }
          const ix=i=>o+(i%nn), iy=k=>o+nn+(k%nt); for(let k=0;k<nt;k++) SI.push(iy(k),ix(2*k),ix(2*k+1), iy(k),ix(2*k+1),ix(2*k+2), iy(k),ix(2*k+2),iy(k+1)); } }
      orient(SP,SI); B.add(makeGeo(SP,SI),withMat(MAT.sprk,{uv:"none",noGrad:true}));
      /* the sprocket's web (milestone 2): six arms and a bolt ring from the carrier to the hub, the big lightening holes between them */
      if(d>=1&&!TV){ for(let k=0;k<6;k++){ const t=(k+0.5)/6*TAU; B.add(new THREE.BoxGeometry(0.060,0.014,0.0055),withMat(MAT.sprk,{m:Tm(Math.cos(t)*0.065,Math.sin(t)*0.065,zS,0,0,t),uv:"none",noGrad:true})); }
        const wr=lathe([[0.034,zS-0.003],[0.044,zS-0.003],[0.044,zS+0.003],[0.034,zS+0.003]],d>=2?18:10); wr.applyMatrix4(Zaxis); B.add(wr,withMat(MAT.sprk,{uv:"none",noGrad:true})); } } }
  return B.geometry();
}
export function buildWheel(d,rear){ return wheelBuild(d,rear); }

/* ---------------- the frame, engine, bodywork and exhaust (the chassis) ---------------- */
let TV=false;   /* the Fire TV level: the middle bike with fewer sides, knobs and teeth (brief 99 fix 1: the stick's budget) */
const S=(d,a,b,c)=>d>=2?a:(d===1&&!TV)?b:c;
/* the bodywork (brief 116): L = the level: 3 close, 2 middle, 1 the TV's middle, 0 far */
function plastics(B,L){
  const P=withMat(MAT.plastic,{ao:1}), iv=L>=2?[0,1,2,3]:[0,1,3], su=L>=3?3:1, sv=L>=3?2:1;
  /* the seat: one matt cover */
  const sr=L>=3?SEATR:pick(SEATR,L===2?[0,1,2,3,4,5,6,7,8,9]:L===1?[0,1,2,4,5,6,8,9]:[0,2,4,6,9]), sn=L>=3?7:L>=1?4:3;
  B.add(sheet(sr.map(r=>seatRow(r,sn)),[0,1,0],{su:L>=3?2:1}),withMat(MAT.seat,{ao:1}));
  B.add(sheet([across(-0.612,[[0,0.981],[0.086,0.978],[0.089,0.971]]),across(-0.602,[[0,0.955],[0.080,0.952],[0.084,0.948]])],[-1,0,0]),withMat(MAT.seat,{ao:0.6}));   /* its back end */
  B.mark('before-panels');
  /* the side panels: slim wedges along the seat, a crease along the middle (two faces that do not share their shading: pressed plastic, not a balloon), their lower and rear edges rolled in, the inside of their tail dark; the black covers under them */
  const pk=L>=1?[0,1,2,3,4]:[0,2,4]; B.addM(sheet(pickv(PNL,pk,[0,1]),[0,0,1],{su:su,roll:L>=1?[0.004,0.004,-0.016]:null,e:4}),P); B.addM(sheet(pickv(PNL,pk,[1,2]),[0,0,1],{su:su,roll:L>=1?[0.004,0.004,-0.016]:null,e:6}),P);
  if(L>=1) B.addM(sheet(pickv(PNL,[2,3,4],[0,2]).map(r=>r.map(p=>[p[0]+0.004,p[1]+0.004,p[2]-0.015])),[0,0,-1]),withMat(MAT.side,{ao:0.6}));
  B.addM(sheet(L>=1?CVR:pickv(CVR,[0,1,3],[0,2]),[0,0,1],{su:su,sv:L>=3?3:1,roll:L>=1?[0.004,0.004,-0.012]:null,e:7}),withMat(MAT.tank,{ao:0.85}));   /* (round 12: rolled on the TV too: its edge was a knife) */
  /* the airbox between them: dark */
  { const na=S3(L,10,8,8,6), of=L>=3?0:0.5; B.add(loft([superSec(-0.10,0,0.800,0.080,0.080,3.5,na,of),superSec(-0.36,0,0.838,0.092,0.072,3.5,na,of),superSec(-0.600,0,0.945,0.090,0.022,3.5,na,of)],{}),withMat(MAT.side,{ao:0.75})); }   /* (round 12: four points made the TV's and the far bike's airbox a diamond, a plank on edge) */
  /* (package 3) the airbox's lower wall on the right, between the rear tyre and the silencer: dark; seen from the left the silencer no longer shows through the bike under the side panel (one more pale metal in every left side view), from the right it is the dark ground behind the silencer; 12 mm off the tyre, 7 cm above the swing arm at full travel */
  if(L>=1){ const q=[[-0.30,0.79],[-0.62,0.86],[-0.62,0.70],[-0.34,0.60]], zw=0.072, WP=[], WI=[]; for(const sz of [1,-1]){ const o=WP.length/3; q.forEach(p=>WP.push(p[0],p[1],zw+sz*0.001)); if(sz>0) WI.push(o,o+1,o+2,o,o+2,o+3); else WI.push(o,o+2,o+1,o,o+3,o+2); }
    B.add(makeGeo(WP,WI),withMat(MAT.side,{ao:0.55,uv:"none"})); }
  B.mark('before-fender');
  /* the rear fender: a thin crowned sheet, its lower face dark in its own shade */
  const fr=L>=2?RFND:pick(RFND,L===1?[0,1,2,4,5,7]:[0,1,3,5,7]);
  B.add(sheet(fr.map(r=>fendTop(r,L>=3?7:L>=1?4:3)),[0,1,0],{su:L>=3?2:1}),withMat(MAT.guard,{ao:1}));
  B.add(sheet(fr.map((r,i)=>fendLow(r,L>=2?4:3,i===fr.length-1)),[0,-1,0]),withMat(MAT.guard,{ao:0.62}));
  B.mark('before-tank');
  /* the tank's cover (dark) between the shrouds, its filler cap */
  const tk=(L>=1?TANK:pick(TANK,[0,2,3,5])), tn=L>=3?5:3;
  if(!OLD.cur().roundTank){ B.add(sheet(tk.map(r=>across(r[0],tn===5?[[0,r[1]],[r[2]*0.45,r[1]-0.003],[r[2]*0.80,r[1]-0.014],[r[2],r[1]-0.040],[r[2]*1.02,r[3]]]:[[0,r[1]],[r[2]*0.80,r[1]-0.012],[r[2],r[3]]])),[0,1,0],{su:L>=3?2:1}),withMat(MAT.tank,{ao:0.95}));
  if(L>=1) B.add(lathe([[0.031,0],[0.031,0.017],[0.026,0.022],[0.001,0.022]],S3(L,14,8,6)),withMat(MAT.cap,{m:Tm(0.205,1.026,0,0,0,-0.03),uv:"none"})); }
  /* the shrouds: wings standing off the tank, open at the front: the shoulder and the flank with a crease between them, the front and lower edges rolled in, and a dark inner face */
  const hu=L>=2?[0,1,2,3,4,5]:L===1?[0,1,2,3,5]:[0,2,3,5], oe=OLD.cur();
  if(!oe.air){ B.addM(sheet(pickv(SHR,hu,[0,1]),[0,0,1],{su:su,roll:L>=1?[-0.008,0.006,-0.024]:null,e:1}),P); B.addM(sheet(pickv(SHR,hu,L>=2?[1,2,3]:[1,3]),[0,0,1],{su:su,sv:sv,roll:L>=1?[-0.008,0.006,-0.024]:null,e:3}),P);
  if(L>=1) B.addM(sheet(pickv(SHR,L>=2?[0,1,2]:[0,1],[0,1,3]).map(r=>r.map(p=>[p[0]-0.012,p[1]+0.004,p[2]-0.013])),[0,0,-1]),withMat(MAT.side,{ao:0.7})); }   /* (no radiators, no shrouds: the old seasons) */
}
const S3=(L,a,b,c,f)=>L>=3?a:L===2?b:(L===0&&f!=null?f:c);   /* (f: the far bike's own, when it differs from the TV's) */
function bodyBuild(d){
  const B=new Builder(), sg=S(d,8,5,4), per=S(d,3,1,1), v3=p=>V(p[0],p[1],p[2]);
  /* ---- the aluminium twin-spar frame: deep beams from the steering head round the engine down to the pivot, two tubes under the engine ---- */
  B.addM(beam(SPAR,0.030,S(d,10,6,4),S(d,3,1,1),TV?6:0),withMat(MAT.frame,{ao:0.95}));
  B.add(rod(axisPt(0.712),axisPt(0.876),0.034,0.036,S(d,14,8,6)),withMat(MAT.frame,{ao:0.9}));                  /* the head tube */
  B.addM(sweep(CRDL.map(v3),0.0145,S(d,6,4,3),{per:per,caps:false}),withMat(MAT.frame,{ao:0.7}));
  if(d>=2) welds(B);   /* (package 3) the weld seams where the spars meet the head stock and the pivot castings */
  if(!TV&&d>=1) B.addM(sweep([V(-0.13,0.770,0.078),V(-0.36,0.868,0.080),V(-0.60,0.940,0.070)],0.0125,S(d,6,4,3),{per:per,caps:false}),withMat(MAT.alu,{ao:0.55}));   /* the subframe */
  B.mark('before-frame');
  /* the swingarm pivot's bolt, the skid plate (a black guard under the engine) */
  B.add(rod(V(-0.17,0.44,-0.120),V(-0.17,0.44,0.120),0.0155,0.0155,S(d,8,6,5)),withMat(MAT.steel,{ao:0.8}));
  B.add(blob(0.190,0.022,0.092,4,S(d,6,4,3),S(d,14,8,6)),withMat(MAT.skid,{m:Tm(0.045,0.352,0,0,0,0.05),ao:0.85}));
  B.mark('before-engine');
  /* ---- the engine: cases, covers, a smooth water-cooled cylinder leaning a little forward, the head and its cover ---- */
  const CASE=eraMat("caseM"), CVR0=eraMat("cover");   /* (package 3: dark magnesium today, natural alloy before 2000) */
  B.add(blob(0.170,0.118,0.098,3,S(d,10,5,4),S(d,16,8,6)),withMat(CASE,{m:Tm(0.012,0.468,0),ao:0.85}));
  if(d>=2) B.add(blob(0.100,0.085,0.090,3,6,12),withMat(CASE,{m:Tm(-0.095,0.450,0),ao:0.8}));                                       /* the gearbox */
  B.add(lathe(TV?[[0.082,0],[0.082,0.030],[0.070,0.040],[0.001,0.040]]:[[0.001,0],[0.080,0],[0.083,0.006],[0.083,0.030],[0.071,0.040],[0.001,0.040]],(TV?12:S(d,24,16,8))),withMat(CVR0,{m:Tm(0.005,0.472,0.092,PI/2,0,0),uv:"none",ao:0.95}));   /* clutch cover (right; package 3: round, 16 corners on the middle bikes, 10 before) */
  if(d>=2){ for(let k=0;k<8;k++){ const a=k/8*TAU+0.2; B.add(cyl(0.0065,0.0065,0.012,6),withMat(MAT.bolt,{m:Tm(0.005+Math.cos(a)*0.074,0.472+Math.sin(a)*0.074,0.124,PI/2,0,0),uv:"none"})); }
    B.add(lathe([[0.001,0],[0.045,0],[0.045,0.004],[0.001,0.006]],16),withMat(CASE,{m:Tm(0.005,0.472,0.130,PI/2,0,0),uv:"none"})); }
  B.add(lathe(TV?[[0.072,0],[0.072,0.022],[0.060,0.030],[0.001,0.030]]:[[0.001,0],[0.070,0],[0.073,0.006],[0.073,0.022],[0.061,0.030],[0.001,0.030]],(TV?12:S(d,22,16,8))),withMat(CVR0,{m:Tm(0.060,0.480,-0.090,-PI/2,0,0),uv:"none",ao:0.9}));    /* ignition cover (left) */
  if(d>=2) B.add(blob(0.075,0.062,0.030,3,5,10),withMat(CASE,{m:Tm(-0.105,0.440,-0.100)}));                                       /* sprocket cover (left) */
  const la=0.13, ax=V(Math.sin(la),Math.cos(la),0), cb=V(0.076,0.545,0), at=t=>cb.clone().addScaledVector(ax,t), up=(t,x)=>Tm(at(t).x+(x||0),at(t).y,0,0,0,-la);
  B.add(blob(0.108,0.076,0.074,4,S(d,6,4,3),S(d,14,8,6)),withMat(MAT.cyl,{m:Tm(at(0.095).x,at(0.095).y,0,0,0,PI/2-la),ao:0.8}));
  B.add(blob(0.084,0.046,0.086,3.4,S(d,5,4,3),S(d,12,8,6)),withMat(MAT.head,{m:up(0.212),ao:0.8}));
  if(d>=1) B.add(blob(0.072,0.030,0.080,3.6,S(d,4,3,3),S(d,10,8,6)),withMat(MAT.cap,{m:up(0.272,0.002),ao:0.75}));                        /* the cam cover (black) */
  if(d>=1) B.add(rod(V(0.040,0.775,0),V(-0.120,0.800,0),0.030,0.046,S(d,8,6,4)),withMat(MAT.black,{ao:0.5}));                            /* throttle body and airbox boot */
  const OE=OLD.cur(), KIT={THREE,Builder,V,Tm,cyl,withMat,MAT,sweep,lathe,rod,blob,Zaxis,HDR};   /* OE: the era of the race on the screen */
  if(!OE.air) B.addM(new THREE.BoxGeometry(0.030,0.240,0.090),withMat(MAT.rad,{m:Tm(0.300,0.785,0.102,0,0,-0.52),ao:0.7}));                          /* radiators, behind the shrouds' front edge */
  if(d>=2&&!OE.air) for(let k=0;k<9;k++){ const q=(k-4)*0.026; B.addM(new THREE.BoxGeometry(0.004,0.004,0.086),withMat(MAT.aluD,{m:Tm(0.300+Math.sin(0.52)*q+0.0150*Math.cos(0.52),0.785+Math.cos(0.52)*q-0.0150*Math.sin(0.52),0.102,0,0,-0.52),uv:"none",ao:0.8})); }   /* their fins */
  B.mark('before-seat');
  /* ---- the bodywork ---- */
  plastics(B,d>=2?3:TV?1:2); if(OE.air) dressAir(KIT,B,d,TV); if(OE.roundTank) dressTank(KIT,B,d,TV); if(OE.old&&OE.pipe) dressPipe(KIT,B,d,TV);
  B.mark('before-exhaust');
  /* ---- the exhaust: the header out of the front of the head, round the right of the engine, the silencer behind the right panel ---- */
  B.add(sweep(HDR.map(v3),t=>0.0195-0.002*t,S(d,10,6,4),{per:S(d,3,1,1),caps:false}),withMat(MAT.exh,{ao:0.9}));
  if(d>=1){ B.add(sweep(HDR.slice(0,3).map(v3),0.0201,S(d,10,6,4),{per:S(d,3,1,1),caps:false}),withMat(MAT.heat,{ao:0.9}));   /* (the pipe's first hand span next to the head: heat-blued) */
    if(!TV) B.add(sweep(HDR.slice(2,5).map(v3),0.0200,S(d,10,6,4),{per:S(d,3,1,1),caps:false}),withMat(MAT.heatG,{ao:0.9})); }   /* (package 3: then straw gold, then the polished steel of the rest) */
  { const md=MUF.D, mp=MUF.P, mq=new THREE.Quaternion().setFromUnitVectors(V(0,1,0),md), me=mp.clone().addScaledVector(md,MUF.L), sc=a=>a.map(p=>[p[0]*MUF.R,p[1]*MUF.L/0.52]);
    B.add(lathe(sc(d>=2?[[0.001,0.0],[0.022,0.0],[0.040,0.05],[0.0520,0.12],[0.0545,0.20],[0.0545,0.44],[0.051,0.47],[0.041,0.505],[0.034,0.52],[0.001,0.52]]:[[0.020,0.0],[0.0530,0.13],[0.0545,0.44],[0.034,0.52],[0.001,0.52]]),S(d,24,12,10)),
      withMat(MAT.muff,{m:new THREE.Matrix4().compose(mp,mq,V(MUF.SX,1,MUF.SZ)),uv:"none",ao:1}));
    /* the end cap (milestone 2): a bright machined ring round a dark face and a short outlet pipe, the first thing the chase camera sees */
    const mcm=new THREE.Matrix4().compose(me,mq,V(MUF.SX,1,MUF.SZ));
    B.add(lathe(d>=1&&!TV?[[0.0300,-0.002],[0.0362,0.0],[0.0376,0.006],[0.0376,0.017],[0.0330,0.023],[0.0215,0.023],[0.0205,0.019]]:[[0.03,0],[0.0376,0.006],[0.0376,0.017],[0.021,0.023]],S(d,18,12,8)),withMat(MAT.capR,{m:mcm,uv:"none",ao:1}));
    B.add(lathe([[0.0215,0.019],[0.0215,0.010],[0.001,0.010]],S(d,14,10,6)),withMat(MAT.cap,{m:mcm,uv:"none"}));
    if(d>=1&&!TV){ B.add(lathe([[0.0168,0.008],[0.0168,0.040],[0.0150,0.041]],S(d,14,8,6)),withMat(MAT.steel,{m:mcm,uv:"none"})); B.add(lathe([[0.0150,0.041],[0.0150,0.012],[0.001,0.012]],S(d,12,8,6)),withMat(MAT.outlet,{m:mcm,uv:"none"})); }
    if(d>=2) B.add(lathe([[0.0552,0.150],[0.0566,0.152],[0.0566,0.166],[0.0552,0.168]],24),withMat(MAT.aluD,{m:new THREE.Matrix4().compose(mp,mq,V(MUF.SX,1,MUF.SZ)),uv:"none"})); }   /* its strap */
  B.mark('before-hoses');
  /* radiator hoses, the water pump cover, the cables below the head tube (their tops turn with the bars: steerBuild) */
  if(d>=1&&!TV&&!OE.air){ const hs=S(d,7,5,4), hp={per:S(d,3,1,1),caps:true};
    B.add(sweep([V(0.262,0.690,0.090),V(0.232,0.620,0.112),V(0.182,0.560,0.122),V(0.120,0.525,0.110)],0.0115,hs,hp),withMat(MAT.hose,{ao:0.75}));
    if(d>=2){ B.add(sweep([V(0.262,0.690,-0.090),V(0.222,0.640,-0.070),V(0.180,0.690,-0.050),V(0.140,0.735,-0.045)],0.0110,hs,hp),withMat(MAT.hose,{ao:0.65}));
      B.add(lathe([[0.001,0],[0.034,0],[0.036,0.006],[0.036,0.016],[0.030,0.020],[0.001,0.020]],16),withMat(MAT.cover,{m:Tm(0.112,0.512,0.096,PI/2,0,0),uv:"none",ao:0.85}));
      B.add(sweep([V(0.348,0.985,-0.036),V(0.315,0.930,-0.040),V(0.255,0.850,-0.045),V(0.160,0.700,-0.092)],0.0038,5,{per:2,caps:false}),withMat(MAT.cable,{ao:0.6}));
      B.add(sweep([V(0.328,0.975,0.052),V(0.290,0.930,0.046),V(0.200,0.850,0.040),V(0.050,0.790,0.036)],0.0034,5,{per:2,caps:false}),withMat(MAT.cable,{ao:0.6})); } }
  B.mark('before-pegs');
  /* ---- the kick lever (brief 100; turned and folded by the shader: aMat kind 7; the foot bar is the part of it with z over 0.187) ---- */
  { const KK=KICK, a0=KK.TH0, tip=V(KK.PX+KK.ARM*Math.cos(a0),KK.PY+KK.ARM*Math.sin(a0),KK.ZA), ms=S(d,8,6,5);
    if(!TV) B.add(cyl(0.016,0.016,0.075,ms),withMat(MAT.lever,{kind:7,tint:0,m:Tm(KK.PX,KK.PY,0.1355,PI/2,0,0),uv:"none",ao:0.9}));                       /* the boss on the kick shaft */
    B.add(rod(V(KK.PX,KK.PY,KK.ZA),tip,0.0125,0.0095,ms),withMat(MAT.lever,{kind:7,tint:0,uv:"none",ao:0.95}));                                      /* the arm */
    if(!TV) B.add(cyl(0.0130,0.0130,0.0255,ms),withMat(MAT.lever,{kind:7,tint:0,m:Tm(tip.x,tip.y,0.1728,PI/2,0,0),uv:"none",ao:0.95}));                      /* the knuckle */
    B.add(cyl(KK.BAR,KK.BAR,KK.ZE-KK.ZB,ms),withMat(MAT.steel,{kind:7,tint:0,m:Tm(tip.x,tip.y,(KK.ZB+KK.ZE)/2,PI/2,0,0),uv:"none",ao:0.95}));       /* the foot bar (folds against the arm) */ }
  /* ---- footpegs, brake pedal, shifter, shock mount ---- */
  B.addM(new THREE.BoxGeometry(0.10,0.018,0.036),withMat(MAT.steel,{m:Tm(-0.075,0.419,0.205),ao:0.9}));
  B.addM(rod(V(-0.075,0.425,0.150),V(-0.075,0.425,0.222),0.011,0.011,S(d,6,4,4)),withMat(MAT.aluD));
  /* the pegs' teeth (milestone 2): two rows of cleats on each peg */
  if(d>=2) for(const ex of [-0.044,0.044]) for(let k=0;k<5;k++) B.addM(cyl(0.0034,0.0006,0.0075,4),withMat(MAT.steel,{m:Tm(-0.075+ex,0.4305,0.190+k*0.0075),uv:"none",ao:0.9}));
  if(d>=1){ B.add(rod(V(CTL.BP[0],CTL.BP[1],0.152),V(0.004,0.418,0.206),0.0085,0.007,5),withMat(MAT.steel,{ctl:4})); B.add(new THREE.BoxGeometry(0.038,0.010,0.036),withMat(MAT.steel,{ctl:4,m:Tm(0.014,0.423,0.212)})); }   /* the rear brake pedal: in FRONT of the right peg, under the toe (it pointed back behind the peg) */
  /* (round 12, "add the brake hose") the rear brake's master cylinder behind the right peg, its reservoir, and the hose from it back over the pivot to the swing arm's (swingBuild), on every level but the far one */
  if(d>=1){ if(!TV){ B.add(rod(V(-0.082,0.428,0.134),V(-0.100,0.508,0.131),0.0105,0.0098,S(d,10,6,5)),withMat(MAT.anod,{ao:0.85}));
    B.add(cyl(0.0125,0.0125,0.034,S(d,10,6,5)),withMat(MAT.black,{m:Tm(-0.128,0.568,0.124),ao:0.9})); B.add(cyl(0.0135,0.0135,0.008,S(d,10,6,5)),withMat(MAT.cap,{m:Tm(-0.128,0.588,0.124),ao:0.9}));
    B.add(sweep([V(-0.098,0.508,0.133),V(-0.112,0.540,0.130),V(-0.124,0.552,0.125)],0.0040,S(d,5,4,4),{per:2,caps:false}),withMat(MAT.hose,{ao:0.8})); }   /* (the TV: behind the boot's heel at that size) */
    B.add(sweep([V(-0.084,0.436,0.140),V(-0.130,0.424,0.146),V(-0.190,0.440,0.136),V(-0.234,0.459,0.124)],0.0046,TV?3:S(d,6,5,5),{per:S(d,3,2,1),caps:!TV}),withMat(MAT.hose,{ao:0.8})); }
  if(d>=2){ B.add(rod(V(CTL.GS[0],CTL.GS[1],-0.126),V(0.034,0.449,-0.186),0.0075,0.0070,5),withMat(MAT.steel,{ctl:5})); B.add(rod(V(0.036,0.450,-0.180),V(0.036,0.450,-0.218),0.0085,0.0085,5),withMat(MAT.rubber,{ctl:5}));   /* the gear lever: its tip at the left toe */ B.add(rod(V(-0.25,0.84,-0.04),V(-0.25,0.84,0.04),0.012,0.012,6),withMat(MAT.steel,{ao:0.6}));
    B.add(lathe([[0.001,0],[0.034,0],[0.034,0.008],[0.001,0.008]],12),withMat(MAT.steel,{m:Tm(-0.255,0.46,-0.152,-PI/2,0,0),uv:"none"})); }
  return B.geometry();
}

/* ---------------- the steered front: triple clamps, upper fork tubes, front fender, bars, levers, grips, number plate ---------------- */
function steerBuild(d){
  const B=new Builder(), sg=S(d,12,6,5), L=d>=2?3:TV?1:2;
  const zf=0.105;                                                    /* the fork legs' lateral position */
  /* brief 99: the fork is INVERTED, as every modern motocross fork is: the fat outer tubes (59 mm, satin dark) are held by both clamps and reach down to FRK.UP0; the slim shiny inner tubes below them slide (forkBuild) */
  [-1,1].forEach(sd=>{ B.add(rod(forkPt(FRK.UP0).setZ(sd*zf),forkPt(FRK.UP1).setZ(sd*zf),0.0275,0.0295,sg,d<2),withMat(MAT.forkO,{ao:1}));
    B.add(rod(forkPt(FRK.UP0-0.016).setZ(sd*zf),forkPt(FRK.UP0+0.010).setZ(sd*zf),0.0300,0.0300,sg),withMat(MAT.black,{ao:0.85}));   /* the dust seal at the outer tube's lower end */
    if(d>=2) B.add(rod(forkPt(FRK.LO-0.020).setZ(sd*zf),forkPt(FRK.LO+0.022).setZ(sd*zf),0.0345,0.0345,sg),withMat(MAT.anod,{ao:0.9})); });   /* (the bottom clamp's grip on the tube) */
  /* the front fender: under the lower clamp, 30 cm over the tyre, turning with the bars, never sliding with the wheel (brief 116: level over the fork, then a beak that drops to the nose) */
  { const fr=L>=2?FFND:pick(FFND,[0,2,3,4,5,6,7,8,9]);
    B.add(sheet(fr.map(r=>fendTop(r,L>=3?7:4)),[0,1,0],{su:L>=3?2:1}),withMat(MAT.guard,{ao:1}));
    B.add(sheet(fr.map((r,i)=>fendLow(r,L>=2?4:3,i===fr.length-1)),[0,-1,0]),withMat(MAT.guard,{ao:0.62})); }
  /* top clamp: a forged plate with the bar mounts; the bottom clamp */
  const fa=(s,off)=>axisPt(s).addScaledVector(NF,off);
  const topM=new THREE.Matrix4().compose(fa(FRK.HI,0.014),new THREE.Quaternion().setFromEuler(new THREE.Euler(0,0,RAKE)),V(1,1,1));
  B.add(blob(0.040,0.017,0.138,3.2,S(d,6,4,3),S(d,14,10,8)),withMat(MAT.anod,{m:topM,ao:0.9}));
  const botM=new THREE.Matrix4().compose(fa(FRK.LO,0.012),new THREE.Quaternion().setFromEuler(new THREE.Euler(0,0,RAKE)),V(1,1,1));
  B.add(blob(0.046,0.022,0.142,3.2,S(d,6,4,3),S(d,14,10,8)),withMat(MAT.anod,{m:botM,ao:0.8}));
  /* the pinch bolts on the front of the top clamp */
  if(d>=2) [-1,1].forEach(sd=>{ const q=fa(FRK.HI-0.003,0.058); B.add(cyl(0.0085,0.0085,0.014,8),withMat(MAT.bolt,{m:Tm(q.x,q.y,sd*0.088,0,0,RAKE+PI/2)})); });
  /* fork caps and adjusters on top of the legs */
  if(d>=1) [-1,1].forEach(sd=>{ const t=forkPt(FRK.UP1).setZ(sd*zf); B.add(cyl(0.0290,0.0290,0.014,sg),withMat(MAT.gold,{m:new THREE.Matrix4().compose(t.clone().addScaledVector(UA,0.007),new THREE.Quaternion().setFromEuler(new THREE.Euler(0,0,RAKE)),V(1,1,1))})); });
  /* bar mounts, the handlebar (brief 116: it rises 5 cm and sweeps back 9 cm from the clamp to the grips, as real bars do; it ran straight across): a tapered tube with its bends, the square pad on the clamp */
  if(d>=1) [-1,1].forEach(sd=>{ B.add(rod(V(0.322,1.140,sd*0.045),V(0.313,1.172,sd*0.045),0.019,0.017,S(d,8,6,4)),withMat(MAT.anod,{ao:0.9})); });
  const bar=[V(0.310,1.178,0.0),V(0.310,1.179,0.060),V(0.304,1.190,0.110),V(0.280,1.211,0.180),V(0.246,1.2195,0.250),V(0.222,1.220,0.310),V(0.220,1.220,0.410)];
  B.addM(sweep(bar,t=>0.0143-0.0033*Math.max(0,(t-0.45)/0.55),S(d,10,5,4),{per:S(d,3,1,1),caps:d>=2}),withMat(MAT.alu,{ao:1}));
  B.add(blob(0.030,0.026,0.092,5,S(d,4,3,3),S(d,12,8,6)),withMat(MAT.accent,{m:Tm(0.315,1.208,0,0,0,0.35),ao:0.95}));                      /* the bar pad */
  const g0=B.P.length;
  /* grips, throttle sleeve, end plugs */
  B.addM(cyl(0.0182,0.0188,0.125,S(d,12,7,5)),withMat(MAT.grip,{m:Tm(0.400,1.120,0.362,PI/2,0,0),ao:1,ctl:3}));
  if(d>=2){ B.addM(cyl(0.0205,0.0205,0.034,10),withMat(MAT.black,{m:Tm(0.400,1.120,0.282,PI/2,0,0),ctl:3})); B.addM(cyl(0.0125,0.0125,0.012,8),withMat(MAT.anod,{m:Tm(0.400,1.120,0.428,PI/2,0,0)}));
    for(let k=0;k<(d>=2?6:0);k++) B.add(cyl(0.0191,0.0191,0.0042,12),withMat(MAT.rubber,{m:Tm(0.400,1.120,-0.31-k*0.0175,PI/2,0,0)}));
    /* (brief 115) the throttle grip has ribs ALONG it and a pale mark on its flange, so that its turn shows: they cost less than the six rings they replace */
    for(let k=0;k<5;k++){ const a=k/5*TAU+0.3; B.add(new THREE.BoxGeometry(0.0042,0.0030,0.112),withMat(MAT.rubber,{ctl:3,m:Tm(0.400+Math.cos(a)*0.0188,1.120+Math.sin(a)*0.0188,0.362,0,0,a+PI/2)})); }
    B.add(new THREE.BoxGeometry(0.012,0.0045,0.010),withMat(MAT.aluB,{ctl:3,m:Tm(0.400,1.1412,0.290)})); }
  /* perches and levers: clutch (left) and brake (right) */
  if(d>=2) B.addM(blob(0.036,0.019,0.022,3,4,8),withMat(MAT.black,{m:Tm(0.414,1.100,0.262),ao:0.9}));
  /* the levers (milestone 2): forged blades from the perches out along the bars, a little in front of the grips, the tips curled back */
  B.addM(sweep([V(0.420,1.101,0.262),V(0.440,1.097,0.290),V(0.452,1.091,0.345),V(0.452,1.087,0.392),V(0.444,1.084,0.418)],t=>[0.0042-0.0012*t,0.0085-0.002*t],S(d,7,4,4),{per:S(d,3,1,1),caps:true}),withMat(MAT.lever,{ao:1,ctl:1,ctlL:2}));
  /* the handguards (milestone 2): moulded shields in the team colour in front of the levers, curling round the bar ends, on alloy mounts */
  /* (brief 99: no big hand guards: racers on dry tracks do not wear them, and they read as mirrors) */
  B.shift(g0,BARS.x,BARS.y);   /* (brief 116: the grips, the perches and the levers were built at the bars' old place) */
  /* the front brake line, the clutch cable and the throttle cables (milestone 2): black lines looping forward from the bars; they carry on below the
     head tube in the chassis (bodyBuild) and down the right fork leg to the caliper (forkBuild) */
  if(d>=1){ const cs=S(d,6,4,3), cp={per:S(d,3,2,1),caps:false};
    B.add(sweep([V(0.238,1.222,0.248),V(0.285,1.226,0.225),V(0.360,1.180,0.186),forkPt(0.82).setZ(0.150).addScaledVector(NF,0.050),forkPt(0.745).setZ(0.075).addScaledVector(NF,0.040),forkPt(0.725).setZ(-0.060).addScaledVector(NF,0.040),forkPt(0.66).setZ(-0.138).addScaledVector(NF,0.040),forkPt(0.50).setZ(-0.139).addScaledVector(NF,0.034)],0.0045,cs,cp),withMat(MAT.hose,{ao:0.9}));   /* (package 3: across behind the plate to the left leg) */
    B.add(sweep([V(0.240,1.204,-0.262),V(0.290,1.212,-0.238),V(0.365,1.165,-0.186),V(0.388,1.095,-0.120),V(0.376,1.030,-0.064),V(0.348,0.985,-0.036)],0.0040,cs,cp),withMat(MAT.cable,{ao:0.9}));
    if(!TV) B.add(sweep([V(0.226,1.204,0.276),V(0.262,1.196,0.245),V(0.330,1.140,0.172),V(0.354,1.080,0.112),V(0.350,1.020,0.070),V(0.328,0.975,0.052)],0.0034,cs,cp),withMat(MAT.cable,{ao:0.9}));
    if(d>=2) B.add(sweep([V(0.220,1.200,0.280),V(0.254,1.188,0.252),V(0.320,1.130,0.178),V(0.344,1.072,0.118),V(0.340,1.014,0.076),V(0.318,0.970,0.056)],0.0032,cs,cp),withMat(MAT.cable,{ao:0.9})); }
  if(d>=2){ B.add(blob(0.028,0.022,0.020,3,4,8),withMat(MAT.anod,{m:Tm(0.226,1.228,0.255),ao:0.9})); B.add(cyl(0.012,0.012,0.034,8),withMat(MAT.black,{m:Tm(0.225,1.250,0.255)})); }   /* brake master cylinder + reservoir */
  /* the front number plate: a curved plastic plate in the team colour, broad at the top and narrower at the foot (the shader paints the rider's number background, numerals and name from the side-panel atlas onto its face, kind 6),
     a dark back; its frame: PLATE's middle, leaning back with the fork */
  B.add(plateFace(S(d,10,6,4),S(d,8,4,3),1),withMat(MAT.plateF,{m:plateM(),uv:"none",ao:1})); B.add(plateFace(S(d,10,6,4),S(d,8,4,3),-1),withMat(MAT.plateK,{m:plateM(),uv:"none",ao:0.9,ctl:6}));   /* (number 8: ctl 6: the plate's back goes with the plate when it is torn off) */
  /* its straps: from the bars and to the lower clamp */
  if(!TV) B.addM(rod(V(0.312,1.198,0.070),V(0.366,1.168,0.070),0.006,0.006,4),withMat(MAT.black));
  return B.geometry();
}
/* the plate's face (side 1) or back (-1) in its own frame (x across, y up, z out of the face): sides curved back round the fork, the upper corners cut, the foot narrower */
const PLATE_M=new THREE.Matrix4().compose(V(PLATE.X,PLATE.Y,0),new THREE.Quaternion().setFromEuler(new THREE.Euler(0,PI/2,RAKE,"ZYX")),V(PLATE.W,PLATE.H,1));
const PLATE_R=new THREE.Matrix4().compose(V(PLATE.X+0.010,PLATE.Y-0.012,0),new THREE.Quaternion().setFromEuler(new THREE.Euler(0,PI/2,RAKE,"ZYX")),V(0.265,0.265,1));   /* the round plate of the old seasons */
const plateM=()=>OLD.cur().roundPlate?PLATE_R:PLATE_M;
function plateFace(nx,ny,side){
  const rp=OLD.cur().roundPlate, wOf=rp?(v=>Math.sqrt(Math.max(0.02,1-4*v*v))):v=>v>0.36?1-0.30*(v-0.36)/0.14:v>-0.12?1:1-0.42*Math.pow((-0.12-v)/0.38,1.3), rows=[];
  for(let i=0;i<=ny;i++){ const v=0.5-i/ny, w=wOf(v), r=[]; for(let j=0;j<=nx;j++){ const x=(j/nx-0.5)*w; r.push([x,v,-0.022*4*x*x-0.010*Math.max(0,-0.2-v)/0.3-(side<0?0.0045:0)]); } rows.push(r); }
  return sheet(rows,[0,0,side]);
}

/* ---------------- the lower fork: legs, guards, caliper, axle lugs (slides with the wheel and turns with the bars) ---------------- */
function forkBuild(d){
  const B=new Builder(), sg=S(d,14,6,4), zf=0.105, up=V(0,1,0);
  [-1,1].forEach(sd=>{
    /* the slim inner tubes (49 mm, polished) carry the axle lugs and slide up into the outer tubes (steerBuild) as the wheel rises; their upper end hides inside the outer tube */
    const a=forkPt(0.0).setZ(sd*zf), b=forkPt(FRK.UP0+0.12).setZ(sd*zf);
    B.add(rod(a,b,0.0235,0.0235,sg,true),withMat(MAT.upper,{ao:0.95}));
    /* (round 12, the owner: "fork feet as white combs") THE FOOT: the cast axle bracket the inner tube ends in, dark anodized, 10 cm tall, its edges rounded; the guard stops on its top, as a real one does, and the axle's
       end and (close) the two pinch bolts show on its outside. (The guard came down past the axle, and its printed foot was a white block with a white stripe over it) */
    B.add(fkFoot(sd,zf,0.008,TV?pick(FOOT,[0,1,3]):null),withMat(MAT.anodG,{ao:0.9,uv:"none"}));
    B.add(TV?new THREE.CircleGeometry(0.0118,6):cyl(0.0118,0.0118,0.007,S(d,12,8,6)),withMat(MAT.steel,{m:TV?Tm(FA.x,FA.y,sd*(zf+0.031),0,sd>0?0:PI,0):Tm(FA.x,FA.y,sd*(zf+0.0275),PI/2,0,0),ao:0.95,uv:"none"}));   /* the axle's end (the head on the right, the nut on the left; on the TV its face only) */
    if(d>=2){ B.add(rod(FA.clone().setZ(sd*0.062),FA.clone().setZ(sd*0.122),0.0105,0.0105,8),withMat(MAT.steel,{ao:0.9}));
      for(const t of [-0.013,0.015]){ const q=forkPt(t).addScaledVector(NF,-0.0225); B.add(cyl(0.0052,0.0052,0.007,8),withMat(MAT.bolt,{m:Tm(q.x,q.y,sd*(zf+0.0275),PI/2,0,0),uv:"none"})); } }   /* the pinch bolts */
    /* the fork guard (brief 116): a long shield in the team colour round the front and the outside of the inner tube, from the axle to the outer tube, wider at the axle; it rides up over the outer tube with the wheel */
    B.add(guardSheet(sd,zf,S(d,8,5,4),S(d,[0,1,2,3,4],[0,2,4],[0,2,4])),withMat(MAT.guard,{ao:1}));
  });
  /* the brake caliper (left, package 3) and its bracket: behind the leg at the disc's edge */
  { const cp=V(FA.x-0.098,FA.y+0.074,-0.060); B.add(blob(0.034,0.040,0.020,3,S(d,4,3,3),S(d,8,5,4)),withMat(MAT.anodG,{m:Tm(cp.x,cp.y,cp.z,0,0,0.65),ao:0.9}));
    if(d>=2) B.add(rod(V(FA.x-0.075,FA.y+0.04,-0.066),V(FA.x-0.045,FA.y+0.12,-0.099),0.011,0.011,6),withMat(MAT.aluD)); }
  /* the front brake line's lower half (milestone 2): down the outside of the left leg to the caliper (round 12: on the TV too: its line stopped in the air at the guard's top) */
  if(d>=1) B.add(sweep([forkPt(0.51).setZ(-0.139),forkPt(0.38).setZ(-0.143),forkPt(0.24).setZ(-0.143),V(0.640,0.500,-0.112),V(0.650,0.462,-0.078)],0.0045,S(d,6,4,4),{per:S(d,3,2,1),caps:false}),withMat(MAT.hose,{ao:0.85}));
  return B.geometry();
}
/* rows up the leg [s (m up the fork from the axle), radius, how far its middle stands in front of the tube]; n = steps round it, from the inside front to behind the outside */
const GRD=[[0.052,0.034,0.005],[0.090,0.043,0.004],[0.170,0.041,0.004],[0.260,0.038,0.006],[0.345,0.036,0.008]];   /* (round 12: from the foot's top; it began 3 cm under the axle) */
/* the fork's foot: stations up the fork [s, half depth (fore and aft), half width], a little behind the tube's line */
const FOOT=[[-0.050,0.021,0.019],[-0.034,0.031,0.025],[0.030,0.031,0.025],[0.066,0.0262,0.0245]];
function fkFoot(sd,zf,c,ft){ return frameLoft((ft||FOOT).map(f=>[forkPt(f[0]).addScaledVector(NF,-0.004).setZ(sd*zf),NF,V(0,0,1),f[1],f[2]]),c,{caps:1}); }
function guardSheet(sd,zf,n,ks){
  return sheet(pick(GRD,ks).map(g=>{ const c=forkPt(g[0]).addScaledVector(NF,g[2]).setZ(sd*zf), r=[]; for(let j=0;j<=n;j++){ const a=(-0.42+1.12*j/n)*PI*0.98; r.push([c.x+NF.x*Math.cos(a)*g[1],c.y+NF.y*Math.cos(a)*g[1],c.z+sd*Math.sin(a)*g[1]]); } return r; }),[NF.x,NF.y,sd*0.6]);
}

/* ---------------- the swingarm (built relative to the pivot: the arm runs along -X), chain, rear brake, linkage ---------------- */
/* the arm's side outline: [distance back from the pivot, height]; armH(x) = its height x behind the pivot */
const SWST=[[0.0,0.085],[0.12,0.075],[0.30,0.058],[0.46,0.050],[0.545,0.062],[ARM+0.012,0.056]];
function armH(x){ const t=SWST; for(let i=1;i<t.length;i++) if(x<=t[i][0]) return t[i-1][1]+(t[i][1]-t[i-1][1])*(x-t[i-1][0])/(t[i][0]-t[i-1][0]); return t[t.length-1][1]; }
/* (round 12) a flat patch on a side face at z (sd: which way it faces): the corners q [x, y] (front top, back top, back bottom, front bottom); with w > 0 it is the ring round a pocket: its four walls lean in by w, their normals
   half into the pocket, so the upper wall is shaded and the lower one lit as the walls of a hollow are; dz lifts the ring's outer edge off the face */
function pocket(q,z,sd,w,dz){ const P=[], N=[], I=[];
  if(!(w>0)){ q.forEach(p=>{ P.push(p[0],p[1],z); N.push(0,0,sd); }); tri3(P,N,I,0,1,2); tri3(P,N,I,0,2,3); return makeGeo(P,I,N); }
  const c=[q.reduce((a,p)=>a+p[0],0)/4,q.reduce((a,p)=>a+p[1],0)/4];
  for(let k=0;k<4;k++){ const a=q[k], b=q[(k+1)%4], ex=b[0]-a[0], ey=b[1]-a[1], el=Math.hypot(ex,ey), o=P.length/3, ins=p=>[p[0]+Math.sign(c[0]-p[0])*w,p[1]+Math.sign(c[1]-p[1])*w], ia=ins(a), ib=ins(b);
    let nx=ey/el, ny=-ex/el; if(nx*((a[0]+b[0])/2-c[0])+ny*((a[1]+b[1])/2-c[1])>0){ nx=-nx; ny=-ny; } nx*=0.75; ny*=0.75;   /* (the wall's normal: square to its edge, into the pocket) */
    for(const p of [[a[0],a[1],z+sd*dz],[b[0],b[1],z+sd*dz],[ib[0],ib[1],z],[ia[0],ia[1],z]]){ P.push(p[0],p[1],p[2]); N.push(nx,ny,sd*0.66); }
    tri3(P,N,I,o,o+1,o+2); tri3(P,N,I,o,o+2,o+3); }
  return makeGeo(P,I,N); }
function swingBuild(d){
  const B=new Builder(), L=ARM, sg=S(d,8,5,4);
  /* two arms: box-section aluminium, deeper at the pivot */
  const st=SWST, hh=x=>armH(x)/2;
  /* (round 12, "the rear of the bike from planks": the TV's arm was a box of four flat planks, the others a smooth octagon, a rod to the eye) every level: flat sides, top and bottom, the edges rounded 8 mm (roundBox) */
  const arm=(sd)=>roundBox((TV?pick(st,[0,2,3,5]):st).map(p=>[-p[0],sd*0.088,0,0.0165,p[1]/2]),0.008,{caps:2});   /* (the pivot's end is inside the frame's casting: no cap; the TV's arm on four stations: the budget) */
  const acv=TV?(x,y)=>y>0?1.25:0.70:null; B.add(arm(1),withMat(MAT.swingA,{ao:0.95,uv:"none",cv:acv})); B.add(arm(-1),withMat(MAT.swingA,{ao:0.95,uv:"none",cv:acv}));   /* (package 3: cast alloy, duller than the frame's spars) */
  /* (round 12) THE CUT-OUTS of a cast arm: a long pocket in each arm's outer face behind the pivot (its floor dark, its walls lit from above and shaded below: they lean in, so it reads as a hollow), and the slot at the
     axle end that the axle block slides in; 1 mm over the face (the arm is one solid) */
  for(const sd of [1,-1]){ const zf=sd*(0.088+0.0165), q=[[-0.034,hh(0.034)-0.009],[-0.231,hh(0.231)-0.009],[-0.231,-hh(0.231)+0.009],[-0.034,-hh(0.034)+0.009]];
    B.add(pocket(q,zf+sd*0.0008,sd,0.006,0.0006),withMat(MAT.swingA,{ao:0.7,uv:"none",noGrad:true})); B.add(pocket(q.map((p,k)=>[p[0]+(k<1||k>2?-0.006:0.006),p[1]+(k<2?-0.006:0.006)]),zf+sd*0.0008,sd,0,0),withMat(MAT.slit,{ao:0.5,uv:"none",noGrad:true}));
    if(d>=1){ const a=-(L-0.072), b=-(L-0.024); B.add(pocket([[a,0.0105],[b,0.0105],[b,-0.0105],[a,-0.0105]],zf+sd*0.0008,sd,0,0),withMat(MAT.slit,{ao:0.6,uv:"none",noGrad:true})); } }
  /* (round 12) the chain slider: a black plastic sleeve round the top and the sides of the left arm behind the pivot (the chain's top run rubs on it) */
  if(d>=1&&!TV) B.add(roundBox([0.004,0.10,0.20].map(x=>[-x,-0.088,0.006,0.0165+0.0028,hh(x)-0.0035]),0.006,{caps:2}),withMat(MAT.blackM,{ao:0.85,uv:"none"}));
  B.add(rod(V(-0.065,0.0,-0.09),V(-0.065,0.0,0.09),0.016,0.016,8),withMat(MAT.swingA,{ao:0.8,uv:"none"}));                                  /* the cross brace near the pivot */
  if(d>=2) B.add(rod(V(-0.45,0.0,-0.09),V(-0.45,0.0,0.09),0.0125,0.0125,6),withMat(MAT.swingA,{ao:0.8,uv:"none"}));
  /* the axle blocks and chain adjusters at the wheel end */
  [-1,1].forEach(sd=>{ B.add(TV?new THREE.BoxGeometry(0.050,0.044,0.016):blob(0.028,0.024,0.010,3,S(d,4,3,3),S(d,8,6,6)),withMat(MAT.aluB,{m:Tm(-L,0,sd*0.1035),ao:0.9,uv:"none"}));   /* (round 12: a plain block on the TV, 5 cm) */ if(d>=2) B.add(rod(V(-L-0.008,0,sd*0.095),V(-L-0.008,0,sd*0.12),0.0105,0.0105,8),withMat(MAT.steel,{uv:"none"})); });
  if(d>=2) B.add(rod(V(-L,0,-0.12),V(-L,0,0.12),0.0105,0.0105,8),withMat(MAT.steel,{uv:"none"}));
  /* the chain (left): two runs between the front and rear sprockets (a flat band with its links) */
  const fx=-0.255+PIVOT.x*0, up=V(0,0,0);
  { const cs=BIKE.CHAIN_SPROCKET.clone(); const fs={x:cs.x-PIVOT.x,y:cs.y-PIVOT.y};            /* the front sprocket in the arm's frame (rest pose) */
    const rot=Math.atan2(RA.y-PIVOT.y,RA.x-PIVOT.x)-PI; const c=Math.cos(-rot), s=Math.sin(-rot);   /* bike frame -> arm frame at rest */
    const fx2=fs.x*c-fs.y*s, fy2=fs.x*s+fs.y*c;                                                  /* (the arm frame has x along -the arm) */
    const rs=0.1190, fr=0.030, a1=V(fx2,fy2+fr,-0.058), a2=V(-L,rs,-0.058), b1=V(fx2,fy2-fr,-0.058), b2=V(-L,-rs,-0.058);
    B.add(box3(a1,a2,0.011,0.0075),withMat(MAT.chain,{ao:0.7,uv:"none"})); B.add(box3(b1,b2,0.011,0.0075),withMat(MAT.chain,{ao:0.7,uv:"none"}));
    /* the links (milestone 2): alternating outer and inner side plates at the chain's 15.9 mm pitch along both runs (LOD 0) */
    if(d>=2){ for(const [p0,p1] of [[a1,a2],[b1,b2]]){ const len=p0.distanceTo(p1), nL=Math.floor(len/0.0159), ang=Math.atan2(p1.y-p0.y,p1.x-p0.x);
        for(let k=0;k<nL;k++){ const t=(k+0.5)/nL, p=p0.clone().lerp(p1,t), outer=k%2===0, dz=outer?0.0063:0.0048, h=outer?0.0112:0.0096;
          for(const sz of [-1,1]) B.add(new THREE.BoxGeometry(0.0180,h,0.0013),withMat(outer?MAT.link:MAT.linkD,{m:Tm(p.x,p.y,p.z+sz*dz,0,0,ang),uv:"none",ao:0.8})); } } }
    /* (round 12, "add the chain guard") THE CHAIN GUIDE on every level: a black plastic block hanging under the left arm in front of the sprocket, deeper at the back, the lower run passing through it (its slot dark on the outer face) */
    if(d>=1){ const yc=x=>b1.y+(x-b1.x)*(b2.y-b1.y)/(b2.x-b1.x), gs=(TV?[0.300,0.470]:[0.300,0.385,0.470]).map(x=>{ const top=-hh(x)+0.006, bot=yc(-x)-0.021; return [-x,-0.06925,(top+bot)/2,0.02325,(top-bot)/2]; });
      B.add(roundBox(gs,0.006),withMat(MAT.blackM,{uv:"none",ao:0.8}));
      const w=[-0.330,-0.448]; B.add(pocket([[w[0],yc(w[0])+0.0068],[w[1],yc(w[1])+0.0068],[w[1],yc(w[1])-0.0068],[w[0],yc(w[0])-0.0068]],-0.0925-0.0007,-1,0,0),withMat(MAT.slit,{uv:"none",ao:0.6,noGrad:true})); }
  }
  /* the rear brake: the caliper and its hanger on the right arm */
  B.add(blob(0.040,0.032,0.020,3,S(d,4,3,3),S(d,8,5,4)),withMat(MAT.anodG,{m:Tm(-L+0.034,-0.092,0.074,0,0,-0.3),ao:0.9,uv:"none"}));
  if(d>=2) B.add(rod(V(-L+0.034,-0.092,0.088),V(-L-0.01,-0.03,0.099),0.008,0.008,5),withMat(MAT.aluD,{uv:"none"}));
  /* the rear brake line (milestone 2): from the caliper along the top of the right arm toward the pivot */
  if(d>=1) B.add(sweep([V(-L+0.030,-0.060,0.094),V(-L+0.070,0.002,0.108),V(-L+0.15,0.036,0.110),V(-0.30,0.038,0.110),V(-0.12,0.046,0.112),V(-0.06,0.030,0.124)],0.0046,TV?3:S(d,6,5,5),{per:S(d,3,1,1),caps:!TV}),withMat(MAT.hose,{uv:"none",ao:0.85}));   /* (round 12: three-sided on the TV, a 9 mm black hose) */
  /* (round 12) two clips hold it to the arm's top */
  if(d>=1&&!TV) for(const x of [0.22,0.40]) B.add(new THREE.BoxGeometry(0.011,0.016,0.015),withMat(MAT.blackM,{m:Tm(-x,hh(x)+0.0045,0.1065),uv:"none",ao:0.8}));
  /* the linkage: a rocker and two dog-bones under the arms in front of the shock */
  if(d>=2){ B.add(blob(0.055,0.025,0.012,3,4,8),withMat(MAT.alu,{m:Tm(-0.105,-0.098,0.0),ao:0.7,uv:"none"})); B.addM(rod(V(-0.10,-0.098,0.045),V(-0.27,-0.075,0.045),0.0075,0.0075,5),withMat(MAT.aluD,{uv:"none"})); }
  return B.geometry();
}
/* a flat band between two points: width along z, thickness */
function box3(a,b,t,w){ const d=b.clone().sub(a), len=d.length(), g=new THREE.BoxGeometry(len,t,w); const m=new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5),new THREE.Quaternion().setFromEuler(new THREE.Euler(0,0,Math.atan2(d.y,d.x))),V(1,1,1)); g.applyMatrix4(m); return g; }

/* ---------------- the rear shock: a unit-length bone along +Y (the eye at y = 0, the top at y = 1) with the coil spring on it ---------------- */
const SHOCK_L=Math.hypot(BIKE.SHOCK_TOP.x-BIKE.SHOCK_BOT.x,BIKE.SHOCK_TOP.y-BIKE.SHOCK_BOT.y);
function shockBuild(d){
  if(OLD.cur().twin) return twinShock({THREE,Builder,V,Tm,cyl,withMat,MAT,sweep,lathe},SHOCK_L);   /* (the old seasons: two shocks) */
  const B=new Builder(), L=SHOCK_L, Y=y=>y/L;
  /* parts are built in real metres along y then squashed by 1/L so a bone() of length L is the real shock */
  const sq=new THREE.Matrix4().makeScale(1,1/L,1);
  const put=(g,mat,m,cv)=>{ const mm=m?sq.clone().multiply(m):sq.clone(); B.add(g,withMat(mat,{m:mm,uv:"none",noGrad:true,cv:cv})); };
  put(cyl(0.020,0.020,0.20,S(d,12,6,5)),MAT.shockB,Tm(0,0.12,0));                                              /* damper body */
  if(d>=2) put(cyl(0.010,0.010,0.30,6),MAT.steel,Tm(0,0.35,0));                                                  /* the shaft */
  put(cyl(0.025,0.025,0.012,S(d,14,7,5)),MAT.gold,Tm(0,0.222,0));                                              /* lower spring seat (adjuster) */
  put(cyl(0.028,0.028,0.012,S(d,14,7,5)),MAT.gold,Tm(0,L-0.040,0));                                            /* upper seat */
  if(d>=2){ put(cyl(0.0185,0.0185,0.03,8),MAT.steel,Tm(0,0.0,0,0,0,0)); put(cyl(0.017,0.017,0.03,8),MAT.steel,Tm(0,L-0.01,0,0,0,0));
    put(cyl(0.021,0.021,0.10,8),MAT.gold,Tm(0.036,0.12,0.0)); }                                         /* the piggyback reservoir */
  /* the coil: ~9 turns of wire, in the accent colour */
  const y0=0.235, y1=L-0.052, Rr=0.0345;
  if(d<2){ const nr=TV?9:13, rb=[]; for(let k=0;k<=nr;k++) rb.push([k%2?0.0385:0.0300,y0+(y1-y0)*k/nr]); put(lathe(rb,TV?6:8),MAT.spring,null,(x,y,z)=>Math.hypot(x,z)>0.032?0.9:0.10); return B.geometry(); }   /* (package 3: dark between the coils: a white spring was a white lump) */
  const turns=8, per=12, pts=[];
  for(let k=0;k<=turns*per;k++){ const f=k/(turns*per), a=f*turns*TAU; pts.push(V(Math.cos(a)*Rr,y0+(y1-y0)*f,Math.sin(a)*Rr)); }
  B.add(sweep(pts,0.0055,4,{ns:turns*per,per:1}),withMat(MAT.spring,{m:sq.clone(),uv:"none",noGrad:true}));
  return B.geometry();
}

/* ---------------- the far model: the whole bike as ONE static mesh (rest pose), under 1,166 triangles ---------------- */
/* brief 99 (the CEO's own screen: the old far bike was an eight-sided toy): the same true outline as the near bike; brief 116: it is built from the SAME rows (SEATR, RFND, FFND, PNL, SHR, TANK, SPAR), only fewer of them, so a bike keeps its shape
   when it comes nearer. It is built at the model's REST pose, which already is the riding pose (race3d.js gives compF = 0 on flat ground; measured median 0.001 m over 50,000 rider-frames), so its wheels stand on the ground where the mid bike's do. */
const FWS=14;   /* (package 3: the far wheels' corners, 12 before: at 10 to 15 m on the TV a twelve-sided tyre showed its corners; 14 pays with the hub and the spokes below) */
/* a spoke of the far bike: a flat strip in the wheel's plane, a face to each side (4 triangles: the three-sided rod was 6) */
function strip2(a,b,r){ const w=V(0,0,1).cross(b.clone().sub(a)).normalize().multiplyScalar(r), P=[], I=[];
  for(const sz of [1,-1]){ const o=P.length/3; [a.clone().add(w),b.clone().add(w),b.clone().sub(w),a.clone().sub(w)].forEach(p=>P.push(p.x,p.y,p.z)); if(sz>0) I.push(o,o+2,o+1,o,o+3,o+2); else I.push(o,o+1,o+2,o,o+2,o+3); }
  const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(P,3)); g.setIndex(I); g.computeVertexNormals(); return g; }
function farBuild(){
  const B=new Builder(), v3=p=>V(p[0],p[1],p[2]), nm={uv:"none",noGrad:true};
  /* wheels: round (FWS sides), a tyre with a crown, the rim's inside, a hub, spokes in two planes (the shader thins them out as the wheel blurs: nothing solid between the hub and the tyre) */
  [[FA,TYRE_F,false],[RA,TYRE_R,true]].forEach(([c,ty,rear])=>{ const w=ty.w, rb=rear?0.2413:0.2667, ri=rb-0.012, ex=rear?0.0247:0, mm=Tm(c.x,c.y,0,0,0,0);
    const t=lathe([[ri-0.004,-w*0.86],[rb+0.066+ex,-w*0.92],[rb+0.066+ex,w*0.92],[ri-0.004,w*0.86]],FWS); t.applyMatrix4(Zaxis); B.add(t,withMat(MAT.tread,Object.assign({m:mm},nm)));   /* (package 3: the tyre's own colours, r3d-bike.js kind 2, not one brown) */
    const rim=lathe([[ri-0.002,w*0.80],[ri-0.002,-w*0.80]],FWS); rim.applyMatrix4(Zaxis); B.add(rim,withMat(eraMat("rimK"),Object.assign({m:mm},nm)));
    const hub=lathe([[0.012,-0.044],[0.040,0],[0.012,0.044]],4); hub.applyMatrix4(Zaxis); B.add(hub,withMat(MAT.hub,Object.assign({m:mm},nm)));
    for(let k=0;k<6;k++){ const th=k/6*TAU, sd=k%2?1:-1, a=V(Math.cos(th)*0.042,Math.sin(th)*0.042,sd*0.040), b=V(Math.cos(th+0.30*sd)*(ri-0.002),Math.sin(th+0.30*sd)*(ri-0.002),sd*0.016);
      B.add(strip2(a,b,0.0026),withMat(MAT.spoke,Object.assign({m:mm},nm))); } });
  { const g=new THREE.RingGeometry(0.095,0.134,10,1); B.add(g,withMat(MAT.disc,Object.assign({m:Tm(FA.x,FA.y,-0.049,0,PI,0),ctl:7},nm))); }   /* the front brake disc's face (left, facing out) */
  B.mark('before-frame');
  /* frame and engine */
  B.addM(beam(pick(SPAR,[0,2,4,5,7,8]),0.030,4,1),withMat(MAT.frame));
  B.addM(sweep([v3(CRDL[0]),v3(CRDL[2]),v3(CRDL[4]),v3(CRDL[6])],0.016,3,{per:1}),withMat(MAT.frame,{ao:0.8}));
  B.add(blob(0.170,0.118,0.098,3,3,6),withMat(eraMat("caseM"),{m:Tm(0.012,0.468,0)}));
  B.add(new THREE.CircleGeometry(0.080,8),withMat(eraMat("cover"),{m:Tm(0.005,0.472,0.128),uv:"none"})); B.add(new THREE.CircleGeometry(0.070,8),withMat(eraMat("cover"),{m:Tm(0.060,0.480,-0.118,0,PI,0),uv:"none"}));
  B.add(new THREE.BoxGeometry(0.135,0.270,0.150),withMat(MAT.cyl,{m:Tm(0.094,0.680,0,0,0,-0.13)}));
  B.addM(new THREE.BoxGeometry(0.030,0.240,0.090),withMat(MAT.rad,{m:Tm(0.300,0.785,0.102,0,0,-0.52),ao:0.7}));
  B.mark('before-seat');
  plastics(B,0);
  B.mark('before-fork');
  /* the inverted fork: fat outer tubes, the slim inner tubes, the guards in front; the clamps; the front fender high over the tyre */
  const zf=0.105;
  [-1,1].forEach(sd=>{ B.add(rod(forkPt(FRK.UP0).setZ(sd*zf),forkPt(FRK.UP1).setZ(sd*zf),0.0275,0.0295,5,true),withMat(MAT.forkO));
    B.add(rod(forkPt(0).setZ(sd*zf),forkPt(FRK.UP0+0.02).setZ(sd*zf),0.0235,0.0235,3,true),withMat(MAT.upper));
    B.add(guardSheet(sd,zf,3,[0,1,4]),withMat(MAT.guard)); });
  B.add(blob(0.040,0.017,0.138,3.2,2,6),withMat(MAT.anod,{m:new THREE.Matrix4().compose(axisPt(FRK.HI).addScaledVector(NF,0.014),new THREE.Quaternion().setFromEuler(new THREE.Euler(0,0,RAKE)),V(1,1,1))}));
  B.add(blob(0.046,0.022,0.142,3.2,2,6),withMat(MAT.anod,{m:new THREE.Matrix4().compose(axisPt(FRK.LO).addScaledVector(NF,0.012),new THREE.Quaternion().setFromEuler(new THREE.Euler(0,0,RAKE)),V(1,1,1))}));
  { const fr=pick(FFND,[0,2,4,6,8,9]); B.add(sheet(fr.map(r=>fendTop(r,3)),[0,1,0]),withMat(MAT.guard)); B.add(sheet(pick(FFND,[0,3,6,9]).map((r,i)=>fendLow(r,3,i===3)),[0,-1,0]),withMat(MAT.guard,{ao:0.62})); }
  /* the bars: up and back to the grips; the pad */
  B.addM(sweep([V(0.310,1.178,0.0),V(0.304,1.190,0.110),V(0.246,1.2195,0.250),V(0.220,1.220,0.410)],0.0143,4,{per:1}),withMat(MAT.alu));
  B.addM(cyl(0.0190,0.0190,0.125,4),withMat(MAT.grip,{m:Tm(0.220,1.220,0.362,PI/2,0,0)}));
  B.add(new THREE.BoxGeometry(0.056,0.046,0.176),withMat(MAT.accent,{m:Tm(0.315,1.208,0,0,0,0.35)}));
  /* the exhaust: the header and the short silencer */
  B.add(sweep(pick(HDR,[0,2,4,6,9]).map(v3),0.0195,4,{per:1}),withMat(MAT.exh));
  B.add(lathe([[0.020,0.0],[0.0530,0.13],[0.0545,0.44],[0.036,0.52],[0.001,0.52]].map(p=>[p[0]*MUF.R,p[1]*MUF.L/0.52]),8),withMat(MAT.muff,{m:new THREE.Matrix4().compose(MUF.P,new THREE.Quaternion().setFromUnitVectors(V(0,1,0),MUF.D),V(MUF.SX,1,MUF.SZ)),uv:"none"}));
  /* the front plate (the rider's number is painted on it by the shader) */
  B.add(plateFace(1,3,1),withMat(MAT.plateF,{m:PLATE_M,uv:"none"}));
  /* swingarm (two arms at the riding angle) and the shock */
  /* (round 12: the arms were four-sided rods, the shock a square post in the accent colour: planks at 20 m) */
  { const am=new THREE.Matrix4().compose(PIVOT,new THREE.Quaternion().setFromAxisAngle(V(0,0,1),Math.atan2(PIVOT.y-RA.y,PIVOT.x-RA.x)),V(1,1,1)); [-1,1].forEach(sd=>B.add(boxLoft(pick(SWST,[0,5]).map(p=>[-p[0],sd*0.088,0,0.0165,p[1]/2])),withMat(MAT.swingA,{m:am}))); }   /* (tapered, deep at the pivot) */
  B.add(rod(BIKE.SHOCK_BOT.clone(),BIKE.SHOCK_TOP.clone(),0.029,0.029,6,true),withMat(MAT.spring));
  [-1,1].forEach(sd=>B.add(new THREE.PlaneGeometry(0.056,0.106),withMat(MAT.anodG,{m:new THREE.Matrix4().compose(forkPt(0.008).addScaledVector(NF,-0.004).setZ(sd*(zf+0.023)),new THREE.Quaternion().setFromEuler(new THREE.Euler(0,sd>0?0:PI,RAKE*sd)),V(1,1,1))})));   /* the fork's feet: their outer faces (dark cast metal; at 20 m nothing else of them shows) */
  return B.geometry();
}
/* the spinning wheel's blur disc (milestone 2): two thin annuli (the two planes of spokes) from the hub to the rim at unit radius; r3d-bike.js scales them to the rim and draws them translucent */
export function buildBlurDisc(seg){
  seg=seg||28; const P=[], N=[], U=[], I=[]; const r0=0.19;
  for(const zs of [-1,1]){ const base=P.length/3, z=zs*0.021;
    for(let i=0;i<=seg;i++){ const a=i/seg*TAU, c=Math.cos(a), s=Math.sin(a); P.push(c*r0,s*r0,z, c,s,z); N.push(0,0,zs,0,0,zs); U.push(r0,a/TAU,1,a/TAU); }
    for(let i=0;i<seg;i++){ const a=base+i*2; if(zs>0) I.push(a,a+1,a+2,a+1,a+3,a+2); else I.push(a,a+2,a+1,a+1,a+2,a+3); } }
  const g=new THREE.BufferGeometry(); g.setAttribute("position",new THREE.Float32BufferAttribute(P,3)); g.setAttribute("normal",new THREE.Float32BufferAttribute(N,3)); g.setAttribute("uv",new THREE.Float32BufferAttribute(U,2)); g.setIndex(I); return g;
}
/* merge finished builder geometries (same attributes) */
function merge3(list){ const B=new Builder(); list.forEach(g=>{ const P=g.attributes.position.array, N=g.attributes.normal.array, C=g.attributes.color.array, U=g.attributes.uv.array, A=g.attributes.aMat.array, ix=g.index.array, base=B.P.length/3;
    for(let i=0;i<P.length;i++) B.P.push(P[i]); for(let i=0;i<N.length;i++) B.N.push(N[i]); for(let i=0;i<C.length;i++) B.C.push(C[i]); for(let i=0;i<U.length;i++) B.U.push(U[i]); for(let i=0;i<A.length;i++) B.A.push(A[i]); for(let i=0;i<ix.length;i++) B.I.push(ix[i]+base); });
  return B.geometry(); }

/* ---------------- the public builders (cached per level of detail) ---------------- */
const CACHE={};
export function buildBike(d,tv){
  tv=!!tv&&d===1; const key=(tv?"t1":d)+OLD.tag();
  if(CACHE[key]) return CACHE[key];
  TV=tv; try{ return (CACHE[key]=buildBikeParts(d)); } finally{ TV=false; }
}
/* the helpers and tables the older seasons' bikes are built with (r3d-era-bike.js) */
const eraKit=()=>({THREE,V,Builder,withMat,Tm,fromAxis,sweep,loft,boxLoft,superSec,blob,cyl,rod,lathe,Zaxis,sheet,beam,across,seatRow,fendTop,fendLow,pick,pickv,tyreGeo,addKnobs,TYRE_F,TYRE_R,strip2,box3,orient,makeGeo,guardSheet,MAT,rec:K,BIKE,KICK,CTL,PLATE,BARS,FRK,HDR,SPAR,CRDL,axisPt,forkPt,UA,NF,RAKE,ARM,PIVOT,FA,RA,WR,shockNow:shockBuild});
function buildBikeParts(d){
  const era=eraBike(eraKit(),d,TV,OLD.cur().year); if(era) return era;   /* (an older season rides its own bike) */
  const o={body:bodyBuild(d),steer:steerBuild(d),fork:forkBuild(d),swing:swingBuild(d),shock:shockBuild(d),wheelF:wheelBuild(d,false),wheelR:wheelBuild(d,true)};
  return o;
}
export function buildFarBike(){ const k="far"+OLD.tag(); return CACHE[k]||(CACHE[k]=eraFar(eraKit(),OLD.cur().year)||farBuild()); }
export function triCount(g){ return (g.index?g.index.count:g.attributes.position.count)/3; }
export {Tm,rod,sweep as sweepTube,Zaxis,SHOCK_L,ARM};
/* brief 116: the controls' pivots (CTL, brief 115: the levers and the throttle turn about them in the shader) were measured at the bars' old place: they move with the bars. (typeof: a build without brief 115 has no CTL) */
if(typeof CTL!=="undefined"){ for(const p of [CTL.LV,CTL.TH]){ p[0]+=BARS.x; p[1]+=BARS.y; } }
