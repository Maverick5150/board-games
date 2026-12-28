/* MOTOCROSS WAR 3D — THE FALLING BODY (number 8; the CEO, 2026-12-23: "Each crash must have real body physics"). Pure numbers: no THREE, no DOM, no clock, never Math.random: the same start gives the same fall on every screen; node
   loads it for the tests. VIEW ONLY: who falls, when, how long he is down and who is out are the race model's.
   THE BODY: eleven rigid parts (pelvis, chest, head with its helmet, upper and lower arms, thighs, shins with their stiff boots) of a rider's real masses (86 kg with his gear), joined at the joints of the drawn skeleton (r3d-rider-model.js REST) with a
   person's limits: a knee and an elbow bend one way only, the hip, the shoulder, the neck and the back inside their cones, limbs do not spin round their own bone. The dirt is the track's own ground; the helmet, shoulders, back, hips, elbows, hands, knees,
   heels and toes hit it, slide on it with friction and grip it when they are slow. The bike is a solid thing that moves its own way (r3d-crash.js), he is pushed by it, never the other way round. Solver: extended position based dynamics (M. Mueller and
   others, "Detailed Rigid Body Simulation with Extended Position Based Dynamics", 2020): 60 ticks a second, SUB small steps each, one pass a step: stable, no explosion.
   THE START is the rider as he is DRAWN in that moment (J, below) with the bike's speed; the kind of fall says how he is thrown (kick); his hands let go of the bars one after the other; he reaches for the ground, curls up when he hits it, goes loose. A gentle
   hand on the friction brings him to rest near where his bike lies. When everything is still the fall is over (S.done, S.rest = the time).
   THE TABLE: every tick the drawn joints J: NJ numbers: [0..2] the pelvis joint, [3..6] its turn (x y z w), [7..9] the chest joint, [10..13] its turn, [14..17] the head's turn, then for the left and the right arm the elbow, the wrist and the way the hand
   points (9 numbers each: 18.., 27..), then for each leg the knee, the ankle and the foot's turn (10 each: 36.., 46..). r3d-rider-pose.js poseJoints() draws a J.
   The frame: x along the track from where he goes down, z to the right of it, y up (the track unrolled; r3d-crash.js / race3d.js turn it into the world). */
export const NJ=56, DT=1/60, SUB=7, TMAX=6.6;
const H=DT/SUB, G=9.81, PI=Math.PI;
export const PEL=0, CHE=1, HEA=2, UAL=3, FAL=4, UAR=5, FAR=6, THL=7, SHL=8, THR=9, SHR=10, NB=11;
const clamp=(x,a,b)=>x<a?a:x>b?b:x, sst=(a,b,x)=>{ const t=clamp((x-a)/(b-a),0,1); return t*t*(3-2*t); };
/* mass (kg), the middle of the mass in the part's own frame (from its joint; x forward, y up, z right: the rest pose hangs straight down), the moments of inertia about it (kg m2; the long axes of the limbs are made a little lazier than they are: no humming) */
const MASS=[11.5,27,6.5, 2.4,2.1, 2.4,2.1, 10,6, 10,6];
const COM=[[0,0.02,0],[0.005,0.12,0],[0.012,0.125,0],[0,-0.135,0],[0,-0.17,0],[0,-0.135,0],[0,-0.17,0],[0,-0.19,0],[0.02,-0.28,0],[0,-0.19,0],[0.02,-0.28,0]];
const INR=[[0.149,0.166,0.110],[0.70,0.50,0.55],[0.060,0.055,0.060],[0.022,0.008,0.022],[0.028,0.009,0.028],[0.022,0.008,0.022],[0.028,0.009,0.028],[0.172,0.050,0.172],[0.140,0.040,0.145],[0.172,0.050,0.172],[0.140,0.040,0.145]];
const IMS=MASS.map(m=>1/m), III=new Float64Array(NB*3); INR.forEach((a,b)=>{ for(let k=0;k<3;k++) III[b*3+k]=1/a[k]; });
/* the skeleton's own measures (r3d-rider-model.js REST, LEN: kept here as numbers so that this file loads alone; the lab checks that they agree) */
export const DIM={HIP:[0,-0.03,0.095],SHO:[0,0.23,0.215],CH:[0,0.26,0],UA:0.29,FA:0.27,TH:0.43,SH:0.45,HD:0.035};
/* the joints: parent, child, the joint's place in the parent's and in the child's frame (from their own joints), kind: 0 ball, 1 hinge about z */
const JD=[[PEL,CHE,[0,0.17,0],[0,-0.09,0],0],[CHE,HEA,[0.010,0.31,0],[-0.002,-0.04,0],0],
  [CHE,UAL,[0,0.23,-0.215],[0,0,0],0],[UAL,FAL,[0,-0.29,0],[0,0,0],1],[CHE,UAR,[0,0.23,0.215],[0,0,0],0],[UAR,FAR,[0,-0.29,0],[0,0,0],1],
  [PEL,THL,[0,-0.03,-0.095],[0,0,0],0],[THL,SHL,[0,-0.43,0],[0,0,0],1],[PEL,THR,[0,-0.03,0.095],[0,0,0],0],[THR,SHR,[0,-0.43,0],[0,0,0],1]], NJT=10;
const JA=new Int32Array(NJT), JB=new Int32Array(NJT), JK=new Int32Array(NJT), RA=new Float64Array(NJT*3), RB=new Float64Array(NJT*3);
JD.forEach((j,i)=>{ JA[i]=j[0]; JB[i]=j[1]; JK[i]=j[4]; for(let k=0;k<3;k++){ RA[i*3+k]=j[2][k]-COM[j[0]][k]; RB[i*3+k]=j[3][k]-COM[j[1]][k]; } });
/* the limits: ball: the child's bone (its own axis cy = +-1 along y) stays inside a cone (axis in the parent's frame, half angle), its turn round itself between lo and hi; hinge: the angle about z between lo and hi (elbow +, knee -) */
const D=PI/180, nz=a=>{ const l=Math.hypot(a[0],a[1],a[2]); return [a[0]/l,a[1]/l,a[2]/l]; };
const LIM=[{c:nz([0.34,1,0]),cy:1,m:40*D,lo:-34*D,hi:34*D},{c:nz([0.16,1,0]),cy:1,m:40*D,lo:-58*D,hi:58*D},
  {c:nz([0.52,-0.30,-0.80]),cy:-1,m:98*D,lo:-82*D,hi:58*D},{lo:3*D,hi:142*D},{c:nz([0.52,-0.30,0.80]),cy:-1,m:98*D,lo:-58*D,hi:82*D},{lo:3*D,hi:142*D},
  {c:nz([0.66,-0.74,-0.20]),cy:-1,m:58*D,lo:-34*D,hi:34*D},{lo:-138*D,hi:-3*D},{c:nz([0.66,-0.74,0.20]),cy:-1,m:58*D,lo:-34*D,hi:34*D},{lo:-138*D,hi:-3*D}];
const LC=new Float64Array(NJT*3), LCY=new Float64Array(NJT), LM=new Float64Array(NJT), LLO=new Float64Array(NJT), LHI=new Float64Array(NJT);
LIM.forEach((l,i)=>{ if(l.c) for(let k=0;k<3;k++) LC[i*3+k]=l.c[k]; LCY[i]=l.cy||0; LM[i]=l.m||0; LLO[i]=l.lo; LHI[i]=l.hi; });
/* what touches the dirt: balls on the parts: [part, x, y, z (its own frame), radius, friction x, name] */
export const BALLS=[[HEA,0.008,0.132,0,0.146,0.9,"helmet"],[HEA,0.125,0.050,0,0.062,0.9,"helmet"],
  [CHE,0.010,0.205,-0.150,0.086,1,"shoulder"],[CHE,0.010,0.205,0.150,0.086,1,"shoulder"],[CHE,0.012,0.060,-0.075,0.140,1,"back"],[CHE,0.012,0.060,0.075,0.140,1,"back"],
  [PEL,-0.006,-0.020,-0.075,0.130,1,"hip"],[PEL,-0.006,-0.020,0.075,0.130,1,"hip"],
  [FAL,0,0,0,0.054,1,"elbow"],[FAL,0,-0.340,0,0.046,1.05,"hand"],[FAR,0,0,0,0.054,1,"elbow"],[FAR,0,-0.340,0,0.046,1.05,"hand"],
  [THL,0,-0.200,0,0.086,1,"thigh"],[SHL,0.004,0,0,0.080,1,"knee"],[SHL,-0.055,-0.495,0,0.042,1.05,"foot"],[SHL,0.165,-0.500,0,0.032,1.05,"foot"],
  [THR,0,-0.200,0,0.086,1,"thigh"],[SHR,0.004,0,0,0.080,1,"knee"],[SHR,-0.055,-0.495,0,0.042,1.05,"foot"],[SHR,0.165,-0.500,0,0.032,1.05,"foot"]];
/* (what a ball on the dirt carries: a forearm that stands on its elbow, a shin on its knee is not carried by it: the elbow carries the upper arm, the knee the thigh) */
const SUP=new Int32Array([HEA,HEA,CHE,CHE,CHE,CHE,PEL,PEL,UAL,FAL,UAR,FAR,THL,THL,SHL,SHL,THR,THR,SHR,SHR]);
/* (a boot that slides fast skims the dirt: its grip falls to 0.4 of a still one's from 2 to 6 m/s; it does not trip the man over his own feet) */
const FT=new Uint8Array(BALLS.map(s=>s[6]==="foot"?1:0)), skim=(i,u)=>FT[i]?1-0.6*sst(2,6,u):1;
const NS=BALLS.length, SBD=new Int32Array(NS), SLC=new Float64Array(NS*3), SRD=new Float64Array(NS), SMU=new Float64Array(NS);
BALLS.forEach((s,i)=>{ SBD[i]=s[0]; for(let k=0;k<3;k++) SLC[i*3+k]=s[1+k]-COM[s[0]][k]; SRD[i]=s[4]; SMU[i]=s[5]; });
/* limbs that must not go through the body or each other: pairs of balls (index, index, least distance) */
const PAIR0=[[9,4,0.165],[9,5,0.165],[11,4,0.165],[11,5,0.165],[9,6,0.160],[11,7,0.160],[8,4,0.150],[10,5,0.150],[9,0,0.180],[11,0,0.180],[13,17,0.140],[14,18,0.100],[15,19,0.090],[13,4,0.205],[17,5,0.205],[12,16,0.150],[14,17,0.120],[18,13,0.120],[14,6,0.150],[18,7,0.150]], NP=PAIR0.length, PI0=new Int32Array(NP), PI1=new Int32Array(NP), PR=new Float64Array(NP); PAIR0.forEach((a,n)=>{ PI0[n]=a[0]; PI1[n]=a[1]; PR[n]=a[2]; });
/* the bike as he meets it, in its own frame (x forward, y up from its wheels' bottom, z right): boxes [cx, cy, cz, hx, hy, hz]: the middle (tank, seat, engine), the tail, the fork and the plate; the two wheels; the bars (a rod) */
/* (the engine's box reaches down to the skid plate, 0.22 m: a boot that leaves the peg is pushed off the bike's side, never under its belly, where it would hang between the engine and the rear tyre) */
const BOX=[[-0.06,0.575,0,0.44,0.355,0.125],[-0.74,0.955,0,0.26,0.055,0.085],[0.46,0.88,0,0.15,0.30,0.125]], WHL=[[0.74,0.34],[-0.74,0.34]], BAR=[0.24,1.21,0.40,0.028];
/* the poses his muscles pull towards: [back bent forward, neck, shoulder forward, out, turned in, elbow, hip forward, out, knee] (degrees) */
const POSE={brace:[4,-4,92,30,14,38,48,14,56],tuck:[40,36,62,14,34,104,92,12,104],loose:[10,8,24,34,20,36,24,15,32]};
const KP=[130,130,26,40,15,40,15,95,42,95,42], KSP=[130,64,38,14,38,14,95,42,95,42], KDP=[9,2.6,1.7,0.55,1.7,0.55,5.5,2.2,5.5,2.2];   /* (the neck, 2026-12-27: a rider who falls holds his head up: his shoulder meets the dirt first, not his helmet) */

/* ---------------- small quaternion helpers on flat arrays (x y z w) ---------------- */
function qset(q,k,x,y,z,w){ q[k]=x; q[k+1]=y; q[k+2]=z; q[k+3]=w; }
function qmul(o,k,ax,ay,az,aw,bx,by,bz,bw){ o[k]=aw*bx+ax*bw+ay*bz-az*by; o[k+1]=aw*by-ax*bz+ay*bw+az*bx; o[k+2]=aw*bz+ax*by-ay*bx+az*bw; o[k+3]=aw*bw-ax*bx-ay*by-az*bz; }
const O=new Float64Array(16);   /* scratch results (typed arrays: nothing is allocated in a step) */
function rot(q,k,x,y,z,o){ const a=q[k], b=q[k+1], c=q[k+2], w=q[k+3], tx=2*(b*z-c*y), ty=2*(c*x-a*z), tz=2*(a*y-b*x); O[o]=x+w*tx+b*tz-c*ty; O[o+1]=y+w*ty+c*tx-a*tz; O[o+2]=z+w*tz+a*ty-b*tx; }
/* a turn from its axes: X = the front, Y = up the bone, Z = X x Y (columns) */
export function quatOf(o,k,xx,xy,xz,yx,yy,yz,zx,zy,zz){ const t=xx+yy+zz; let x,y,z,w;
  if(t>0){ const s=Math.sqrt(t+1)*2; w=0.25*s; x=(yz-zy)/s; y=(zx-xz)/s; z=(xy-yx)/s; }
  else if(xx>yy&&xx>zz){ const s=Math.sqrt(1+xx-yy-zz)*2; w=(yz-zy)/s; x=0.25*s; y=(yx+xy)/s; z=(zx+xz)/s; }
  else if(yy>zz){ const s=Math.sqrt(1+yy-xx-zz)*2; w=(zx-xz)/s; x=(yx+xy)/s; y=0.25*s; z=(zy+yz)/s; }
  else { const s=Math.sqrt(1+zz-xx-yy)*2; w=(xy-yx)/s; x=(zx+xz)/s; y=(zy+yz)/s; z=0.25*s; }
  const l=1/Math.sqrt(x*x+y*y+z*z+w*w); o[k]=x*l; o[k+1]=y*l; o[k+2]=z*l; o[k+3]=w*l; }

/* ---------------- a fall ---------------- */
export function newSim(){
  const n=Math.ceil(TMAX/DT)+2;
  return {p:new Float64Array(NB*3),q:new Float64Array(NB*4),v:new Float64Array(NB*3),w:new Float64Array(NB*3),pp:new Float64Array(NB*3),pq:new Float64Array(NB*4),Iw:new Float64Array(NB*6),tq:new Float64Array(NB*3),
    gp:new Float64Array(NS*6),ln:new Float64Array(NS),cr:new Float64Array(NS*3),vn:new Float64Array(NS),cn:new Float64Array(NS*3),free:new Uint8Array(NS*6),fp:new Float32Array(NS*6),zs:new Int8Array(NS*3),near:new Uint8Array(NS),hit:new Uint8Array(NS),lastHit:new Float64Array(NS),
    b0:new Float64Array(7),b1:new Float64Array(7),bk:new Float64Array(7),bv:new Float64Array(7),rgv:new Float64Array(3),bc:new Float64Array(NS*3),br:0,sp0:0,dd:new Float64Array(3),tT:new Float64Array(NJT*4*3),kT:new Float64Array(3),
    tab:new Float32Array(n*NJ),n:n,i:0,done:false,rest:0,env:null,t:0,log:[],hold:[null,null,null,null],gc:new Uint8Array(NB),gn:new Uint8Array(NB)};
}
/* the turns the muscles want for a pose (relative to the parent part), a little different for every fall (r = 6 stable numbers 0..1) */
function poseT(S,slot,a,r){
  const T=S.tT, o=slot*NJT*4, h=x=>x*D*0.5, put=(j,xa,ya,za)=>{ /* Rx * Rz * Ry */ const sx=Math.sin(xa), cx=Math.cos(xa), sy=Math.sin(ya), cy=Math.cos(ya), sz=Math.sin(za), cz=Math.cos(za);
    qmul(T,o+j*4,sx,0,0,cx,0,0,sz,cz); const q=o+j*4, x=T[q], y=T[q+1], z=T[q+2], w=T[q+3]; qmul(T,q,x,y,z,w,0,sy,0,cy); };
  const dl=(r[0]-0.5), dr=(r[1]-0.5), dk=(r[2]-0.5), ds=(r[3]-0.5);
  put(0,h(10*ds),h(8*dk),h(-a[0])); put(1,h(8*dk),h(16*ds),h(-a[1]));
  put(2,h(a[3]*(1+0.6*dl)),h(-a[4]),h(a[2]*(1+0.5*dr))); put(3,0,0,h(a[5]*(1+0.5*dl))); put(4,h(-a[3]*(1+0.6*dr)),h(a[4]),h(a[2]*(1-0.5*dl))); put(5,0,0,h(a[5]*(1+0.5*dr)));
  put(6,h(a[7]*(1+0.8*ds)),0,h(a[6]*(1+0.55*dk))); put(7,0,0,h(-a[8]*(1+0.6*dr))); put(8,h(-a[7]*(1-0.8*ds)),0,h(a[6]*(1-0.55*dk))); put(9,0,0,h(-a[8]*(1-0.6*dl)));
}
/* start a fall. env = {J: the drawn joints now (this file's frame), V: [vx, vy, vz] the speed he has, kick: {t0, t1 (s), dv: [x, y, z] (m/s more), dw: [x, y, z] (rad/s more)}, let: [when the left, the right hand, the left, the right boot let go (s)], ground(x, z) -> y,
   bike(t, o) -> o = [x, y, z, qx, qy, qz, qw], X, Z: where he should come to rest, wall: how far out he may go, r: 6 stable numbers, near(x, z, o) -> blocks (r3d-crash.js), boxes: other fallen bikes and riders [x, z, radius, height]...} */
export function simStart(S,env){
  const J=env.J, p=S.p, q=S.q, v=S.v, w=S.w; S.env=env; S.i=0; S.t=0; S.done=false; S.rest=0; S.log.length=0; S.calm=0; S.first=-1; S.br=0; S.sp0=0; S.touch=0; S.still=0; S.vm=9; S.low=1; S.mu=0.8; S.tone=1; S.pose=0; S.slow=0; S.land=0; S.maxT=clamp(env.maxT||4.2,2,TMAX-0.05); S.aimS=env.aimY!=null?0:2; S.aimN=0; S.rgv.fill(0);
  const setB=(b,jx,jy,jz)=>{ rot(q,b*4,COM[b][0],COM[b][1],COM[b][2],0); p[b*3]=jx+O[0]; p[b*3+1]=jy+O[1]; p[b*3+2]=jz+O[2]; };
  for(let k=0;k<4;k++){ q[k]=J[3+k]; q[4+k]=J[10+k]; q[8+k]=J[14+k]; }
  setB(PEL,J[0],J[1],J[2]);
  rot(q,0,0,0.17,0,3); { const ax=J[0]+O[3], ay=J[1]+O[4], az=J[2]+O[5]; rot(q,4,0,-0.09,0,3); setB(CHE,ax-O[3],ay-O[4],az-O[5]); const cx=ax-O[3], cy=ay-O[4], cz=az-O[5]; rot(q,4,0.010,0.31,0,3); const nx=cx+O[3], ny=cy+O[4], nzz=cz+O[5]; rot(q,8,-0.002,-0.04,0,3); setB(HEA,nx-O[3],ny-O[4],nzz-O[5]);
    /* the limbs: their hinge is square to the plane the limb bends in */
    for(let s=0;s<2;s++){ const sg=s?1:-1, ab=s?UAR:UAL, o=18+s*9; rot(q,4,0,0.23,0.215*sg,3); limb(S,ab,cx+O[3],cy+O[4],cz+O[5],J[o],J[o+1],J[o+2],J[o+3],J[o+4],J[o+5],1,4,setB); }
    for(let s=0;s<2;s++){ const sg=s?1:-1, ab=s?THR:THL, o=36+s*10; rot(q,0,0,-0.03,0.095*sg,3); limb(S,ab,J[0]+O[3],J[1]+O[4],J[2]+O[5],J[o],J[o+1],J[o+2],J[o+3],J[o+4],J[o+5],-1,0,setB); } }
  for(let b=0;b<NB;b++){ v[b*3]=env.V[0]; v[b*3+1]=env.V[1]; v[b*3+2]=env.V[2]; w[b*3]=w[b*3+1]=w[b*3+2]=0; }
  /* the boots and the hands as they are drawn now, against the shin and the forearm: they come to rest there softly (a stiff boot, a loose wrist) */
  if(!S.fr) S.fr=new Float64Array(14); for(let s=0;s<2;s++){ relqT(q,(s?SHR:SHL)*4,J,42+s*10,S.fr,s*4); const fa=s?FAR:FAL, k=fa*4; qmul(O,12,0,0,0,1,0,0,0,1); O[12]=-q[k]; O[13]=-q[k+1]; O[14]=-q[k+2]; O[15]=q[k+3]; rot(O,12,J[24+s*9],J[25+s*9],J[26+s*9],0); S.fr[8+s*3]=O[0]; S.fr[9+s*3]=O[1]; S.fr[10+s*3]=O[2]; }
  poseT(S,0,POSE.brace,env.r); poseT(S,1,POSE.tuck,env.r); poseT(S,2,POSE.loose,env.r);
  /* (he starts with the muscles of a rider: the pose he has is held until he is thrown) */
  if(!S.t0) S.t0=new Float64Array(NJT*4); for(let j=0;j<NJT;j++) relq(q,JA[j]*4,JB[j]*4,S.t0,j*4);
  S.hit.fill(0); S.gc.fill(1); S.gn.fill(0); S.gp.fill(-1e9); S.lastHit.fill(-9); S.free.fill(0); S.ln.fill(0);
  env.bike(0,S.b1); S.b0.set(S.b1); S.holdOn=[true,true,true,true];
  /* what of him is inside the bike now (he sits on it, his knees on the tank) does not collide with that part of it until it has been clear of it once */
  S.bk.set(S.b1); centres(S); for(let i=0;i<NS;i++){ bikeSee(S,i); for(let k=0;k<6;k++){ ZP=0; S.free[i*6+k]=bikeHit(k,SRD[i]+0.05)>0?1:0; S.fp[i*6+k]=Math.max(0,bikeHit(k,SRD[i])); } for(let k=0;k<3;k++) S.zs[i*3+k]=Math.abs(O[11])>BOX[k][5]*0.6?(O[11]<0?-1:1):0; }   /* (fp: how deep it was in the bike's shape as he rode: all it may be, and less and less) */
  write(S);
}
function limb(S,b,sx,sy,sz,ex,ey,ez,wx,wy,wz,sg,pq,setB){
  const q=S.q; let ux=ex-sx, uy=ey-sy, uz=ez-sz, l=Math.hypot(ux,uy,uz)||1; ux/=l; uy/=l; uz/=l; let fx=wx-ex, fy=wy-ey, fz=wz-ez; l=Math.hypot(fx,fy,fz)||1; fx/=l; fy/=l; fz/=l;
  let zx=(uy*fz-uz*fy)*sg, zy=(uz*fx-ux*fz)*sg, zz=(ux*fy-uy*fx)*sg; l=Math.hypot(zx,zy,zz); rot(q,pq,0,0,1,6); if(l<0.12){ const k=1-l/0.12; zx+=O[6]*k; zy+=O[7]*k; zz+=O[8]*k; const d=zx*ux+zy*uy+zz*uz; zx-=d*ux; zy-=d*uy; zz-=d*uz; l=Math.hypot(zx,zy,zz)||1; } zx/=l; zy/=l; zz/=l;
  /* y = -u, x = y x z */
  quatOf(q,b*4,-uy*zz+uz*zy,-uz*zx+ux*zz,-ux*zy+uy*zx,-ux,-uy,-uz,zx,zy,zz); setB(b,sx,sy,sz);
  const d=zx*fx+zy*fy+zz*fz; let gx=fx-d*zx, gy=fy-d*zy, gz=fz-d*zz; l=Math.hypot(gx,gy,gz)||1; gx/=l; gy/=l; gz/=l;
  const b2=b+1, L=b>=THL?DIM.TH:DIM.UA; quatOf(q,b2*4,-gy*zz+gz*zy,-gz*zx+gx*zz,-gx*zy+gy*zx,-gx,-gy,-gz,zx,zy,zz); setB(b2,sx+ux*L,sy+uy*L,sz+uz*L);
}
function relqT(q,a,r,b,o,k){ qmul(o,k,-q[a],-q[a+1],-q[a+2],q[a+3],r[b],r[b+1],r[b+2],r[b+3]); }
function relq(q,a,b,o,k){ qmul(o,k,-q[a],-q[a+1],-q[a+2],q[a+3],q[b],q[b+1],q[b+2],q[b+3]); }

/* one body takes an impulse P at the point r from its middle (all in the solver's own measure) */
function push(S,b,Px,Py,Pz,rx,ry,rz){ const p=S.p, im=IMS[b], k=b*3; p[k]+=Px*im; p[k+1]+=Py*im; p[k+2]+=Pz*im; turn(S,b,ry*Pz-rz*Py,rz*Px-rx*Pz,rx*Py-ry*Px); }
function turn(S,b,tx,ty,tz){ const I=S.Iw, i=b*6, q=S.q, k=b*4, ax=(I[i]*tx+I[i+1]*ty+I[i+2]*tz)*0.5, ay=(I[i+1]*tx+I[i+3]*ty+I[i+4]*tz)*0.5, az=(I[i+2]*tx+I[i+4]*ty+I[i+5]*tz)*0.5;
  const x=q[k], y=q[k+1], z=q[k+2], w=q[k+3], nx=x+ax*w+ay*z-az*y, ny=y-ax*z+ay*w+az*x, nzz=z+ax*y-ay*x+az*w, nw=w-ax*x-ay*y-az*z, l=1/Math.sqrt(nx*nx+ny*ny+nzz*nzz+nw*nw); q[k]=nx*l; q[k+1]=ny*l; q[k+2]=nzz*l; q[k+3]=nw*l; }
/* how easily body b gives way along n at r (its inverse mass there), and round n */
function wAt(S,b,nx,ny,nzz,rx,ry,rz){ const I=S.Iw, i=b*6, cx=ry*nzz-rz*ny, cy=rz*nx-rx*nzz, cz=rx*ny-ry*nx; return IMS[b]+cx*(I[i]*cx+I[i+1]*cy+I[i+2]*cz)+cy*(I[i+1]*cx+I[i+3]*cy+I[i+4]*cz)+cz*(I[i+2]*cx+I[i+4]*cy+I[i+5]*cz); }
function wAng(S,b,x,y,z){ const I=S.Iw, i=b*6; return x*(I[i]*x+I[i+1]*y+I[i+2]*z)+y*(I[i+1]*x+I[i+3]*y+I[i+4]*z)+z*(I[i+2]*x+I[i+4]*y+I[i+5]*z); }
/* turn a and b against each other round the unit axis n by th (a by +, b by -) */
function angFix(S,a,b,nx,ny,nzz,th,soft){ const wa=wAng(S,a,nx,ny,nzz), wb=wAng(S,b,nx,ny,nzz), L=th/(wa+wb+soft); turn(S,a,nx*L,ny*L,nzz*L); turn(S,b,-nx*L,-ny*L,-nzz*L); }

/* ball i against the bike (S.bk = its place now): bikeSee takes its middle (S.bc) into the bike's frame (O[9..11]); bikeHit(k): how deep it is in part k (0..2 boxes, 3..4 the wheels, 5 the bars; m = a margin), > 0 inside, the way out (bike's frame) in O[12..14] */
function bikeSee(S,i){ const B=S.bk, c=S.bc, dx=c[i*3]-B[0], dy=c[i*3+1]-B[1], dz=c[i*3+2]-B[2], a=-B[3], b=-B[4], e=-B[5], w=B[6], tx=2*(b*dz-e*dy), ty=2*(e*dx-a*dz), tz=2*(a*dy-b*dx); O[9]=dx+w*tx+b*tz-e*ty; O[10]=dy+w*ty+e*tx-a*tz; O[11]=dz+w*tz+a*ty-b*tx; }
let ZP=0;   /* (the side of the bike a ball came in from: it goes out there again, never on through: bikeHit's boxes, set by the caller) */
function bikeHit(k,r){
  const x=O[9], y=O[10], z=O[11]; let nx=0, ny=0, nzz=0, pen=0;
  if(k<3){ const e=BOX[k], ox=x-e[0], oy=y-e[1], oz=z-e[2], qx=Math.abs(ox)-e[3], qy=Math.abs(oy)-e[4], qz=Math.abs(oz)-e[5]; if(qx>=r||qy>=r||qz>=r) return 0;
    if(qx>0||qy>0||qz>0){ const ex=qx>0?(ox<0?-qx:qx):0, ey=qy>0?(oy<0?-qy:qy):0, ez=qz>0?(oz<0?-qz:qz):0, d=Math.sqrt(ex*ex+ey*ey+ez*ez); if(d>=r) return 0; pen=r-d; nx=ex/d; ny=ey/d; nzz=ez/d; }
    else if(ZP!==0&&ZP*oz<0){ const dz=r+e[5]-ZP*oz; if(dz<=r-qy&&dz<=r-qx){ nzz=ZP; pen=dz; } else if(qy>=qx){ ny=oy<0?-1:1; pen=r-qy; } else { nx=ox<0?-1:1; pen=r-qx; } }   /* (past the middle from the side it came in: back out that side) */
    else if(qz>=qx&&qz>=qy){ nzz=oz<0?-1:1; pen=r-qz; } else if(qy>=qx){ ny=oy<0?-1:1; pen=r-qy; } else { nx=ox<0?-1:1; pen=r-qx; } }
  else if(k<5){ const pz=0.055+r-Math.abs(z); if(pz<=0) return 0; const e=WHL[k-3], ox=x-e[0], oy=y-e[1], d=Math.sqrt(ox*ox+oy*oy), pr=0.34+r-d; if(pr<=0) return 0; if(pz<pr){ nzz=z<0?-1:1; pen=pz; } else { nx=d>1e-6?ox/d:1; ny=d>1e-6?oy/d:0; pen=pr; } }
  else { const ox=x-BAR[0], oy=y-BAR[1], R=BAR[3]+r; if(ox>=R||ox<=-R||oy>=R||oy<=-R) return 0; const cz=clamp(z,-BAR[2],BAR[2]), oz=z-cz, d=Math.sqrt(ox*ox+oy*oy+oz*oz); if(d>=R||d<1e-7) return 0; pen=R-d; nx=ox/d; ny=oy/d; nzz=oz/d; }
  O[12]=nx; O[13]=ny; O[14]=nzz; return pen; }
/* the balls' middles as the parts are now */
function centres(S){ const p=S.p, q=S.q, c=S.bc; for(let i=0;i<NS;i++){ const b=SBD[i], k=b*4, x=SLC[i*3], y=SLC[i*3+1], z=SLC[i*3+2], a=q[k], e=q[k+1], f=q[k+2], w=q[k+3], tx=2*(e*z-f*y), ty=2*(f*x-a*z), tz=2*(a*y-e*x); c[i*3]=p[b*3]+x+w*tx+e*tz-f*ty; c[i*3+1]=p[b*3+1]+y+w*ty+f*tx-a*tz; c[i*3+2]=p[b*3+2]+z+w*tz+a*ty-e*tx; } }

/* ---------------- one tick: SUB small steps, then the table's next row ---------------- */
function tick(S){
  const E=S.env, p=S.p, q=S.q, v=S.v, w=S.w, pp=S.pp, pq=S.pq, Iw=S.Iw, tq=S.tq, gp=S.gp, ln=S.ln, t0=S.t;
  /* the dirt under every ball that is near it: a plane (its height and slope there), good for this tick */
  centres(S); const bc=S.bc, dd=S.dd; for(let i=0;i<NS;i++){ const b=SBD[i], g=i*6, x=bc[i*3]+v[b*3]*DT*0.5, z=bc[i*3+2]+v[b*3+2]*DT*0.5, y=bc[i*3+1]; if(gp[g+1]>-1e8&&y-gp[g+1]>1.3&&Math.abs(x-gp[g])+Math.abs(z-gp[g+2])<1.2) continue; E.dirt(x,z,dd); const l=1/Math.sqrt(1+dd[1]*dd[1]+dd[2]*dd[2]); gp[g]=x; gp[g+1]=dd[0]; gp[g+2]=z; gp[g+3]=-dd[1]*l; gp[g+4]=l; gp[g+5]=-dd[2]*l; }
  { const a=bc[13]-gp[25], b=bc[16]-gp[31], c=bc[19]-gp[37], d=bc[22]-gp[43]; S.low=Math.max(Math.min(a,b)*0.9,Math.min(c,d)); }   /* (how high his back and his hips are over the dirt: the balls 4..7) */
  S.b0.set(S.b1); E.bike(t0+DT,S.b1); { const a=S.b0, b=S.b1; if(a[3]*b[3]+a[4]*b[4]+a[5]*b[5]+a[6]*b[6]<0) for(let k=3;k<7;k++) b[k]=-b[k]; }
  let anyNear=false; { const B=S.b0; for(let i=0;i<NS;i++){ const b=SBD[i], dx=p[b*3]-B[0], dy=p[b*3+1]-B[1], dz=p[b*3+2]-B[2], n=dx*dx+dy*dy+dz*dz<3.6?1:0; S.near[i]=n; if(n) anyNear=true; } }
  /* how fast he is as a whole, where he is */
  let mx=0,my=0,mz=0,cx=0,cy=0,cz=0,mt=0; for(let b=0;b<NB;b++){ const m=MASS[b]; mx+=v[b*3]*m; my+=v[b*3+1]*m; mz+=v[b*3+2]*m; cx+=p[b*3]*m; cy+=p[b*3+1]*m; cz+=p[b*3+2]*m; mt+=m; } mx/=mt; my/=mt; mz/=mt; cx/=mt; cy/=mt; cz/=mt; S.cx=cx; S.cz=cz;
  const sp=Math.hypot(mx,mz);
  /* 2026-12-27 (the owner: "falls that look like falls"): HE TURNS IN THE AIR TO MEET THE DIRT. From the moment his last hand leaves the bars until he touches, how far his trunk will have turned when he meets the dirt is looked at every tick from how it turns now and how long he will
     still fly; what is more (or less) than the kind's own aim (env.aimY: how high his back's way up is then: 0 flat, below 0 the head lower than the hips) his arms and legs take away, a little a tick (at most 14 rad/s2: a man who throws his arms out). So a man thrown over the front dives
     in with his hands out, a highside lands on its side: never on the helmet with the boots in the sky */
  if(S.aimS===0){ if(S.first>=0) S.aimS=2; else if(!S.holdOn[0]&&!S.holdOn[1]&&t0>=E.kick.t1) aim(S,cx,cy,cz,my); }
  /* (2026-12-27) HE KEEPS HIS HEAD OFF THE DIRT as he comes down and meets it: in the air and for the first 0.8 s on the dirt his neck and shoulders pull his head up when it comes low, the same pull down on his chest (a man's own muscles, at most 400 N) */
  if(S.first>=0?t0-S.first<0.8:t0>E.kick.t1){ const hb=HEA*3; E.dirt(p[hb],p[hb+2],S.dd); const hH=p[hb+1]-S.dd[0]; if(hH<0.34){ const a=clamp(150*(0.34-hH)-12*v[hb+1],0,62)*(1-sst(0.5,0.8,t0-S.first)); v[hb+1]+=a*DT; v[CHE*3+1]-=a*DT*MASS[HEA]/MASS[CHE]; } }
  const K=E.kick;
  /* (the bike moves its own way and never feels him: what it pushes him with is held to what a thrown rider can have: never faster ahead than he came, never higher than the kind of fall throws him) */
  if(S.first<0&&t0<0.75){ const ex=mx-E.vmax, ey=my-E.umax; const ez=t0>K.t1?clamp(clamp((E.Z-cz)/0.8,-3.2,3.2)-mz,-1.6,1.6)*0.09:0; for(let b=0;b<NB;b++){ if(ex>0) v[b*3]-=ex*0.4; if(ey>0) v[b*3+1]-=ey*0.4; v[b*3+2]+=ez; } }
  if(S.first>=0&&my>2.0){ const e=(my-2.0)*0.45; for(let b=0;b<NB;b++) v[b*3+1]-=e; }   /* (a body is soft: a bump at speed takes the wind out of him, it does not throw him over the next one) */
  /* THE DIRT STOPS HIM where he should lie: what it must take from here (v2 / 2R): the friction (inside what dirt can do) and, for a body that rolls, the give of the ground under it (S.br, m/s2, only while he touches it) */
  if(S.first>=0&&sp>0.02){ const fm=E.muMax!=null, dx=(E.X-cx)*(mx/sp)+(E.Z-cz)*(mz/sp), want=dx>0.3?Math.min(12,sp*sp/(2*dx)):fm?E.muMax*G*0.9:12, mu=clamp(want/G*1.05,E.muMin!=null?E.muMin:0.22,fm?E.muMax:0.95); S.mu+=(mu-S.mu)*0.3; const got=(S.sp0-sp)/DT; if(S.touch>0) S.br=clamp(S.br+(want-got)*0.22,0,fm?2.5:want>4?8.5:4); else S.br*=0.8; }   /* (muMax: the dirt's own grip, 0.5..0.8 for a man in gear: the place he lies is where that stops him, never a brake beyond what dirt can do) */
  S.sp0=sp;
  /* the muscles: hold (on the bike), reach (thrown), curl (hit), loose (sliding out), slack (lying) */
  const th=sst(K.t0*0.4,K.t1+0.10,t0), hitT=S.first>=0?t0-S.first:-1, cu=hitT<0?0:sst(0,0.10,hitT)*(1-sst(0.35,0.9,hitT)*(1-0.7*sst(2.5,6,sp))), lo=hitT<0?0:sst(0.25,0.9,hitT)*(1-0.7*sst(2.5,6,sp));
  let k0=1-th, k1=th*(1-Math.max(cu,lo)), k2=th*cu*(1-lo), k3=th*lo; const ks=k0+k1+k2+k3||1; k0/=ks; k1/=ks; k2/=ks; k3/=ks;
  const slack=hitT<0?0:1-sst(0.6,2.2,sp); S.tone=(k0*1.5+k1*0.75+k2*0.95+k3*0.42)*(1-0.86*slack); const tone=S.tone, dmp=1+1.6*k3+2.2*slack, nt=hitT<0?1.1:1.5*(1-sst(1.0,2.0,hitT));   /* (nt: the neck keeps its strength through the landing: he holds his head off the dirt as his shoulder takes it) */
  /* coming to rest: the last of the movement is taken out softly */
  if(hitT>0.45&&sp<0.8) S.slow+=DT; else S.slow=Math.max(0,S.slow-DT*2); /* (only a body that really lies: hips and chest down on the dirt; one that stands on its knees or leans on an arm gives way first) */ const lies=S.low<0.26; if(lies&&S.slow>0.15&&S.vm<0.30) S.still+=DT; else S.still=Math.max(0,S.still-DT*3); const sl2=sst(0.05,0.45,S.still); const late=sst(S.maxT-1.3,S.maxT-0.3,t0), dg=Math.exp(-H*(0.05+(lies?3.2:0.4)*sst(0.05,0.6,S.slow)+(5+22*late)*late*late+34*sl2)), brk=S.touch>0&&sp>0.05?S.br*H/sp:0, dgw=Math.exp(-H*(0.25+(lies?5:0.8)*sst(0.05,0.6,S.slow)+(6+22*late)*late*late+34*sl2+(S.touch>0?S.br*0.30:0))), dgF=Math.exp(-H*(0.05+(5+22*late)*late*late)), dgwF=Math.exp(-H*(0.25+(6+22*late)*late*late));   /* (dgF, dgwF, 2026-12-27: an arm or a leg that rests on nothing, neither the dirt nor the bike, is not held up by the drag that brings him to rest: it falls (a leg stood straight up for seconds) */ const gc=S.gc, gn=S.gn; gn.fill(0);   /* (S.touch: a ball of his trunk or his knees was on the dirt in the last tick) */ let touch=0;
  for(let s=0;s<SUB;s++){
    const t=t0+s*H, u=(s+1)/SUB, odd=s&1;
    /* the muscles' pull and the joints' own drag (worked out every second step) */
    if(!odd) tq.fill(0);
    if(!odd) for(let j=0;j<NJT;j++){ const a=JA[j], b=JB[j], ka=a*4, kb=b*4; relq(q,ka,kb,O,0); const rx=O[0], ry=O[1], rz=O[2], rw=O[3], i0=j*4, T=S.tT, A=S.t0, n=NJT*4;
      let x=k0*A[i0], y=k0*A[i0+1], z=k0*A[i0+2], ww=k0*A[i0+3]; for(let e=0;e<3;e++){ const kk=e===0?k1:e===1?k2:k3; if(kk<=0) continue; const m=e*n+i0, sg=T[m]*A[i0]+T[m+1]*A[i0+1]+T[m+2]*A[i0+2]+T[m+3]*A[i0+3]<0?-kk:kk; x+=T[m]*sg; y+=T[m+1]*sg; z+=T[m+2]*sg; ww+=T[m+3]*sg; }
      const l=1/(Math.sqrt(x*x+y*y+z*z+ww*ww)||1); x*=l; y*=l; z*=l; ww*=l; qmul(O,4,rx,ry,rz,rw,-x,-y,-z,ww); const tj=j===1?Math.max(tone,nt):tone; let k=O[7]<0?-2:2; k*=KSP[j]*tj; rot(q,ka,O[4]*k,O[5]*k,O[6]*k,8);
      const c=KDP[j]*dmp*(0.6+0.4*tj), a3=a*3, b3=b*3, tx=O[8]+c*(w[b3]-w[a3]), ty=O[9]+c*(w[b3+1]-w[a3+1]), tz=O[10]+c*(w[b3+2]-w[a3+2]); tq[a3]+=tx; tq[a3+1]+=ty; tq[a3+2]+=tz; tq[b3]-=tx; tq[b3+1]-=ty; tq[b3+2]-=tz; }
    const kk=t>=K.t0&&t<K.t1?H/(K.t1-K.t0):0;
    for(let b=0;b<NB;b++){ const i=b*3, k=b*4, m=b*6;
      /* the inertia as the part is turned now */
      if(!odd){ const x=q[k], y=q[k+1], z=q[k+2], ww=q[k+3], a=III[i], c=III[i+1], d=III[i+2], xx=1-2*(y*y+z*z), xy=2*(x*y-ww*z), xz=2*(x*z+ww*y), yx=2*(x*y+ww*z), yy=1-2*(x*x+z*z), yz=2*(y*z-ww*x), zx=2*(x*z-ww*y), zy=2*(y*z+ww*x), zz=1-2*(x*x+y*y);
        Iw[m]=xx*xx*a+xy*xy*c+xz*xz*d; Iw[m+1]=xx*yx*a+xy*yy*c+xz*yz*d; Iw[m+2]=xx*zx*a+xy*zy*c+xz*zz*d; Iw[m+3]=yx*yx*a+yy*yy*c+yz*yz*d; Iw[m+4]=yx*zx*a+yy*zy*c+yz*zz*d; Iw[m+5]=zx*zx*a+zy*zy*c+zz*zz*d; }
      v[i+1]-=G*H; if(kk>0){ const rx=p[i]-cx, ry=p[i+1]-cy, rz=p[i+2]-cz, dw=K.dw, dv=K.dv; v[i]+=(dv[0]+dw[1]*rz-dw[2]*ry)*kk; v[i+1]+=(dv[1]+dw[2]*rx-dw[0]*rz)*kk; v[i+2]+=(dv[2]+dw[0]*ry-dw[1]*rx)*kk; w[i]+=dw[0]*kk; w[i+1]+=dw[1]*kk; w[i+2]+=dw[2]*kk; }
      { const tx=tq[i], ty=tq[i+1], tz=tq[i+2]; w[i]+=(Iw[m]*tx+Iw[m+1]*ty+Iw[m+2]*tz)*H; w[i+1]+=(Iw[m+1]*tx+Iw[m+3]*ty+Iw[m+4]*tz)*H; w[i+2]+=(Iw[m+2]*tx+Iw[m+4]*ty+Iw[m+5]*tz)*H; }
      const fr=b>2&&!gc[b], d1=fr?dgF:dg, d2=fr?dgwF:dgw; if(brk>0){ v[i]-=mx*brk; v[i+2]-=mz*brk; } v[i]*=d1; v[i+2]*=d1; if(v[i+1]>0) v[i+1]*=d1; { let wl=w[i]*w[i]+w[i+1]*w[i+1]+w[i+2]*w[i+2]; const f=wl>900?30/Math.sqrt(wl)*d2:d2; w[i]*=f; w[i+1]*=f; w[i+2]*=f; }
      pp[i]=p[i]; pp[i+1]=p[i+1]; pp[i+2]=p[i+2]; pq[k]=q[k]; pq[k+1]=q[k+1]; pq[k+2]=q[k+2]; pq[k+3]=q[k+3];
      p[i]+=v[i]*H; p[i+1]+=v[i+1]*H; p[i+2]+=v[i+2]*H;
      { const ax=w[i]*H*0.5, ay=w[i+1]*H*0.5, az=w[i+2]*H*0.5, x=q[k], y=q[k+1], z=q[k+2], ww=q[k+3], nx=x+ax*ww+ay*z-az*y, ny=y-ax*z+ay*ww+az*x, nzz=z+ax*y-ay*x+az*ww, nw=ww-ax*x-ay*y-az*z, l=1/Math.sqrt(nx*nx+ny*ny+nzz*nzz+nw*nw); q[k]=nx*l; q[k+1]=ny*l; q[k+2]=nzz*l; q[k+3]=nw*l; } }
    /* the bike now */
    if(anyNear||t<1.2){ const a=S.b0, b=S.b1, o=S.bk; for(let k=0;k<7;k++) o[k]=a[k]+(b[k]-a[k])*u; const l=1/Math.sqrt(o[3]*o[3]+o[4]*o[4]+o[5]*o[5]+o[6]*o[6]); o[3]*=l; o[4]*=l; o[5]*=l; o[6]*=l; }
    /* his hands on the grips, his boots on the pegs, until they let go (or are torn off) */
    for(let e=0;e<4;e++){ if(!S.holdOn[e]) continue; if(t>=E.let[e]){ S.holdOn[e]=false; continue; }
      const hand=e<2, b=hand?(e?FAR:FAL):(e===3?SHR:SHL), sg=e&1?1:-1, B=S.bk, k=b*3; if(hand) rot(q,b*4,0-COM[b][0],-0.345-COM[b][1],0,0); else rot(q,b*4,0.02-COM[b][0],-0.555-COM[b][1],0,0); const rx=O[0], ry=O[1], rz=O[2];
      if(hand) rot(B,3,0.22,1.22,0.37*sg,3); else rot(B,3,-0.07,0.445,0.21*sg,3); let dx=B[0]+O[3]-p[k]-rx, dy=B[1]+O[4]-p[k+1]-ry, dz=B[2]+O[5]-p[k+2]-rz; const d=Math.sqrt(dx*dx+dy*dy+dz*dz), sl=hand?0.03:0.06; if(d<=sl) continue; dx/=d; dy/=d; dz/=d;
      const wn=wAt(S,b,dx,dy,dz,rx,ry,rz), L=Math.min((d-sl)/(wn+(hand?6e-7:2e-6)/(H*H)),(hand?430:260)*H*H); if(d>0.30){ S.holdOn[e]=false; continue; } push(S,b,dx*L,dy*L,dz*L,rx,ry,rz); }
    /* the joints */
    for(let j=0;j<NJT;j++){ const a=JA[j], b=JB[j], a3=a*3, b3=b*3, a4=a*4, b4=b*4;
      rot(q,a4,RA[j*3],RA[j*3+1],RA[j*3+2],0); rot(q,b4,RB[j*3],RB[j*3+1],RB[j*3+2],3); const ax=O[0], ay=O[1], az=O[2], bx=O[3], by=O[4], bz=O[5];
      let dx=p[b3]+bx-p[a3]-ax, dy=p[b3+1]+by-p[a3+1]-ay, dz=p[b3+2]+bz-p[a3+2]-az; const d=Math.sqrt(dx*dx+dy*dy+dz*dz);
      if(d>1e-7){ dx/=d; dy/=d; dz/=d; const L=d/(wAt(S,a,dx,dy,dz,ax,ay,az)+wAt(S,b,dx,dy,dz,bx,by,bz)); push(S,a,dx*L,dy*L,dz*L,ax,ay,az); push(S,b,-dx*L,-dy*L,-dz*L,bx,by,bz); }
      if(JK[j]===1){   /* a hinge: the two axes together, the angle inside its range */
        rot(q,a4,0,0,1,0); rot(q,b4,0,0,1,3); let ex=O[1]*O[5]-O[2]*O[4], ey=O[2]*O[3]-O[0]*O[5], ez=O[0]*O[4]-O[1]*O[3]; const e=Math.sqrt(ex*ex+ey*ey+ez*ez); if(e>1e-6) angFix(S,a,b,ex/e,ey/e,ez/e,Math.asin(Math.min(1,e)),0);
        rot(q,a4,0,0,1,0); rot(q,a4,1,0,0,3); rot(q,b4,1,0,0,6); const co=O[3]*O[6]+O[4]*O[7]+O[5]*O[8], si=(O[4]*O[8]-O[5]*O[7])*O[0]+(O[5]*O[6]-O[3]*O[8])*O[1]+(O[3]*O[7]-O[4]*O[6])*O[2]; let f=Math.atan2(si,co); if(LHI[j]>2&&f<-2) f+=2*PI; else if(LLO[j]<-2&&f>2) f-=2*PI;
        const over=f<LLO[j]?f-LLO[j]:f>LHI[j]?f-LHI[j]:0; if(over!==0) angFix(S,a,b,O[0],O[1],O[2],over,0.6); }
      else { const j3=j*3; rot(q,a4,LC[j3],LC[j3+1],LC[j3+2],0); rot(q,b4,0,LCY[j],0,3); let ex=O[1]*O[5]-O[2]*O[4], ey=O[2]*O[3]-O[0]*O[5], ez=O[0]*O[4]-O[1]*O[3]; const e=Math.sqrt(ex*ex+ey*ey+ez*ez), an=Math.atan2(e,O[0]*O[3]+O[1]*O[4]+O[2]*O[5]);
        if(an>LM[j]&&e>1e-6) angFix(S,a,b,ex/e,ey/e,ez/e,an-LM[j],0.6);
        relq(q,a4,b4,O,0); if(O[1]*O[1]+O[3]*O[3]>0.06){ let tw=2*Math.atan2(O[1],O[3]); if(tw>PI) tw-=2*PI; else if(tw<-PI) tw+=2*PI; const ov=tw<LLO[j]?tw-LLO[j]:tw>LHI[j]?tw-LHI[j]:0; if(ov!==0){ rot(q,b4,0,1,0,3); angFix(S,a,b,O[3],O[4],O[5],ov,0.6); } } } }
    centres(S);
    /* limbs against the body and each other */
    for(let n=0;n<NP;n++){ const i=PI0[n], j=PI1[n], i3=i*3, j3=j*3; let dx=bc[i3]-bc[j3], dy=bc[i3+1]-bc[j3+1], dz=bc[i3+2]-bc[j3+2]; const R=PR[n], d2=dx*dx+dy*dy+dz*dz; if(d2>=R*R||d2<1e-8) continue;
      const a=SBD[i], b=SBD[j], a3=a*3, b3=b*3, d=Math.sqrt(d2), ax=bc[i3]-p[a3], ay=bc[i3+1]-p[a3+1], az=bc[i3+2]-p[a3+2], bx=bc[j3]-p[b3], by=bc[j3+1]-p[b3+1], bz=bc[j3+2]-p[b3+2]; dx/=d; dy/=d; dz/=d; const L=Math.min(R-d,0.004)/(wAt(S,a,dx,dy,dz,ax,ay,az)+wAt(S,b,dx,dy,dz,bx,by,bz)); push(S,a,dx*L,dy*L,dz*L,ax,ay,az); push(S,b,-dx*L,-dy*L,-dz*L,bx,by,bz); }
    /* the bike's body against his (soft, at most 5 m/s: he is never shot away by it). (2026-12-28) WHILE HE IS THROWN OFF IT (the first 0.35 s, in the air) a share of each push (env.rig, r3d-crash.js: half) moves the whole of him, not only the part it meets: a man who goes over the bars is carried
       over them, his legs are not flung over his head by every corner of the bike they touch (they were: he hung head first). That share gives him at most 0.8 m/s up and 1.5 m/s along in all, never down into the dirt. Not in a high-side or a low-side (rig 0): there the bike goes from under him sideways */
    if(anyNear&&!odd){ const B=S.bk, sh=S.first<0&&t<0.35?(S.env.rig||0):0, T3=S.kT; T3[0]=T3[1]=T3[2]=0; for(let i=0;i<NS;i++){ if(!S.near[i]) continue; const b=SBD[i], b3=b*3, r=SRD[i]; bikeSee(S,i); for(let k=0;k<3;k++) if(O[11]>BOX[k][5]||O[11]<-BOX[k][5]) S.zs[i*3+k]=O[11]<0?-1:1; if(O[9]>1.30||O[9]<-1.30||O[10]>1.45||O[10]<-0.2||O[11]>0.62||O[11]<-0.62) { for(let k=0;k<6;k++) S.free[i*6+k]=0; continue; }
      for(let k=0;k<6;k++){ const fr=S.free[i*6+k]; ZP=k<3?S.zs[i*3+k]:0; let pen=bikeHit(k,fr?r+0.012:r); if(fr){ if(!(pen>0)||t>0.55||S.first>=0&&t0-S.first>0.1){ S.free[i*6+k]=0; continue; } if(i<8) pen-=0.012+S.fp[i*6+k]*(1-sst(0.10,0.45,t)); else if(t<0.15||S.env.legs===0) continue; } if(!(pen>0)) continue;   /* (a part that was near or in the bike's shape as he rode is eased out of it, never shot: his seat and back may stay as deep as they were, less and less from 0.1 s, and deeper the bike pushes them (at most 2.5 m/s: a bike that kicks up into him does not go through him); a knee at the tank, a boot at the peg is eased out from 0.15 s, at most 1.2 m/s; not in a high-side (env.legs 0): there the bike snaps up under him, and pushed by his boots he went up 0.5 m higher and hung head first for 0.8 s in one of ten) */
        const nx0=O[12], ny0=O[13], nz0=O[14], t1=2*(B[4]*nz0-B[5]*ny0), t2=2*(B[5]*nx0-B[3]*nz0), t3=2*(B[3]*ny0-B[4]*nx0), nx=nx0+B[6]*t1+B[4]*t3-B[5]*t2, ny=ny0+B[6]*t2+B[5]*t1-B[3]*t3, nzz=nz0+B[6]*t3+B[3]*t2-B[4]*t1, rx=bc[i*3]-p[b3]-nx*r, ry=bc[i*3+1]-p[b3+1]-ny*r, rz=bc[i*3+2]-p[b3+2]-nzz*r, dP=Math.min(pen,(fr?(i<8?2.5:1.2):9)*H), L=Math.min(dP/(wAt(S,b,nx,ny,nzz,rx,ry,rz)+1e-6/(H*H)),2600*H*H)*(1-sh); push(S,b,nx*L,ny*L,nzz*L,rx,ry,rz); gn[SUP[i]]=1;
        if(sh>0){ const nd=dP*sh-(T3[0]*nx+T3[1]*ny+T3[2]*nzz); if(nd>0){ T3[0]+=nx*nd; T3[1]+=ny*nd; T3[2]+=nzz*nd; } } } }
      if(sh>0&&(T3[0]!==0||T3[1]!==0||T3[2]!==0)){ const R=S.rgv; let tx=T3[0]/H, ty=T3[1]/H, tz=T3[2]/H; ty=ty>0?Math.min(ty,Math.max(0,0.8-R[1])):0; const hz=Math.hypot(tx,tz), rf=Math.max(0,1.5-Math.hypot(R[0],R[2])); if(hz>rf){ const f=rf/hz; tx*=f; tz*=f; }
        R[0]+=tx; R[1]+=ty; R[2]+=tz; for(let b=0;b<NB;b++){ p[b*3]+=tx*H; p[b*3+1]+=ty*H; p[b*3+2]+=tz*H; } } }
    /* other things in the way: blocks beside the track, riders and bikes that lie there (posts: x, z, radius, top, a block?, struck?, from when it is there) */
    if(E.posts&&!odd) for(let n=0;n<E.posts.length;n++){ const Q=E.posts[n], far=Q[2]+1.2; if(Q[6]>t) continue;   /* (not there yet: another one's bike that is still sliding) */ if(Math.abs(cx-Q[0])>far||Math.abs(cz-Q[1])>far) continue; for(let i=0;i<NS;i++){ const b=SBD[i], b3=b*3, dx=bc[i*3]-Q[0], dz=bc[i*3+2]-Q[1], R=Q[2]+SRD[i], d=Math.sqrt(dx*dx+dz*dz), y=bc[i*3+1]-SRD[i]; if(d>=R||d<1e-6||y>Q[3]) continue;
        const up=Q[3]-y, side=R-d; let nx=dx/d, ny=0, nzz=dz/d, pen=side; if(up<side){ nx=0; ny=1; nzz=0; pen=up; } const rx=bc[i*3]-p[b3], ry=bc[i*3+1]-p[b3+1], rz=bc[i*3+2]-p[b3+2], L=Math.min(pen,(Q[6]>0?2.5:8)*H)/wAt(S,b,nx,ny,nzz,rx,ry,rz); push(S,b,nx*L,ny*L,nzz*L,rx,ry,rz); gn[SUP[i]]=1; if(Q[4]&&!Q[5]){ Q[5]=1; S.log.push({t:t,part:"block",i:n,v:sp,x:bc[i*3],z:bc[i*3+2],vx:v[b3],vz:v[b3+2]}); } } }
    /* the dirt (last: nothing of him is ever under it), with the grip of a slow contact */
    let down=0;
    for(let i=0;i<NS;i++){ const b=SBD[i], b3=b*3, g=i*6, r=SRD[i], nx=gp[g+3], ny=gp[g+4], nzz=gp[g+5]; ln[i]=0; if((bc[i*3]-gp[g])*nx+(bc[i*3+1]-gp[g+1])*ny+(bc[i*3+2]-gp[g+2])*nzz>r+0.03) continue;
      rot(q,b*4,SLC[i*3],SLC[i*3+1],SLC[i*3+2],0); const pen=r-((p[b3]+O[0]-gp[g])*nx+(p[b3+1]+O[1]-gp[g+1])*ny+(p[b3+2]+O[2]-gp[g+2])*nzz); if(!(pen>0)) continue; down++; gn[SUP[i]]=1; if(i<9||i===10||i===12||i===13||i===16||i===17) touch=1;
      const rx=O[0]-nx*r, ry=O[1]-ny*r, rz=O[2]-nzz*r;
      { const vx=v[b3]+w[b3+1]*rz-w[b3+2]*ry, vy=v[b3+1]+w[b3+2]*rx-w[b3]*rz, vz=v[b3+2]+w[b3]*ry-w[b3+1]*rx; S.vn[i]=vx*nx+vy*ny+vz*nzz; }
      const L=pen/wAt(S,b,nx,ny,nzz,rx,ry,rz); push(S,b,nx*L,ny*L,nzz*L,rx,ry,rz); ln[i]=L; S.cr[i*3]=rx; S.cr[i*3+1]=ry; S.cr[i*3+2]=rz;
      /* where the touching point was before this step: it stays there while the grip can hold it */
      { const q0=-q[b*4], q1=-q[b*4+1], q2=-q[b*4+2], q3=q[b*4+3], tx=2*(q1*rz-q2*ry), ty=2*(q2*rx-q0*rz), tz=2*(q0*ry-q1*rx), lx=rx+q3*tx+q1*tz-q2*ty, ly=ry+q3*ty+q2*tx-q0*tz, lz=rz+q3*tz+q0*ty-q1*tx; rot(pq,b*4,lx,ly,lz,0);
        let dx=p[b3]+rx-pp[b3]-O[0], dy=p[b3+1]+ry-pp[b3+1]-O[1], dz=p[b3+2]+rz-pp[b3+2]-O[2]; const dn=dx*nx+dy*ny+dz*nzz; dx-=dn*nx; dy-=dn*ny; dz-=dn*nzz; const d=Math.sqrt(dx*dx+dy*dy+dz*dz); if(d>1e-8){ dx/=d; dy/=d; dz/=d; const Lt=d/wAt(S,b,dx,dy,dz,rx,ry,rz); if(Lt<L*S.mu*SMU[i]*skim(i,d/H)*1.15) push(S,b,-dx*Lt,-dy*Lt,-dz*Lt,rx,ry,rz); } } }
    /* the speeds that came out of it */
    for(let b=0;b<NB;b++){ const i=b*3, k=b*4; v[i]=(p[i]-pp[i])/H; v[i+1]=(p[i+1]-pp[i+1])/H; v[i+2]=(p[i+2]-pp[i+2])/H; qmul(O,0,q[k],q[k+1],q[k+2],q[k+3],-pq[k],-pq[k+1],-pq[k+2],pq[k+3]); const f=(O[3]<0?-2:2)/H; w[i]=O[0]*f; w[i+1]=O[1]*f; w[i+2]=O[2]*f; }
    /* sliding friction and the little bounce of a hard hit */
    for(let i=0;i<NS;i++){ const L=ln[i]; if(!(L>0)) continue; const b=SBD[i], b3=b*3, g=i*6, nx=gp[g+3], ny=gp[g+4], nzz=gp[g+5], rx=S.cr[i*3], ry=S.cr[i*3+1], rz=S.cr[i*3+2];
      let vx=v[b3]+w[b3+1]*rz-w[b3+2]*ry, vy=v[b3+1]+w[b3+2]*rx-w[b3]*rz, vz=v[b3+2]+w[b3]*ry-w[b3+1]*rx; const vn=vx*nx+vy*ny+vz*nzz; vx-=vn*nx; vy-=vn*ny; vz-=vn*nzz; const vt=Math.sqrt(vx*vx+vy*vy+vz*vz); let ix=0, iy=0, iz=0;
      if(vt>1e-5){ vx/=vt; vy/=vt; vz/=vt; const J=Math.min(S.mu*SMU[i]*skim(i,vt)*L/H,vt/wAt(S,b,vx,vy,vz,rx,ry,rz)); ix-=vx*J; iy-=vy*J; iz-=vz*J; }
      { const v0=S.vn[i], e=v0<-1.2?(i<2?0.22:0.08):0, dv=Math.min(-e*v0,1.4)-vn; if(dv>0||vn>0.0){ const J=dv/wAt(S,b,nx,ny,nzz,rx,ry,rz); ix+=nx*J; iy+=ny*J; iz+=nzz*J; } if(v0<-0.9&&t-S.lastHit[i]>0.12){ S.log.push({t:t,part:BALLS[i][6],i:i,v:-v0,x:p[b3]+rx,z:p[b3+2]+rz}); } if(v0<-0.3) S.lastHit[i]=t; }
      v[b3]+=ix*IMS[b]; v[b3+1]+=iy*IMS[b]; v[b3+2]+=iz*IMS[b]; { const m=b*6, tx=ry*iz-rz*iy, ty=rz*ix-rx*iz, tz=rx*iy-ry*ix; w[b3]+=Iw[m]*tx+Iw[m+1]*ty+Iw[m+2]*tz; w[b3+1]+=Iw[m+1]*tx+Iw[m+3]*ty+Iw[m+4]*tz; w[b3+2]+=Iw[m+2]*tx+Iw[m+4]*ty+Iw[m+5]*tz; } }
    if(down&&S.first<0&&t>K.t0+0.04) for(let i=0;i<NS;i++) if(ln[i]>0&&(i<9||i===10||t>K.t1+0.05)){ S.first=t; break; }   /* (a boot that drags does not count while he is still on the bike) */
  }
  S.t=t0+DT; S.i++; S.touch=touch; for(let b=0;b<NB;b++) gc[b]=gn[b]; for(let j=2;j<NJT;j++) if(gn[JB[j]]) gc[JA[j]]=1;
  /* is he still? */
  let vm=0; for(let b=0;b<NB;b++){ const i=b*3, a=Math.abs(v[i])+Math.abs(v[i+1])+Math.abs(v[i+2]); if(a>vm) vm=a; } S.vm=vm;
  if(hitT>0.3&&vm<0.12&&S.still>0.12) S.calm++; else S.calm=0;
  write(S);
  if(S.calm>=9||S.t>=S.maxT-DT*0.5){ S.done=true; S.rest=S.t; }
}
/* the turn in the air (above). His back's way up u leans d from upright towards the side its foot on the dirt shows; n, level and square to that, is the axis he leans further about (l: how fast his trunk, pelvis and chest, turns about it now). The time until he
   meets the dirt (his middle comes down to 0.55 m over it: his hands or a shoulder are there first); the lean then that the aim asks for: A (acos aimY); so he turns A - d more. (2026-12-28, the owner: "the fall over the handlebars in the whoops is still
   UPSIDE DOWN": never all the way round any more: in the half second of a fall that turn was never finished, he hung head first in the air and came down on his helmet; he stops his turn short of it and meets the dirt with his hands, his chest, a shoulder, then rolls on.)
   The whole body's turn about n is changed by a little of what that asks, and a fast twist about his own length is calmed (a thrown man spreads his arms and legs: he does not spin like a top) */
function aim(S,cx,cy,cz,my){ const E=S.env, p=S.p, w=S.w, q=S.q, m0=MASS[PEL], m1=MASS[CHE], ox=(w[0]*m0+w[3]*m1)/(m0+m1), oy=(w[1]*m0+w[4]*m1)/(m0+m1), oz=(w[2]*m0+w[5]*m1)/(m0+m1);
  E.dirt(cx,cz,S.dd); const h=cy-S.dd[0]-0.55, tr=(my+Math.sqrt(Math.max(0,my*my+2*G*Math.max(0,h))))/G; if(tr<0.10) return;
  rot(q,4,0,1,0,0); const ux=O[0], uy=O[1], uz=O[2], hl=Math.hypot(ux,uz); let nx, nz;
  if(hl>0.2){ nx=uz/hl; nz=-ux/hl; } else { const d=E.kick.dw, k=Math.hypot(d[0],d[2]); if(k<1e-3) return; nx=d[0]/k; nz=d[2]/k; if(nz*ux-nx*uz>0){ nx=-nx; nz=-nz; } }
  const l=ox*nx+oz*nz, d=Math.atan2(hl,uy), A=Math.acos(clamp(E.aimY,-1,1)), ph=A-d;
  const dl=clamp(clamp(ph/tr,-2,7)-l,-14*DT,14*DT), tw=ox*ux+oy*uy+oz*uz, tm=E.twMax!=null?E.twMax:3, dt=clamp(clamp(tw,-tm,tm)-tw,-20*DT,20*DT); S.aimN+=dl;   /* (twMax: a man thrown out over the front stays square to the dirt he dives at, his hands out in front: no twist onto his back on the way down, r3d-crash.js) */
  spin(S,cx,cy,cz,nx*dl+ux*dt,uy*dt,nz*dl+uz*dt); }
/* a turn (ax, ay, az rad/s more) of all of him about his middle */
function spin(S,cx,cy,cz,ax,ay,az){ const p=S.p, v=S.v, w=S.w; for(let b=0;b<NB;b++){ const i=b*3, rx=p[i]-cx, ry=p[i+1]-cy, rz=p[i+2]-cz; v[i]+=ay*rz-az*ry; v[i+1]+=az*rx-ax*rz; v[i+2]+=ax*ry-ay*rx; w[i]+=ax; w[i+1]+=ay; w[i+2]+=az; } }
function fit(T,x,y,z,k,a,b,dirt,d,lo){ for(let e=0;e<2;e++){ const n=k+e*3, h=dirt(T[n],T[n+2],d)+lo-T[n+1]; if(h>0){ T[n+1]+=h; if(!e) T[n+4]+=h*0.5; } }   /* (never under the dirt) */
  for(let e=0;e<2;e++){ const n=k+e*3, l=e?b:a; let dx=T[n]-x, dy=T[n+1]-y, dz=T[n+2]-z; if(!e){ T[k+3]-=T[k]; T[k+4]-=T[k+1]; T[k+5]-=T[k+2]; } const f=l/(Math.sqrt(dx*dx+dy*dy+dz*dz)||1); x+=dx*f; y+=dy*f; z+=dz*f; T[n]=x; T[n+1]=y; T[n+2]=z; if(!e){ T[k+3]+=x; T[k+4]+=y; T[k+5]+=z; } } }
/* the drawn joints of this moment into the table */
function write(S){
  const T=S.tab, o=S.i*NJ, p=S.p, q=S.q, jt=(b,x,y,z,k)=>{ rot(q,b*4,x-COM[b][0],y-COM[b][1],z-COM[b][2],0); T[o+k]=p[b*3]+O[0]; T[o+k+1]=p[b*3+1]+O[1]; T[o+k+2]=p[b*3+2]+O[2]; };
  jt(PEL,0,0,0,0); jt(CHE,0,0,0,7); for(let k=0;k<4;k++){ T[o+3+k]=q[k]; T[o+10+k]=q[4+k]; T[o+14+k]=q[8+k]; }
  for(let s=0;s<2;s++){ const fa=s?FAR:FAL, a=o+18+s*9; jt(fa,0,0,0,18+s*9); jt(fa,0,-DIM.FA,0,21+s*9); { const u=sst(0.02,0.35,S.t), n=8+s*3; let x=S.fr[n]+(0.16-S.fr[n])*u, y=S.fr[n+1]+(-0.987-S.fr[n+1])*u, z=S.fr[n+2]*(1-u); const L=1/(Math.sqrt(x*x+y*y+z*z)||1); rot(q,fa*4,x*L,y*L,z*L,0); T[a+6]=O[0]; T[a+7]=O[1]; T[a+8]=O[2]; }
    const sh=s?SHR:SHL, l=36+s*10; jt(sh,0,0,0,l); jt(sh,0,-DIM.SH,0,l+3); 
    /* (a hard hit pulls the solver's joints a few centimetres apart for a moment: drawn, every limb keeps its own length, from the shoulder and the hip out) */
    { rot(q,4,0-COM[CHE][0],0.23-COM[CHE][1],0.215*(s?1:-1),0); fit(T,p[3]+O[0],p[4]+O[1],p[5]+O[2],a,DIM.UA,DIM.FA,S.env.dirt,S.dd,0.045); rot(q,0,0-COM[PEL][0],-0.03-COM[PEL][1],0.095*(s?1:-1),0); fit(T,p[0]+O[0],p[1]+O[1],p[2]+O[2],o+l,DIM.TH,DIM.SH,S.env.dirt,S.dd,0.060); }
    { const u=sst(0.02,0.40,S.t), n=s*4, F=S.fr, sg=F[n+3]<0?-1:1; let x=F[n]*sg*(1-u), y=F[n+1]*sg*(1-u), z=F[n+2]*sg*(1-u)-0.10*u, w=F[n+3]*sg*(1-u)+0.995*u; const L=1/Math.sqrt(x*x+y*y+z*z+w*w), k=sh*4; qmul(O,4,q[k],q[k+1],q[k+2],q[k+3],x*L,y*L,z*L,w*L); for(let e=0;e<4;e++) T[o+l+6+e]=O[4+e]; } }
}
/* go on with the fall: n ticks more (or until it is over); returns true when it is over */
export function simRun(S,n){ while(n-->0&&!S.done) tick(S); return S.done; }
/* the fall at time t (s) into J (positions straight, turns along the shorter arc) */
export function simAt(S,t,J){
  const f=clamp(t/DT,0,S.i), i=Math.min(Math.max(0,S.i-1),Math.floor(f)), u=S.i?f-i:0, T=S.tab, a=i*NJ, b=Math.min(S.i,i+1)*NJ; return mixJ(T,a,T,b,u,J); }
const QK=[3,10,14,42,52];
export function mixJ(A,a,B,b,u,J){ for(let k=0;k<NJ;k++) J[k]=A[a+k]+(B[b+k]-A[a+k])*u;
  for(let n=0;n<5;n++){ const k=QK[n], s=A[a+k]*B[b+k]+A[a+k+1]*B[b+k+1]+A[a+k+2]*B[b+k+2]+A[a+k+3]*B[b+k+3]<0?-1:1; let x=A[a+k]*(1-u)+B[b+k]*u*s, y=A[a+k+1]*(1-u)+B[b+k+1]*u*s, z=A[a+k+2]*(1-u)+B[b+k+2]*u*s, w=A[a+k+3]*(1-u)+B[b+k+3]*u*s; const l=1/(Math.sqrt(x*x+y*y+z*z+w*w)||1); J[k]=x*l; J[k+1]=y*l; J[k+2]=z*l; J[k+3]=w*l; }
  return J; }

/* ---------------- THE BIKE ----------------
   One rigid body of 104 kg: it falls, bounces, tumbles and slides on its real corners (tyres, grips, pegs, fender tips, shrouds, silencer), and lies as the dirt is under it. Where it goes ALONG the track is the race model's (it has to stop on the model's point: X(t), Z(t) from the caller), so
   that is led by the hand; how it turns, jumps and comes down is its own. What hits the dirt, where and how hard is written down (log): the damage is read from it (r3d-crash.js damageOf). B.run(k) works out k ticks more (the view asks for a few a picture, always ahead of what it shows); B.done: it lies still, B.rest = when; B.shown = the tick up to which it has been seen. */
const BM0=104, BCM=[-0.02,0.50,0], BII=[1/10,1/21,1/23], BSUB=5, BH=DT/BSUB;
/* [x, y, z, radius, grip, name]; the bike's own frame (x forward, y up from the wheels' bottom, z right) */
export const BPTS=[[0.22,1.22,-0.41,0.024,0.8,"grip"],[0.22,1.22,0.41,0.024,0.8,"grip"],[-0.07,0.42,-0.245,0.022,0.7,"peg"],[-0.07,0.42,0.245,0.022,0.7,"peg"],[-0.56,0.965,-0.09,0.03,0.5,"seat"],[-0.56,0.965,0.09,0.03,0.5,"seat"],[-1.00,1.015,0,0.030,0.5,"tail"],[0.94,0.850,0,0.030,0.5,"fender"],[0.42,1.215,-0.08,0.022,0.5,"plate"],[0.42,1.215,0.08,0.022,0.5,"plate"],
  [0.36,0.840,-0.185,0.024,0.5,"shroud"],[0.36,0.840,0.185,0.024,0.5,"shroud"],[0.02,0.470,-0.120,0.030,0.5,"engine"],[0.02,0.470,0.130,0.030,0.5,"engine"],[-0.62,0.780,0.130,0.050,0.5,"silencer"],[0.05,0.345,0,0.022,0.5,"skid"],[0.30,1.205,0,0.030,0.5,"bars"]];
const NBP=BPTS.length, WH=[[0.74,0.34,0.05],[-0.74,0.34,0.055]], NBC=NBP+10, WRX=[1,0,-1,0], WRY=[0,1,0,-1];
/* e = {q: its turn now [x y z w], p: [x, y, z] of its own frame's origin, vy, X(t), Z(t): where it goes, yaw(t): which way it should point, kick: [[t, roll, yaw, pitch (rad/s), up (m/s)], ...], rd: the side it falls to (+1 right), dirt(x, z, o), T: how long it slides} -> {tab: 7 numbers a tick (its origin, its turn), n, rest, log, run, done} */
export function simBike(e){
  const N=Math.ceil(Math.min(6.4,e.T+2.6)/DT)+1, tab=new Float32Array(N*7), q=new Float64Array(8), I=new Float64Array(6), c=new Float64Array(NBC*3), pl=new Float64Array(NBC*6), lam=new Float64Array(NBC), rr=new Float64Array(NBC*3), v0=new Float64Array(NBC), gr=new Float64Array(NBC), last=new Float64Array(NBC).fill(-9), dd=new Float64Array(3), log=[];
  q[0]=e.q[0]; q[1]=e.q[1]; q[2]=e.q[2]; q[3]=e.q[3]; const r3=(k,x,y,z,o)=>rot(q,k,x,y,z,o); r3(0,BCM[0],BCM[1],BCM[2],0); let px=e.p[0]+O[0], py=e.p[1]+O[1], pz=e.p[2]+O[2], vx=(e.X(DT)-e.X(0))/DT, vy=e.vy||0, vz=(e.Z(DT)-e.Z(0))/DT, wx=0, wy=0, wz=0, ki=0, calm=0, n=0, inv=0, lay=0, nX=0, nY=1, nZ=0;   /* (lay: the side it lies on: a bike that has been down never stands up again by itself) */
  const iner=()=>{ const x=q[0], y=q[1], z=q[2], w=q[3], a=BII[0], b=BII[1], d=BII[2], xx=1-2*(y*y+z*z), xy=2*(x*y-w*z), xz=2*(x*z+w*y), yx=2*(x*y+w*z), yy=1-2*(x*x+z*z), yz=2*(y*z-w*x), zx=2*(x*z-w*y), zy=2*(y*z+w*x), zz=1-2*(x*x+y*y);
    I[0]=xx*xx*a+xy*xy*b+xz*xz*d; I[1]=xx*yx*a+xy*yy*b+xz*yz*d; I[2]=xx*zx*a+xy*zy*b+xz*zz*d; I[3]=yx*yx*a+yy*yy*b+yz*yz*d; I[4]=yx*zx*a+yy*zy*b+yz*zz*d; I[5]=zx*zx*a+zy*zy*b+zz*zz*d; }, spinTo=(tx,ty,tz)=>{ const ax=(I[0]*tx+I[1]*ty+I[2]*tz)*0.5, ay=(I[1]*tx+I[3]*ty+I[4]*tz)*0.5, az=(I[2]*tx+I[4]*ty+I[5]*tz)*0.5, x=q[0], y=q[1], z=q[2], w=q[3], a=x+ax*w+ay*z-az*y, b=y-ax*z+ay*w+az*x, d=z+ax*y-ay*x+az*w, f=w-ax*x-ay*y-az*z, l=1/Math.sqrt(a*a+b*b+d*d+f*f); q[0]=a*l; q[1]=b*l; q[2]=d*l; q[3]=f*l; },
    wIn=(nx,ny,nzz,rx,ry,rz)=>{ const a=ry*nzz-rz*ny, b=rz*nx-rx*nzz, d=rx*ny-ry*nx; return 1/BM0+a*(I[0]*a+I[1]*b+I[2]*d)+b*(I[1]*a+I[3]*b+I[4]*d)+d*(I[2]*a+I[4]*b+I[5]*d); };
  /* the points that can touch now: the fixed ones, then for each wheel four points of its rim and the one that is lowest */
  const pts=()=>{ for(let i=0;i<NBP;i++){ const b=BPTS[i]; r3(0,b[0]-BCM[0],b[1]-BCM[1],b[2]-BCM[2],0); c[i*3]=px+O[0]; c[i*3+1]=py+O[1]; c[i*3+2]=pz+O[2]; } r3(0,0,0,1,6); const ax=O[6], ay=O[7], az=O[8]; let k=NBP; for(let w=0;w<2;w++){ const W=WH[w], R=0.34-W[2]; for(let j=0;j<4;j++,k++){ r3(0,W[0]+WRX[j]*R-BCM[0],W[1]+WRY[j]*R-BCM[1],0,0); c[k*3]=px+O[0]; c[k*3+1]=py+O[1]; c[k*3+2]=pz+O[2]; } r3(0,W[0]-BCM[0],W[1]-BCM[1],0,0); const an=ax*nX+ay*nY+az*nZ; let dx=ax*an-nX, dy=ay*an-nY, dz=az*an-nZ;   /* (lowest against the dirt's own slope there) */ const l=Math.sqrt(dx*dx+dy*dy+dz*dz); if(l<0.05){ dx=-nX; dy=-nY; dz=-nZ; } else { dx/=l; dy/=l; dz/=l; } const f=l<0.05?0:R; c[k*3]=px+O[0]+dx*f; c[k*3+1]=py+O[1]+dy*f; c[k*3+2]=pz+O[2]+dz*f; k++; } };
  const rad=i=>i<NBP?BPTS[i][3]:i<NBP+5?WH[0][2]:WH[1][2];
  const put=()=>{ const o=n*7; r3(0,BCM[0],BCM[1],BCM[2],0); tab[o]=px-O[0]; tab[o+1]=py-O[1]; tab[o+2]=pz-O[2]; for(let k=0;k<4;k++) tab[o+3+k]=q[k]; n++; };
  put(); let i=1; const B={tab:tab,n:1,rest:1e9,log:log,done:false,shown:0,run:null};
  const tick=()=>{
    const t=(i-1)*DT; pts(); for(let k=0;k<NBC;k++){ const x=c[k*3]+vx*DT*0.5, z=c[k*3+2]+vz*DT*0.5, g=k*6; if(i>1&&c[k*3+1]-pl[g+1]>1.2&&Math.abs(x-pl[g])+Math.abs(z-pl[g+2])<1) continue; e.dirt(x,z,dd); const l=1/Math.sqrt(1+dd[1]*dd[1]+dd[2]*dd[2]); pl[g]=x; pl[g+1]=dd[0]; pl[g+2]=z; pl[g+3]=-dd[1]*l; pl[g+4]=l; pl[g+5]=-dd[2]*l; }
    while(ki<e.kick.length&&t>=e.kick[ki][0]-1e-6){ const k=e.kick[ki++]; r3(0,k[1],0,k[3],0); wx+=O[0]; wy+=k[2]; wz+=O[2]+0; vy+=k[4]; wy+=O[1]; }
    /* led along the track: towards the place and the speed the model gives it; its heading towards the kind's own; over onto its side when it hangs upright or on its bars */
    r3(0,1,0,0,0); const hd=Math.atan2(-O[2],O[0]), fy=Math.hypot(O[0],O[2]); const fx0=O[0]*0.5, fz0=O[2]*0.5; r3(0,0,1,0,3); r3(0,0,0,1,6);
    /* (up: 1 upright, 0 on its side, -1 on its bars; side > 0: leaning to the right: both against the dirt under it: on a berm's face it lies along the face) */
    e.dirt(px+fx0,pz+fz0,dd); let gx=dd[1], gz=dd[2]; e.dirt(px-fx0,pz-fz0,dd); gx=(gx+dd[1])*0.5; gz=(gz+dd[2])*0.5; const gl=1/Math.sqrt(1+gx*gx+gz*gz); nX=-gx*gl; nY=gl; nZ=-gz*gl; const up=(O[4]-O[3]*gx-O[5]*gz)*gl, side=-(O[7]-O[6]*gx-O[8]*gz)*gl;
    const sl=t<e.T?1:0, sp=Math.hypot(vx,vz), dy=(()=>{ let a=e.yaw(t)-hd; a-=2*PI*Math.round(a/(2*PI)); return a; })(), late=sst(e.T-0.3,e.T+0.6,t), endT=Math.abs(up)<0.8?sst(N*DT-1.0,N*DT-0.2,t):0; let touch=0; if(t>0.15&&Math.abs(up)<0.35) lay=side>=0?1:-1;
    for(let s=0;s<BSUB;s++){ const ts=t+s*BH; iner(); const X=e.X(ts), Z=e.Z(ts), VX=(e.X(ts+0.01)-X)/0.01, VZ=(e.Z(ts+0.01)-Z)/0.01; r3(0,BCM[0],BCM[1],BCM[2],0); const ox=px-O[0]*0.6, oz=pz-O[2]*0.6;   /* (the point that is led: between its middle and the wheels' line, so that it can roll over) */
      vx+=(26*(X-ox)+11*(VX-vx))*BH; vz+=(26*(Z-oz)+11*(VZ-vz))*BH; vy-=G*BH; if(fy>0.4) wy+=(9*dy-2.4*wy)*BH*(0.35+0.65*sst(0.15,0.7,t));
      if(ts>e.over){ const a=(up>0.30?((lay?20:6.5)+20*late)*sst(0.30,0.60,up):up<-0.25?-(12+75*late)*sst(0.25,0.55,-up):0); if(a!==0){ if(up>0) inv=0; else if(!inv) inv=side>=0?-1:1; const w=(up>0?lay||e.rd:inv)*Math.abs(a)*BH;   /* (from its bars it goes on over the side it began with: it never rocks there) */ r3(0,1,0,0,9); wx+=O[9]*w; wy+=O[10]*w; wz+=O[11]*w; } }
      const dg=Math.exp(-BH*(0.15+(touch?2.2:0)+6*late*(1-sl)+10*endT)); wx*=dg; wy*=dg; wz*=dg; { const wl=Math.hypot(wx,wy,wz); if(wl>14){ const f=14/wl; wx*=f; wy*=f; wz*=f; } } if(!sl){ const f=Math.exp(-BH*(1+4*late)); vx*=f; vz*=f; }
      const p0x=px, p0y=py, p0z=pz; q[4]=q[0]; q[5]=q[1]; q[6]=q[2]; q[7]=q[3]; px+=vx*BH; py+=vy*BH; pz+=vz*BH; { const ax=wx*BH*0.5, ay=wy*BH*0.5, az=wz*BH*0.5, x=q[0], y=q[1], z=q[2], w=q[3], a=x+ax*w+ay*z-az*y, b=y-ax*z+ay*w+az*x, d=z+ax*y-ay*x+az*w, f=w-ax*x-ay*y-az*z, l=1/Math.sqrt(a*a+b*b+d*d+f*f); q[0]=a*l; q[1]=b*l; q[2]=d*l; q[3]=f*l; }
      pts(); for(let k=0;k<NBC;k++){ const g=k*6, r=rad(k), nx=pl[g+3], ny=pl[g+4], nzz=pl[g+5]; lam[k]=0; const pen=r-((c[k*3]-pl[g])*nx+(c[k*3+1]-pl[g+1])*ny+(c[k*3+2]-pl[g+2])*nzz); if(!(pen>0)) continue; const rx=c[k*3]-px-nx*r, ry=c[k*3+1]-py-ny*r, rz=c[k*3+2]-pz-nzz*r; v0[k]=(vx+wy*rz-wz*ry)*nx+(vy+wz*rx-wx*rz)*ny+(vz+wx*ry-wy*rx)*nzz; const L=pen/wIn(nx,ny,nzz,rx,ry,rz)*0.7; px+=nx*L/BM0; py+=ny*L/BM0; pz+=nzz*L/BM0; spinTo((ry*nzz-rz*ny)*L,(rz*nx-rx*nzz)*L,(rx*ny-ry*nx)*L); lam[k]=L; rr[k*3]=rx; rr[k*3+1]=ry; rr[k*3+2]=rz; touch=1; }
      vx=(px-p0x)/BH; vy=(py-p0y)/BH; vz=(pz-p0z)/BH; { qmul(O,0,q[0],q[1],q[2],q[3],-q[4],-q[5],-q[6],q[7]); const f=(O[3]<0?-2:2)/BH; wx=O[0]*f; wy=O[1]*f; wz=O[2]*f; }
      r3(0,0,0,1,6); const zx=O[6], zy=O[7], zz=O[8]; for(let k=0;k<NBC;k++){ const L=lam[k]; if(!(L>0)) continue; const g=k*6, nx=pl[g+3], ny=pl[g+4], nzz=pl[g+5], rx=rr[k*3], ry=rr[k*3+1], rz=rr[k*3+2]; let ax=vx+wy*rz-wz*ry, ay=vy+wz*rx-wx*rz, az=vz+wx*ry-wy*rx; const vn=ax*nx+ay*ny+az*nzz; let jx=0, jy=0, jz=0; const b0=v0[k];
        { const want=(b0<-1.0?Math.min(1.6,(k<NBP?0.16:0.30)*-b0):0), dv=want-vn; if(dv>0||vn>0){ const J=dv/wIn(nx,ny,nzz,rx,ry,rz); jx+=nx*J; jy+=ny*J; jz+=nzz*J; } if(b0<-0.8&&ts-last[k]>0.12) log.push({t:ts,part:k<NBP?BPTS[k][5]:k<NBP+5?"front wheel":"rear wheel",i:k,v:-b0}); if(b0<-0.3) last[k]=ts; }
        ax-=vn*nx; ay-=vn*ny; az-=vn*nzz; let m=k<NBP?BPTS[k][4]:0.75; if(k>=NBP){ /* a tyre rolls: only its side holds */ let fx=zy*nzz-zz*ny, fyy=zz*nx-zx*nzz, fz=zx*ny-zy*nx; const l=Math.sqrt(fx*fx+fyy*fyy+fz*fz); if(l>0.35){ fx/=l; fyy/=l; fz/=l; const a=(ax*fx+ay*fyy+az*fz)*0.94; ax-=a*fx; ay-=a*fyy; az-=a*fz; } if(ts<0.7) m*=e.slip; }
        const vt=Math.sqrt(ax*ax+ay*ay+az*az); if(vt>1e-4){ ax/=vt; ay/=vt; az/=vt; const J=Math.min(m*L/BH*0.7,vt/wIn(ax,ay,az,rx,ry,rz)); jx-=ax*J; jy-=ay*J; jz-=az*J; }
        vx+=jx/BM0; vy+=jy/BM0; vz+=jz/BM0; const tx=ry*jz-rz*jy, ty=rz*jx-rx*jz, tz=rx*jy-ry*jx; wx+=I[0]*tx+I[1]*ty+I[2]*tz; wy+=I[1]*tx+I[3]*ty+I[4]*tz; wz+=I[2]*tx+I[4]*ty+I[5]*tz; }
    }
    put(); const m=Math.abs(vx)+Math.abs(vy)+Math.abs(vz)+(Math.abs(wx)+Math.abs(wy)+Math.abs(wz))*0.4; if(t>e.T&&m<0.12&&Math.abs(up)<0.75) calm++; else calm=0; };
  /* it stops exactly on the model's place: what is missing (a hand's width) is spread over the way it has not been seen on yet */
  const finish=()=>{ B.done=true; B.rest=(n-1)*DT; const o=(n-1)*7, j0=Math.min(n-1,Math.max(0,B.shown|0)), x0=tab[j0*7], ex=e.X(99)-tab[o], ez=e.Z(99)-tab[o+2], total=Math.max(0.1,tab[o]-x0); for(let j=j0;j<n;j++){ const s=j===n-1?1:clamp((tab[j*7]-x0)/total,0,1), w=s*s*(3-2*s); tab[j*7]+=ex*w; tab[j*7+2]+=ez*w; } };
  B.run=k=>{ while(k-->0&&!B.done){ tick(); i++; if(calm>5||i>=N) finish(); } B.n=n; return B.done; };
  return B;
}
/* a piece that comes off the bike (its number plate, the end of its rear fender): it is thrown, tumbles through the air, bounces, and slides to rest flat on the dirt. e = {p, v (m/s), w (rad/s), q (its turn, x y z w), dirt(x, z, o), r (how far its middle lies over the dirt), face (its front has to
   end on top: it turns over once more)} -> the same table as the bike's {tab, n, rest} */
export function simBit(e){
  const N=300, tab=new Float32Array(N*7), d=new Float64Array(3), q=new Float64Array(4); q.set(e.q); let px=e.p[0], py=e.p[1], pz=e.p[2], vx=e.v[0], vy=e.v[1], vz=e.v[2], wx=e.w[0], wy=e.w[1], wz=e.w[2], n=0, low=0, flip=0, calm=0;
  const turn=(ax,ay,az)=>{ const w=Math.sqrt(ax*ax+ay*ay+az*az); if(w<1e-6) return; const s=Math.sin(w*DT*0.5)/w, c=Math.cos(w*DT*0.5), a=ax*s, b=ay*s, g=az*s, x=q[0], y=q[1], z=q[2], u=q[3]; q[0]=c*x+a*u+b*z-g*y; q[1]=c*y-a*z+b*u+g*x; q[2]=c*z+a*y-b*x+g*u; q[3]=c*u-a*x-b*y-g*z; const l=1/Math.sqrt(q[0]*q[0]+q[1]*q[1]+q[2]*q[2]+q[3]*q[3]); for(let k=0;k<4;k++) q[k]*=l; }, put=()=>{ const o=n*7; tab[o]=px; tab[o+1]=py; tab[o+2]=pz; for(let k=0;k<4;k++) tab[o+3+k]=q[k]; n++; };
  put(); while(n<N&&calm<4){
    vy-=G*DT; const k=Math.exp(-DT*(0.25+0.05*Math.sqrt(vx*vx+vy*vy+vz*vz))); vx*=k; vy*=k; vz*=k; px+=vx*DT; py+=vy*DT; pz+=vz*DT; if(!low) turn(wx,wy,wz);
    e.dirt(px,pz,d); const l=1/Math.sqrt(1+d[1]*d[1]+d[2]*d[2]), nx=-d[1]*l, nz=-d[2]*l;
    if((py-d[0])*l<e.r){ py=d[0]+e.r/l; const vn=vx*nx+vy*l+vz*nz; if(vn<0){ const hard=vn<-1.3, b=hard?1.32:1, f=hard?0.70:1; vx=(vx-b*vn*nx)*f; vy=(vy-b*vn*l)*(hard?1:f); vz=(vz-b*vn*nz)*f;
        if(hard){ const a=wx; wx=-wz*0.6; wz=a*0.6; wy*=0.5; }
        else if(!low){ rot(q,0,0,0,1,0); if(O[1]<0&&e.face&&!flip){ flip=1; vy+=1.5; const h=Math.atan2(wz,wx), w=PI*G/3; wx=Math.cos(h)*w; wz=Math.sin(h)*w; wy=0; } else low=1; } }
      if(low){ const sp=Math.sqrt(vx*vx+vz*vz), f=sp>0.12?1-Math.min(1,6.5*DT/sp):0; vx*=f; vz*=f; rot(q,0,0,0,1,0); const s=O[0]*nx+O[1]*l+O[2]*nz<0?-1:1, a=O[0]*s, b=O[1]*s, g=O[2]*s, cx=b*nz-g*l, cy=g*nx-a*nz, cz=a*l-b*nx, sn=Math.sqrt(cx*cx+cy*cy+cz*cz), an=Math.atan2(sn,a*nx+b*l+g*nz); if(an>0.004&&sn>1e-6){ const w=an*(1-Math.exp(-15*DT))/DT/sn; turn(cx*w,cy*w,cz*w); } if(sp<0.12&&an<0.03) calm++; } }
    put(); }
  return {tab:tab,n:n,rest:(n-1)*DT};
}
export function bikeTab(B,t,o){ const f=clamp(t/DT,0,B.n-1), i=Math.min(Math.max(0,B.n-2),Math.floor(f)), u=B.n>1?f-i:0, T=B.tab, a=i*7, b=Math.min(B.n-1,i+1)*7; for(let k=0;k<3;k++) o[k]=T[a+k]+(T[b+k]-T[a+k])*u; const s=T[a+3]*T[b+3]+T[a+4]*T[b+4]+T[a+5]*T[b+5]+T[a+6]*T[b+6]<0?-1:1; let l=0; for(let k=3;k<7;k++){ o[k]=T[a+k]*(1-u)+T[b+k]*u*s; l+=o[k]*o[k]; } l=1/(Math.sqrt(l)||1); for(let k=3;k<7;k++) o[k]*=l; return o; }
