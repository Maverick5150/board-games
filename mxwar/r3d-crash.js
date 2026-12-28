/* MOTOCROSS WAR 3D — THE CRASH KINDS (fix46d, the CEO: "there needs to be variations for when a rider crashes"). Pure functions, no THREE, no DOM: the solo page and the Party TV
   both draw their crashes from this one file (race3d.js crashPose), and the tests and the 500-race statistic load it in node.
   What it decides (never the engine's numbers: the hold, the place and the time of a crash stay the time model's; only HOW the fall is drawn):
   - choose(f): the KIND of the fall, from facts the view has (where on the track: whoops / a jump's landing / a corner / the braking zone before one / a straight; the speed;
     the severity = how much the lost war cost (the card gap: "a worse card falls harder", read back from the hold's length); who is round him (a collision); the first-turn bunch),
     with a deterministic tie-break from stable ids (race key, seat, lap): the same crash looks the same on a second TV and in a replay. Never Math.random.
       lowside  a corner: the bike goes out from under him; rider and bike slide to the outside of the berm
       highside a fast corner: the rear steps out and flings him over the top
       bars     braking into a corner / a straight: over the bars, one flip, onto his back
       case     a jump's landing: cased it, the bike cartwheels, he is thrown ahead and tumbles
       whoops   in the whoops: the bike pitches into the next bump, he face-plants and slides
       tangle   a collision in the pack / the first turn: clipped from the side, spun round and flung
       tip      a slow drop in a rut or a hairpin (mild remount crashes)
   - build(): the fall as a table (the rider: a small rigid-body integration with ground contact, so a flip lands and rolls and settles by itself) + closed forms for the bike;
     layout(): the whole sequence on the hold's clock (fall, lie, get up, walk, check the bike, lift it, mount), however long the hold is; sample(): one instant of it.
   Number 8 (the CEO: "Each crash must have real body physics"; "If its a small normal fall most of the time riders will get up using real life body physics and get back on the bike"): the rider is a falling body now (crashsim.js: eleven parts with a person's joints, from
   the pose and the speed he is drawn with; the kind says how he is thrown), and what follows starts from exactly how he lies: r3d-getup.js (rolls over, hands down, a knee under him, up through the legs, walks, lifts the bike). Both hand over the drawn joints J
   (crashsim.js) that r3d-rider-pose.js poseJoints() draws. Bike frame: +X forward, +Y up, +Z right, order YZX. */
import {newSim,simStart,simRun,simAt,simBike,simBit,bikeTab,BPTS,NJ,mixJ} from "./crashsim.js";
import {planRise,riseAt,lieAt,planWalk,walkAt,endStance,planLift,liftOf,liftAt,keepAbove} from "./r3d-getup.js";
import {slideZ} from "./r3d-pilelay.js";   /* N2: a slide whose place is laid out */
const PI=Math.PI, TAU=2*PI, G=9.8;
const clamp=(x,a,b)=>x<a?a:x>b?b:x, sst=(a,b,x)=>{ const t=clamp((x-a)/(b-a),0,1); return t*t*(3-2*t); }, lerp=(a,b,t)=>a+(b-a)*t;
export const KINDS=["lowside","highside","bars","case","whoops","tangle","tip","slam"];   /* (slam, brief 98: over-jumped, down flat and hard: the bike bottoms, bucks and throws him over the front. Only a fall with that reason: choose() never picks it) */
export const NAMES={lowside:"lowside",highside:"highside",bars:"over the bars",case:"case on a jump",whoops:"whoops crash",tangle:"collision",tip:"tip-over",slam:"flat landing"};
/* brief 98: THE FALL THAT FITS THE REASON (causes.js; the model's: race.js whyFall). why = the reason, sev 0..1, v (m/s), h = a stable number 0..1 */
export function kindOf(why,sev,v,h){
  switch(why){
    case "over": return "slam";
    case "short": return "case";
    case "nose": return "bars";
    case "crook": return "highside";
    case "whoops": return "whoops";
    case "swap": return h<0.55||sev>0.6?"highside":"whoops";
    case "rut": return v<9&&sev<0.45?"tip":h<0.25?"lowside":"bars";   /* (the front wheel stops in it and he goes on: mostly over the bars; the front washing out is what "too fast" looks like) */
    case "hot": return sev>0.62||h<0.22?"highside":"lowside";
    case "pile": return v>6.5?"bars":"tip";   /* (his front wheel against a bike that lies there: r3d-pile.js) */
    case "contact": return "tangle"; }
  return null; }

/* a stable number in [0,1) from the race, the seat and the lap (FNV-1a): the same crash on every screen */
export function hash01(key,seat,lap,salt){
  let h=2166136261>>>0; const s=String(key||"")+"|"+(seat|0)+"|"+(lap|0)+"|"+(salt||0);
  for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619)>>>0; }
  h^=h>>>13; h=Math.imul(h,0x5bd1e995)>>>0; h^=h>>>15; return (h>>>0)/4294967296;
}
/* how hard the fall: 0 (a soft drop: a won-by-a-point war) .. 1 (the worst card gap), read back from the model's hold: hold = C * p * sqrt(E) * (CG0 + CG1 * dv / 12).
   holdMs: the hold, tm: the time model's race (tm.P, tm.p, tm.E); null when unknown */
export function sevFromHold(holdMs,tm){
  try{ const P=tm.P, base=P.C*tm.p*Math.sqrt(tm.E), x=(holdMs/1000)/base; if(!isFinite(x)||!(base>0)) return null; return clamp((x-P.CG0)/P.CG1,0,1); }catch(e){ return null; }
}

/* ---------------- where on the track: the facts of the spot (Course = MX.Course, C = the built course, s = the loop position where he goes down) ---------------- */
export function terrain(Course,C,s,tmp){
  const o=tmp||{}, f={whoops:false,jump:false,jumpPast:-1,big:false,rhythm:false,corner:false,tight:false,kc:0,brake:false,tag:"",sand:false};
  const feats=C.feats||[];
  for(let q=0;q<feats.length;q++){ const ft=feats[q], d=Course.wrap(C,s-(ft.from-4)), len=(ft.to-ft.from)+4;
    if(ft.k==="whoops"&&d<len+2) f.whoops=true;
    else if(ft.k==="rhythm"&&d<len+22){ f.jump=true; f.rhythm=true; f.jumpPast=Math.max(0,d-4-(ft.to-ft.from)); f.big=f.big||!!ft.combo; }
    else if((ft.k==="jump"||ft.k==="step")&&d<len+26){ f.jump=true; f.jumpPast=Math.max(0,d-4-(ft.to-ft.from)); f.big=f.big||!!ft.big||(ft.h||0)>2.6; }
    else if(ft.k==="sand"&&d<len) f.sand=true; }
  let kc=0, kb=0;
  for(const ds of [-6,0,6,12,18]){ const k=Course.frame(C,s+ds,o).k||0; if(Math.abs(k)>Math.abs(kc)) kc=k; }
  const k0=Math.abs(Course.frame(C,s,o).k||0); f.tag=Course.frame(C,s,o).tag||"";
  for(const ds of [10,16,22,30,38,46]){ const k=Course.frame(C,s+ds,o).k||0; if(Math.abs(k)>Math.abs(kb)) kb=k; }
  f.kc=kc; f.corner=Math.abs(kc)>=1/46; f.tight=Math.abs(kc)>=1/17; f.brake=!f.corner&&k0<1/90&&Math.abs(kb)>=1/30;
  return f;
}

/* ---------------- the choice ----------------
   f = {out: a crash out, sev 0..1, v: his riding speed (m/s), terr: terrain(), pack: riders within reach (count), first: the first-turn bunch, h: hash01 in [0,1)} */
export function choose(f){
  const T=f.terr||{}, sev=clamp(f.sev==null?0.4:f.sev,0,1), v=f.v||10, fast=clamp((v-7)/9,0,1), w={lowside:0,highside:0,bars:0,case:0,whoops:0,tangle:0,tip:0,slam:0};
  if(T.whoops){ w.whoops+=6; w.bars+=0.7; }
  if(T.jump){ w.case+=(T.rhythm?3.2:4.2)*(0.55+0.6*fast)*(T.jumpPast<14?1:0.55); w.bars+=1.6; w.whoops+=T.rhythm?0.4:0; }
  if(T.corner&&!T.whoops){ const c=T.tight?1.25:1; w.lowside+=3.4*c*(1.2-sev); w.highside+=2.7*c*(0.25+sev)*(0.45+0.7*fast); w.tip+=(T.tight||v<8.5)&&sev<0.4?3.2*(1-sev*2):0.3; w.bars+=T.jump?0:0.5; }
  if(T.brake&&!T.whoops&&!T.jump){ w.bars+=3.4*(0.4+0.8*fast); w.lowside+=0.9; w.tip+=0.5*(1-sev); }
  if(!T.corner&&!T.brake&&!T.whoops&&!T.jump){ w.bars+=2.1*(0.4+0.8*fast); w.lowside+=1.3; w.tip+=1.8*(1-sev)*(1.2-fast); w.highside+=0.4*sev; w.case+=0.3; }
  if(T.sand){ w.tip+=1.5; w.lowside+=0.6; }
  const n=f.pack|0; if(n>=1) w.tangle+=f.first?7+2*Math.min(n,4):(n>=3?4.5+n:1.0+1.7*n);
  if(f.first){ w.tangle+=3; w.lowside*=0.3; w.highside*=0.2; w.case*=0.2; w.whoops*=0.4; w.tip*=0.5; }
  if(f.out){ w.tip*=0.12; w.highside*=1.5; w.case*=1.4; w.bars*=1.25; w.tangle*=0.9; }
  let tot=0; for(const k of KINDS) tot+=w[k];
  if(!(tot>0)) return "bars";
  let x=clamp(f.h==null?0.5:f.h,0,0.999999)*tot;
  for(const k of KINDS){ if(x<w[k]) return k; x-=w[k]; }
  return "bars";
}

/* fix12 (brief 54, crashes that look real): the bike's slide is a braking run from the rider's real speed v0 (m/s, up to 18) at a deceleration a (m/s^2, 2.6..9.5; 7.5 = the old script):
   it lasts ts = v0 / a and covers v0^2 / (2 a), and drifts sideways at 0.9 m/s up to lm (1.6 m, up to 2.4 m for a long slide: a fallen pair never blocks the whole width). The view picks a so the bike stops ON the model's crash point. */
export const A_DEF=7.5, V_MAX=18;
export function slideInfo(v0,a){ const v=clamp(v0||6,3,V_MAX), aa=clamp(a||A_DEF,2.6,9.5), ts=v/aa, end=v*v/(2*aa); return {v0:v,a:aa,ts:ts,end:end,lm:clamp(1.6+0.025*Math.max(0,end-7),1.6,2.4)}; }
/* ---------------- the fall of each kind: the launch of the rider and the shape of the bike's fall ----------------
   o = {v0 (the crash script's slide speed, m/s), side (+1 right / -1 left: the way the bike goes), k (the corner's curvature, signed), nb (the neighbour's side, collision), sev, out, h} */
const SPEC={   /* v: [ahead (share of his speed more or less), up (m/s), to the side (share of his speed)], w: [roll about the way he goes (away from the bike's side +), turn, pitch (- = head over)] rad/s: what the fall gives him; t: from when to when it is given (s); let: when the hand on the inside, on the outside and
     the boots let go; d: where he comes to rest past the bike's end (m: along, across: away from the bike's side) */
  lowside:{v:[-0.06,0.3,0.27],w:[2.0,0.3,0.6],t:[0.02,0.24],let:[0.12,0.28,0.08],d:[-1.5,1.7]},
  highside:{v:[-0.03,4.3,0.22],w:[5.2,0.5,-1.6],t:[0.18,0.32],let:[0.23,0.28,0.17],d:[2.8,2.2]},
  bars:{v:[0,2.3,0.05],w:[0.4,0,-6.6],t:[0.03,0.21],let:[0.04,0.07,0.03],d:[3.0,0.9]},   /* (2026-12-27: the front wheel digs in, DIG: the bars are torn out of his hands at once; held, they pulled him upright beside the bike) */
  case:{v:[-0.02,3.3,0.12],w:[2.4,0.6,-5.0],t:[0.02,0.17],let:[0.15,0.25,0.08],d:[4.4,1.4]},
  whoops:{v:[-0.03,1.9,0.06],w:[0.4,0,-6.0],t:[0.02,0.19],let:[0.05,0.09,0.04],d:[2.2,0.8]},
  tangle:{v:[-0.08,1.8,0.32],w:[2.6,3.0,-2.0],t:[0,0.15],let:[0.10,0.24,0.10],d:[2.0,1.9]},
  tip:{v:[-0.10,0.55,0.30],w:[1.5,0,-0.2],t:[0.04,0.40],let:[0.36,0.62,0.22],d:[-0.9,1.5]},
  slam:{v:[-0.02,2.6,0.08],w:[1.0,0.3,-5.6],t:[0.11,0.28],let:[0.26,0.35,0.14],d:[3.6,1.3]}
};
const AIM={highside:[86,12,0.9],bars:[94,10,0.9],case:[97,14,0.9],whoops:[90,8,0.9],slam:[100,14,0.9],tangle:[90,12,0.9]};   /* (build: how far his back is turned from upright as a thrown man meets the dirt, degrees: 90 = flat, more = head lower than his hips; 2026-12-28: over the bars and in the whoops he comes down flatter, on his hands and chest, not on his helmet) */
/* the rider as he sits, for a fall nobody saw begin (a race picked up in the middle of it) and for the tests: the drawn joints J in the bike's frame */
const SEAT=[-0.22,1.105,0,0.002,0,-0.123,0.992,-0.113,1.339,0.002,0.006,0.001,-0.426,0.905,0.004,-0.001,-0.01,1,-0.039,1.427,-0.464,0.163,1.265,-0.387,0.764,-0.606,0.221,-0.036,1.425,0.475,0.16,1.261,0.389,0.801,-0.546,-0.247,0.137,0.879,-0.207,-0.165,0.545,-0.21,-0.003,0.06,-0.042,0.997,0.137,0.878,0.207,-0.165,0.545,0.21,0.003,-0.06,-0.042,0.997];
/* number 8: THE BIKE'S FALL is a rigid body's (crashsim.js simBike): these are the pushes the kind of fall gives it: [when (s), a roll towards the side it falls to, a turn towards the side it slides to, a pitch (- = nose down) in rad/s, up (m/s)], how much its tyres hold sideways in the first moments
   (slip), and which way it points in the end (yaw, rad towards the side) */
const BFALL={
  lowside:{k:[[0,2.4,0.9,0,0]],slip:0.12,yaw:0.55,over:0.10},
  highside:{k:[[0.03,-1.2,2.2,0,0.3],[0.24,4.6,0,0.6,1.5]],slip:0.7,yaw:0.7,over:0.35},
  bars:{k:[[0.02,0.2,0.3,-3.8,0.8],[0.50,1.6,0.3,0,0]],slip:0.6,yaw:0.5,over:0.62},
  case:{k:[[0,0.8,0.8,-2.6,1.2],[0.24,0,0,-3.4,0.3]],slip:0.6,yaw:0.6,over:0.95},
  whoops:{k:[[0,0.3,0.6,-3.6,0.8],[0.46,1.7,0.6,0,0]],slip:0.6,yaw:0.9,over:0.55},
  tangle:{k:[[0,2.8,2.6,-0.4,0.7]],slip:0.5,yaw:1.1,over:0.20},
  tip:{k:[[0.04,1.2,0.3,0,0]],slip:0.7,yaw:0.3,over:0.05},
  slam:{k:[[0.06,0.4,0.5,-2.2,1.2],[0.28,0,0,-2.4,0.8],[0.52,1.6,0.5,0,0]],slip:0.7,yaw:0.8,over:0.62} };   /* (over: from when it is helped onto its side if it still hangs upright or on its bars) */
/* (2026-12-28, the owner: "UPSIDE DOWN ... hangs head first in the air"): a bike that goes over its front wheel while he still stands on it turns slower than it did (pitch 5.2 .. 5.4 rad/s and 1.5 m/s up: its seat and its bars came up into his
   seat and his knees and threw his legs over his head); the cased and the flat-landed bike buck first and cartwheel only when he is off it (its first push 8.4 rad/s and 3.8 m/s up was his catapult). He still goes over the front, it still goes over its nose */
/* (2026-12-27) THE FRONT WHEEL DIGS IN: over the bars and in the whoops it stops short in the dirt and the bike goes over it while he goes on, over the bars: [m it loses on its slide in the first s, those s] at 13 m/s;
   given back over the rest of the slide, so it still comes to rest where the model puts it */
const DIG={bars:[1.15,0.30],whoops:[0.85,0.28]};
const _t9=new Float64Array(9);
/* the lean (+ right) and the heading (rotation.y) of a turn */
const axY=(q,k)=>1-2*(q[k]*q[k]+q[k+2]*q[k+2]), axZy=(q,k)=>2*(q[k+1]*q[k+2]-q[k+3]*q[k]);
export const rollOf=(q,k)=>Math.atan2(-axZy(q,k),axY(q,k)), yawOf=(q,k)=>Math.atan2(-2*(q[k]*q[k+2]-q[k+3]*q[k+1]),1-2*(q[k+1]*q[k+1]+q[k+2]*q[k+2]));
/* set down on the dirt with the turn q at (x, z): how high its own origin is then (its lowest corner touches, on a slope too) */
export const DOWN=BPTS.map(b=>[b[0],b[1],b[2],b[3]]).concat((()=>{ const a=[]; for(const [hx,r] of [[0.74,0.05],[-0.74,0.055]]) for(let j=0;j<8;j++) a.push([hx+(0.34-r)*Math.cos(j*PI/4),0.34+(0.34-r)*Math.sin(j*PI/4),0,r]); return a; })());
function setDown(P,q,k,x,z){ const a=q[k], b=q[k+1], c=q[k+2], w=q[k+3]; let m=-1e9; for(let i=0;i<DOWN.length;i++){ const d=DOWN[i], tx=2*(b*d[2]-c*d[1]), ty=2*(c*d[0]-a*d[2]), tz=2*(a*d[1]-b*d[0]), rx=d[0]+w*tx+b*tz-c*ty, ry=d[1]+w*ty+c*tx-a*tz, rz=d[2]+w*tz+a*ty-b*tx, y=P.dirt(x+rx,z+rz,_t9)+d[3]-ry; if(y>m) m=y; } return m; }

/* ---------------- brief 100 (fix round 1): HOW HE GOES TO THE BIKE ----------------
   The lying bike's outline in the track's frame (its wheels, engine, seat and bars rolled and yawed as the view draws them), and the walk to a spot on its LEFT (the side a rider mounts from; the kick lever is on the right):
   straight when that is clear, else round the front wheel (or the back one), never through the bike. The spot is where the bike's own frame says (a distance from its middle line that is the lying bike's reach plus 0.40 m,
   closing to 0.70 m as the bike stands up), so a bike that lies with its bars to the left is lifted from the bars' side at a safe distance. FPT: the bike's points in its own frame (x forward, y up, z right). */
const FPT=(function(){ const a=[]; for(const x of [0.71,-0.70]) for(let k=0;k<12;k++){ const ph=k/12*TAU; a.push([x+0.33*Math.cos(ph),0.34+0.33*Math.sin(ph),0]); }
  for(let x=-0.3;x<=0.35;x+=0.13) for(let y=0.35;y<=0.95;y+=0.12) for(const z of [-0.12,0.12]) a.push([x,y,z]);
  for(const z of [-0.4,-0.25,-0.1,0.1,0.25,0.4]) a.push([0.22,1.22,z]); for(let x=-0.95;x<-0.3;x+=0.12) a.push([x,1.00,0]); return a; })();
/* how far the bike's left reaches (negative z, in its own frame) when it is rolled by `roll` (the bars' end, the seat's left edge, the front wheel's rim): enough for the walk and the lift */
const zLeft=roll=>{ const sr=Math.sin(roll), cr=Math.cos(roll); return Math.min(sr*1.22-cr*0.4, sr*0.95-cr*0.12, sr*0.67-cr*0.05); };
const SPOT_X=-0.10, SPOT_Z=0.70, SPOT_GAP=0.40;
export const zlOf=roll=>Math.max(SPOT_Z-0.24*Math.max(0,Math.sin(roll)),SPOT_GAP-zLeft(roll));   /* (number 8: a bike whose bars lie away from him is lifted from close to its wheels) */
const angW=a=>{ a=(a+PI)%TAU; if(a<0) a+=TAU; return a-PI; };
function plen(c){ let L=0; for(let i=1;i<c.length;i++) L+=Math.hypot(c[i][0]-c[i-1][0],c[i][1]-c[i-1][1]); return L; }
function pathOf(P){
  if(P.path) return P.path;
  const f=P.end, cy=Math.cos(f.yaw), sy=Math.sin(f.yaw), bd=P.v0*P.ts-0.5*P.a*P.ts*P.ts, bl=P.latEnd, cr=Math.cos(f.roll), sr=Math.sin(f.roll);
  const toT=(x,z)=>[bd+x*cy+z*sy, bl-x*sy+z*cy], pts=[];
  for(const q of FPT){ const zr=sr*q[1]+cr*q[2]; const p=toT(q[0],zr); pts.push(p); }
  const zl=zlOf(f.roll), R0=P.st?[P.st[0],P.st[1]]:[P.rdd,P.rll], S=toT(SPOT_X,-zl), dx=R0[0]-bd, dz=R0[1]-bl, rz=dx*sy+dz*cy;
  const xr=dx*cy-dz*sy, A1=toT(1.9,-zl), B1=toT(-1.9,-zl), A0=toT(Math.max(1.9,xr+0.3),rz), B0=toT(Math.min(-1.9,xr-0.3),rz);
  const cand=[[R0,S],[R0,A1,S],[R0,B1,S],[R0,A0,A1,S],[R0,B0,B1,S]];
  const clear=c=>{ let m=1e9, run=0; const L=plen(c); for(let i=1;i<c.length;i++){ const a=c[i-1], b=c[i], sl=Math.hypot(b[0]-a[0],b[1]-a[1]); const n=Math.max(1,Math.ceil(sl/0.1));
      for(let k=0;k<=n;k++){ const u=k/n, x=a[0]+(b[0]-a[0])*u, y=a[1]+(b[1]-a[1])*u; if(run+sl*u<0.5) continue;   /* (he may start close: he fell beside it) */
        for(let j=0;j<pts.length;j++){ const d=Math.hypot(x-pts[j][0],y-pts[j][1]); if(d<m) m=d; } }
      run+=sl; } return m; };
  const turn=c=>{ let m=0; for(let i=2;i<c.length;i++){ const h0=Math.atan2(c[i-1][1]-c[i-2][1],c[i-1][0]-c[i-2][0]), h1=Math.atan2(c[i][1]-c[i-1][1],c[i][0]-c[i-1][0]); m=Math.max(m,Math.abs(angW(h1-h0))); } return m; };   /* (a walk that doubles back on itself is never chosen while a gentler way is clear) */
  let best=null, bestL=1e9, any=null, anyC=-1e9;
  for(const c of cand){ const L=plen(c)+(turn(c)>2.0?50:0), cl=clear(c); if(cl>=SPOT_GAP-0.02){ if(L<bestL){ bestL=L; best=c; } } else if(cl>anyC){ anyC=cl; any=c; } }
  const c=best||any, v=[], cum=[0]; for(let i=0;i<c.length;i++){ if(i&&Math.hypot(c[i][0]-c[i-1][0],c[i][1]-c[i-1][1])<1e-4) continue; v.push(c[i]); }
  for(let i=1;i<v.length;i++) cum.push(cum[i-1]+Math.hypot(v[i][0]-v[i-1][0],v[i][1]-v[i-1][1]));
  if(v.length<2){ v.push([v[0][0]+0.01,v[0][1]]); cum.push(0.01); }
  const hd=[]; for(let i=1;i<v.length;i++) hd.push(Math.atan2(v[i][1]-v[i-1][1],v[i][0]-v[i-1][0]));
  P.path={v:v,cum:cum,len:cum[cum.length-1],hd:hd,clear:best?1:0};
  return P.path;
}
/* the bike's place and turn at time t in the fall's own frame (x along the track from where he goes down, z across it from there, y the height): [x, y, z, a turn (x y z w)]. The view draws the bike from the same numbers (race3d.js crashPose) */
const FLAT=(x,z)=>0;
export function bikeAt(P,t,o){ return bikeTab(P.B,t,o); }
/* ---------------- number 8 (the CEO: "bike damage like in real life"): WHAT BREAKS ----------------
   Read from what the falling bike hit, where and how hard (P.B.log: the speed of every corner as it struck the dirt), a little by chance (the fall's own stable numbers): a bar end bends the way it was struck, a brake or clutch lever hangs down, the number plate or the end of the rear fender comes off and
   stays lying there, a wheel is knocked out of true, the engine smokes. The bike of a rider who is out is done for. The numbers are r3d-bike.js DMG's; D0 = what was broken before. Only drawn: nobody loses a tenth of a second by it.
   P.brk = [[when, D], ...]; P.bits = the pieces in the air {k: 0 the plate, 1 the fender's end, t0, t1, B}; P.D1 = what is broken when it is over; P.smk = how much it smokes (0..1) */
const PLQ=[-0.165071,0.687566,0.165071,0.687566], FDQ=[-0.5,0.5,0.5,0.5], PLP=[0.425,1.10,0], FDP=[-0.845,1.012,0];   /* (how the plate's and the fender's own faces sit on the bike, and where) */
function damageOf(P,D0){
  const r=P.r, h=k=>(r[k%6]*9301+k*0.618034)%1, w=0.55+0.6*P.sev, out=P.out, top=(a,b)=>{ let m=null; for(const e of P.B.log) if(e.i>=a&&e.i<=b&&(!m||e.v>m.v)) m=e; return m; }, v=e=>e?e.v*w:0, ev=[], bits=[]; let D=D0|0;
  const gL=top(0,0), gR=top(1,1), g=v(gR)>v(gL)?gR:gL, late=out?0.5:1e9, at=(e,t)=>e?e.t:t;
  { let b=clamp(Math.round((v(g)-2.0)*1.1),0,7), s=g===gR&&g?1:0; if(out&&b<5){ b=5; if(!g) s=P.rd>0?1:0; } if(b>(D&7)) ev.push([at(g,late),d=>(d&~15)|b|(s?8:0)]);
    if(!(D&192)&&(v(g)>3.3+2.2*h(1)||(out&&h(1)<0.7))) ev.push([at(g,late)+0.02,d=>d|(s?64:128)]); }
  const thr=(k,e)=>{ const t0=Math.max(1/60,e+1/60), a=bikeTab(P.B,t0,new Float64Array(7)), b=bikeTab(P.B,t0-1/60,new Float64Array(7)), L=k?FDP:PLP, Q=k?FDQ:PLQ, pt=(q,o)=>{ const tx=2*(q[4]*L[2]-q[5]*L[1]), ty=2*(q[5]*L[0]-q[3]*L[2]), tz=2*(q[3]*L[1]-q[4]*L[0]); o[0]=q[0]+L[0]+q[6]*tx+q[4]*tz-q[5]*ty; o[1]=q[1]+L[1]+q[6]*ty+q[5]*tx-q[3]*tz; o[2]=q[2]+L[2]+q[6]*tz+q[3]*ty-q[4]*tx; return o; }, p=pt(a,[0,0,0]), p0=pt(b,[0,0,0]), c=0.62;
    const vx=clamp((p[0]-p0[0])*60*c,-3,8), vz=clamp((p[2]-p0[2])*60*c,-3,3)+(h(7+k)>0.5?1:-1)*(0.7+1.5*h(9+k)), vy=clamp((p[1]-p0[1])*60*0.3,-0.5,1.5)+2.0+1.7*h(11+k), x=Q[0], y=Q[1], z=Q[2], u=Q[3], q=[a[6]*x+a[3]*u+a[4]*z-a[5]*y,a[6]*y-a[3]*z+a[4]*u+a[5]*x,a[6]*z+a[3]*y-a[4]*x+a[5]*u,a[6]*u-a[3]*x-a[4]*y-a[5]*z]; p[1]=Math.max(p[1],P.dirt(p[0],p[2],_t9)+0.06);
    const B=simBit({p:p,v:[vx,vy,vz],w:[(h(13+k)-0.5)*22,(h(15+k)-0.5)*14,-(7+8*h(17+k))],q:q,dirt:P.dirt,r:k?0.045:0.035,face:k===1||h(19)<0.8}); bits.push({k:k,t0:t0,t1:t0+B.rest,B:B,done:false}); ev.push([t0,d=>d|(16<<k)]); ev.push([t0+B.rest,d=>d|(1024<<k)]); };
  if(P.dmc>=0&&!out){   /* number 9: the model says what broke (beat.js dm: 0 whole, 1 plastics, 2 bars, 3 lever, 4 flat / wheel, 5 smoke): the picture shows that and nothing else, and the time it cost is in the hold */
    ev.length=0; const k=P.dmc|0, tg=g?g.t:0.3;
    if(k===1){ thr(0,tg); if(h(4)<0.7) thr(1,tg+0.12); }
    else if(k===2){ const bb=clamp(4+Math.round(3*h(1)),4,7), sd=h(2)<0.5?1:0; ev.push([tg,d=>(d&~15)|bb|(sd?8:0)]); }
    else if(k===3){ const sd=h(2)<0.5?1:0; ev.push([tg,d=>(d&~15)|2|(sd?8:0)]); ev.push([tg+0.02,d=>d|(h(3)<0.5?64:128)]); }
    else if(k===4){ ev.push([tg,d=>d|(h(5)<0.5?4096:8192)]); }
  } else {
  const pl=top(8,9), ba=top(16,16), ff=top(7,7), fw=top(17,21), rw=top(22,26), tail=top(6,6); let pe=null, pv=0; for(const [e,k] of [[pl,1.15],[ba,1.1],[ff,0.9],[fw,0.40],[g,0.42]]) if(e&&e.v*w*k>pv){ pv=e.v*w*k; pe=e; }
  const a=!(D&16)&&(out||pv>1.5+3.0*h(2)), b=!(D&32)&&(v(tail)>3.0+3.4*h(3)||(out&&P.sev>0.45)); if(a) thr(0,at(pe,late)); if(b&&(out||!a||h(4)<0.35)) thr(1,at(tail,late+0.2));
  if(!(D&768)){ if(v(fw)>5.2+5.5*h(5)||(out&&h(5)<0.8)) ev.push([at(fw,late),d=>d|256]); else if(v(rw)>3.8+4.0*h(6)) ev.push([at(rw,late),d=>d|512]); }
  }
  ev.sort((x,y)=>x[0]-y[0]); P.brk=ev.map(e=>[e[0],D=e[1](D)]); P.D0=D0|0; P.D1=D; P.bits=bits; P.smk=out?1:P.dmc>=0?(P.dmc===5?0.45+0.4*h(8):P.dmc===4?0.25:0):P.sev>0.5&&h(8)<0.15+0.5*P.sev?0.35+0.5*P.sev:0; const en=top(12,15); P.smkT=at(en,0.6); }
/* what is broken at t */
export function breakAt(P,t){ let D=P.D0; for(let i=0;i<P.brk.length&&P.brk[i][0]<=t;i++) D=P.brk[i][1]; return D; }
/* a piece b of P.bits at t as a matrix in the world (column-major), its own size in it (a plate 22 x 26 cm, a fender's end 19 x 40 cm: r3d-riders.js looseAt) */
export function bitAt(P,b,t,m){
  const W=P.world||(P.world=IDW); bikeTab(b.B,Math.max(0,t-b.t0),_b7); W.map(_b7[0],_b7[2],_o); const th=_o.th, sn=Math.sin(-th/2), cn=Math.cos(th/2), qx=_b7[3], qy=_b7[4], qz=_b7[5], qw=_b7[6], x=cn*qx+sn*qz, y=cn*qy+sn*qw, z=cn*qz-sn*qx, w=cn*qw-sn*qy, sx=b.k?0.19:0.225, sy=b.k?0.40:0.262, sz=b.k?2.2:1;
  m[0]=(1-2*(y*y+z*z))*sx; m[1]=2*(x*y+w*z)*sx; m[2]=2*(x*z-w*y)*sx; m[3]=0; m[4]=2*(x*y-w*z)*sy; m[5]=(1-2*(x*x+z*z))*sy; m[6]=2*(y*z+w*x)*sy; m[7]=0; m[8]=2*(x*z+w*y)*sz; m[9]=2*(y*z-w*x)*sz; m[10]=(1-2*(x*x+y*y))*sz; m[11]=0; m[12]=_o.px; m[13]=_b7[1]+(_o.py-P.gnd(_b7[0],_b7[2])); m[14]=_o.pz; m[15]=1; return m; }
/* a turn from its roll (x), heading (y) and pitch (z), order YZX (three.js) */
export function turnYZX(o,k,x,y,z){ const c1=Math.cos(x/2), c2=Math.cos(y/2), c3=Math.cos(z/2), s1=Math.sin(x/2), s2=Math.sin(y/2), s3=Math.sin(z/2); o[k]=s1*c2*c3+c1*s2*s3; o[k+1]=c1*s2*c3+s1*c2*s3; o[k+2]=c1*c2*s3-s1*s2*c3; o[k+3]=c1*c2*c3-s1*s2*s3; }
/* THE DIRT ROUND A FALL: heights on a grid of 0.25 m, asked for only where he or his bike comes (the track's own ground function is asked once a grid point), the height and the slope between them from the four corners. x -4 .. 60, z -8 .. 8 of the fall's frame, beyond that the edge goes on */
const GX=256, GZ=64, GD=0.25;
function dirtOf(gnd){ const T=new Float32Array((GX+1)*(GZ+1)).fill(1e9), h=(i,k)=>{ const n=k*(GX+1)+i; let y=T[n]; if(y>1e8) T[n]=y=gnd(i*GD-4,k*GD-8); return y; };
  return (x,z,o)=>{ const fx=clamp((x+4)/GD,0,GX-0.001), fz=clamp((z+8)/GD,0,GZ-0.001), i=fx|0, k=fz|0, u=fx-i, w=fz-k, a=h(i,k), b=h(i+1,k), c=h(i,k+1), d=h(i+1,k+1); o[0]=(a*(1-u)+b*u)*(1-w)+(c*(1-u)+d*u)*w; o[1]=((b-a)*(1-w)+(d-c)*w)/GD; o[2]=((c-a)*(1-u)+(d-b)*u)/GD; return o[0]; }; }
/* the owner: "physics is the #1 important thing in this game. Physics and motion. The natural flow of things." THE MOMENT HE GOES DOWN: the bike starts where and how the last riding picture drew it (c.M0, its matrix in the world, c.dt0 seconds
   ago: carried on by that time at its speed), its place, its height (over a bump or in the air too: it falls from there), its lean, pitch and heading and its speed up or down; never lower than its own wheels on the dirt. The rider was drawn on it: he starts from
   the same picture. q gets its turn in the fall's frame; null when no such picture is there (a fall nobody saw begin) */
const _hm={px:0,py:0,pz:0,th:0};
function handOf(P,c,v0,q){
  const M=c.M0, W=P.world; if(!M||!W||!W.map||!(c.dt0<0.2)) return null;   /* (dt0: from that picture to the moment he goes down; a slow frame on the TV can make it 0.1 s or more) */
  const o=W.map(0,0,_hm), th=o.th, ct=Math.cos(th), sn=Math.sin(th), m00=M[0], m10=M[1], m20=M[2], m01=M[4], m11=M[5], m21=M[6], m02=M[8], m12=M[9], m22=M[10], tr=m00+m11+m22; let x, y, z, w;
  if(tr>0){ const s=0.5/Math.sqrt(tr+1); w=0.25/s; x=(m21-m12)*s; y=(m02-m20)*s; z=(m10-m01)*s; }
  else if(m00>m11&&m00>m22){ const s=2*Math.sqrt(1+m00-m11-m22); w=(m21-m12)/s; x=0.25*s; y=(m01+m10)/s; z=(m02+m20)/s; }
  else if(m11>m22){ const s=2*Math.sqrt(1+m11-m00-m22); w=(m02-m20)/s; x=(m01+m10)/s; y=0.25*s; z=(m12+m21)/s; }
  else { const s=2*Math.sqrt(1+m22-m00-m11); w=(m10-m01)/s; x=(m02+m20)/s; y=(m12+m21)/s; z=0.25*s; }
  const hs=Math.sin(th/2), hc=Math.cos(th/2); q[0]=hc*x+hs*z; q[1]=hc*y+hs*w; q[2]=hc*z-hs*x; q[3]=hc*w-hs*y; { const l=1/(Math.hypot(q[0],q[1],q[2],q[3])||1); q[0]*=l; q[1]*=l; q[2]*=l; q[3]*=l; }   /* (into the fall's frame: the world's turn less the track's heading there) */
  const dx=M[12]-o.px, dz=M[14]-o.pz, dt=c.dt0||0, vy=clamp(c.vy||0,-6.5,2.5), hx=dx*ct+dz*sn+v0*dt, hz=-dx*sn+dz*ct; if(Math.abs(hx)>2.5||Math.abs(hz)>1.6) return null;
  const fx=1-2*(q[1]*q[1]+q[2]*q[2]), fz=2*(q[0]*q[2]-q[3]*q[1]); let hy=M[13]+vy*dt; const g=setDown(P,q,0,hx,hz), dn=Math.min(0.3,Math.max(0,g-hy)); if(hy<g) hy=g;
  return {x:hx,y:hy,z:hz,yaw:Math.atan2(-fz,fx),vy:vy,up:hy-g,dn:dn};   /* (dn: how far the riding bike sat down on its springs below the rigid bike on its wheels: the picture lets the springs out over 0.2 s, sample) */
}
/* build the crash: c = the crash record (c.ck, c.v0, c.side, c.kind "remount"|"out", c.sev, c.kc the corner's curvature (signed), c.nb the neighbour's side, c.hw the track's half width);
   number 8: c.J0 = the drawn joints in the BIKE's frame as he goes down (SEAT when nobody saw it), c.vy his speed up / down, c.st0 the lean, pitch and heading the bike had, c.gnd(x, z) = the dirt in the fall's frame, c.world = {map(x, z, o) -> o.px, o.py, o.pz, o.th; gy(x, z)}: the fall's frame
   into the world and the world's dirt, c.r = 6 stable numbers, c.posts = what lies or stands in the way; returns the plan: the falling body, the bike's end, where he stands by the bike and where he goes when out */
export function build(c){
  const vd=c.vd>0?c.vd:0, ck=SPEC[c.ck]?c.ck:"bars", S=SPEC[ck], SI=slideInfo(vd>0&&vd<c.v0-0.3?Math.max(3,vd):c.v0,c.a), v0=SI.v0, vR=vd>v0+0.3?vd:v0, kI=(vR-v0)*0.12, side=c.side||1, kc=c.kc||0, sev=clamp(c.sev==null?0.4:c.sev,0,1);
  /* (vd: how fast the last riding picture carried him (race3d.js). Slower than the slide the model asks for: the slide starts at his own speed and is shorter. Faster: the man goes on at it, the bike loses the difference in the first tenth of a second as it hits (kI: the few dm that costs), then slides as asked: no speed lost from one picture to the next) */
  const to=c.to||null, rdir=to?(to.mz>=to.z?1:-1):ck==="tangle"&&c.nb?-c.nb:-side;   /* the way the rider goes sideways: away from the bike's side (the camera and the marshal count on it); a touch: away from the other one */
  const rd=ck==="lowside"?-side:side;      /* the way the bike lies: a lowside bike drops on its inside, the rest on the side they slide to */
  const ts=SI.ts, slideEnd=SI.end, lat0=c.lat0||0, hw=c.hw||4, bl=c.kind==="out"?hw+1.5:hw-0.6, r=c.r||[0.5,0.5,0.5,0.5,0.5,0.5], w=0.8+0.4*sev;
  const drift=u=>u<0.3?u*u/0.6:u-0.15;   /* (the sideways drift comes in over 0.3 s: no sideways step between the last riding picture and the first of the fall) */
  const vl0=(()=>{ const W=c.world, v=c.vw; if(to||!v||!W||!W.map||!c.M0) return 0; const o=W.map(0,0,_hm); return clamp(-v[0]*Math.sin(o.th)+v[1]*Math.cos(o.th),-4,4); })(), LC=t=>vl0*0.3*(1-Math.exp(-t/0.3));   /* (the way ACROSS the track the last riding pictures carried him (c.vw: the drawn bike's speed in the world, race3d.js): bike and man go on that way and the dirt takes it off in a few tenths; no kink in the path at the moment he goes down) */
  const latEnd=to?clamp(lat0+to.z,-hw-0.6,hw+0.6)-lat0:clamp(lat0+side*Math.min(SI.lm,0.9*drift(ts))+LC(ts),-bl,bl)-lat0;       /* the bike's lateral rest (the view clamps it to the dirt: a bike that will be ridden on stays on the track) */
  const P={dmc:c.dmc!=null?c.dmc:-1,ck:ck,v0:v0,a:SI.a,lm:SI.lm,side:side,rd:rd,rdir:rdir,ts:ts,slideEnd:slideEnd,latEnd:latEnd,lat0:lat0,bl:bl,hw:hw,sev:sev,kc:kc,out:c.kind==="out",bk:c.bk||1,fxT:[1e9,1e9,1e9],gnd:c.gnd||FLAT,dirt:null,B:null,end:{roll:0,yaw:0},world:c.world||null,st0:c.st0||null,r:r,
    ready:false,rest:1e9,brk:[],bits:[],aimY:null,smk:0,smkT:0,rdd:0,rll:0,ex:0,ez:0,kh:c.kh==null?0.5:c.kh,Jr:null,S:null,wx:0,wz:0,wth:0};   /* (brief 100: he waits on the bike's LEFT, the side a rider mounts from, the kick lever is on the right; kh = a stable hash for how many kicks) */
  /* the bike: from how it is drawn now (its lean, pitch and heading) */
  P.dirt=dirtOf(P.gnd); { const F=BFALL[ck], q=new Float64Array(4), s0=P.st0, jt=k=>1+0.4*(r[k]-0.5), sc=0.85+0.3*sev; let y0=s0?-s0.y:0; turnYZX(q,0,s0?s0.r:0,y0,s0?s0.p:0);
    const H=handOf(P,c,v0,q), hx=H?H.x:0, hz=H?H.z:0, fo=t=>1-sst(0,clamp(ts,0.35,0.9),t); if(H) y0=H.yaw; P.hand=H;
    const DG=DIG[ck], dD=DG?DG[0]*sc*clamp(v0/13,0.35,1.2):0, dg=t=>dD?-dD*sst(0,DG[1],t)*(1-sst(DG[1]+0.25,Math.max(DG[1]+1.2,ts*0.85),t)):0;   /* (the front wheel that digs in) */   /* (the place it was drawn at is let go of over the first part of the slide: it still comes to rest on the model's point) */
    P.B=simBike({q:q,p:H?[H.x,H.y,H.z]:[0,setDown(P,q,0,0,0),0],vy:H?H.vy:clamp(c.vy||0,-5,2)*0.5,rd:rd,slip:F.slip,over:F.over,T:ts,dirt:P.dirt,X:t=>{ const u=t<ts?t:ts; return v0*u-0.5*SI.a*u*u+hx*fo(t)+kI*(1-Math.exp(-t/0.12))+dg(t); },Z:t=>(to?slideZ(v0,SI.a,to.s,latEnd,slideEnd,t<ts?t:ts):clamp(lat0+side*Math.min(SI.lm,0.9*drift(t<ts?t:ts))+LC(t<ts?t:ts),-bl,bl)-lat0)+hz*fo(t),yaw:t=>y0+(side*F.yaw-y0)*sst(0,1.1,t),
      kick:F.k.map((k,i)=>[k[0],k[1]*rd*jt((i*2)%6),k[2]*side*jt((i*2+1)%6),k[3]*sc*jt((i+4)%6),k[4]*sc])});
    P.D0=P.D1=c.D0|0; P.B.run(10); }   /* (the first ticks; the rest with the rider's, fallRun: ahead of him) */
  /* the start: the pose he is drawn in, on the bike as the fall draws it from its first moment */
  const J=new Float64Array(NJ), b=bikeAt(P,0,new Float64Array(7)), J0=c.J0||SEAT, rot=(x,y,z,k)=>{ const tx=2*(b[4]*z-b[5]*y), ty=2*(b[5]*x-b[3]*z), tz=2*(b[3]*y-b[4]*x); J[k]=x+b[6]*tx+b[4]*tz-b[5]*ty; J[k+1]=y+b[6]*ty+b[5]*tx-b[3]*tz; J[k+2]=z+b[6]*tz+b[3]*ty-b[4]*tx; }, pt=k=>{ rot(J0[k],J0[k+1],J0[k+2],k); J[k]+=b[0]; J[k+1]+=b[1]; J[k+2]+=b[2]; },
    tq=k=>{ const x=J0[k], y=J0[k+1], z=J0[k+2], q=J0[k+3], n=Math.hypot(x,y,z,q)||1, a=b[3], d=b[4], e=b[5], f=b[6]; J[k]=(f*x+a*q+d*z-e*y)/n; J[k+1]=(f*y-a*z+d*q+e*x)/n; J[k+2]=(f*z+a*y-d*x+e*q)/n; J[k+3]=(f*q-a*x-d*y-e*z)/n; };
  pt(0); tq(3); pt(7); tq(10); tq(14); for(let q=0;q<2;q++){ const k=18+q*9, l=36+q*10; pt(k); pt(k+3); rot(J0[k+6],J0[k+7],J0[k+8],k+6); pt(l); pt(l+3); tq(l+6); }
  const vy=P.hand?P.hand.vy:clamp(c.vy||0,-6.5,2.5), up=S.v[1]*(ck==="tip"?1:0.82+0.36*sev), sc=ck==="tip"?1:0.9+0.2*sev, j=(k,a)=>1+a*(r[k]-0.5);
  let vz=ck==="tangle"&&c.nb?rdir*(1.9+0.8*sev):S.v[2]*v0*rdir*j(3,0.5);
  /* the owner: "physics is the #1 important thing". HOW FAR HE GOES is the dirt's: he keeps the speed he had (the bike is what stops: it took little of his, S.v[0]); thrown, he flies first; then the grip of dirt on a man in gear, 0.5..0.8 (a stable number of
     the fall; a tumble loses a little more), slows him: from 15 m/s in 14..22 m. Where that stops him is where he lies, whatever the bike does */
  const thrown=S.d[0]>0, mu=(0.5+0.3*((r[0]*7.13+r[3]*3.71+r[5]*1.37)%1))*(thrown?1.12:1), vF=S.v[0]*vR, vk=Math.max(1,vR+vF), tA=thrown?(up+Math.sqrt(up*up+17.7))/9.81:0; let Xr=J[0]+vk*tA*0.85+vk*vk/(2*G*mu), m0=mu*0.85, m1=Math.min(0.95,mu*1.15);
  if(to){ Xr=to.mx; const x1=Math.max(0.6,Xr-J[0]-vk*tA*0.85), m=clamp(vk*vk/(2*G*x1),0.34,1.02); m0=m*0.72; m1=Math.min(1.1,m*1.3); vz=clamp(vk*(to.mz-J[2])/Math.max(2,Xr-J[0]),-3.6,3.6); }   /* (a pile-up is laid out, r3d-pilelay.js: c.to = where his bike ends (z; s: which way it goes at first), where he does (mx, mz): thrown that way, and the dirt stops him there if dirt can) */
  /* 2026-12-27 (the owner: "falls that look like falls"): HOW FAR HE TURNS IN THE AIR. A thrown man turns about as far as it takes to come down on his hands, a shoulder, his back or a hip (a highside: up and over onto his side; over the bars, a case, a slam: out over the front, hands first, then
     over his shoulder), not onto his helmet with his boots in the sky. The kind's spin is scaled to the time he will be in the air from where he is (his hips over the dirt, how fast he goes up) and aimed at the kind's own angle (AIM: degrees, how much a fall differs, how much
     of the time in the air turns him) */
  const dv1=up*j(0,0.25)-Math.min(0,vy)*(S.t[0]>0.08?0.25:0.7), dw=[S.w[0]*rdir*sc*j(1,0.7),-S.w[1]*rdir*j(2,1.2),S.w[2]*sc*j(5,0.24)], AM=AIM[ck];
  if(AM){ const h=Math.max(0.15,J[1]-P.dirt(J[0],J[2],_t9)-0.30), u=vy+dv1, tF=(u+Math.sqrt(Math.max(0,u*u+2*G*h)))/G, te=Math.max(0.18,tF-0.5*(S.t[0]+S.t[1])), tilt=Math.max(0.5,Math.hypot(dw[0],dw[2])), nx=dw[0]/tilt, nz=dw[2]/tilt,
      qx=J[10], qy=J[11], qz=J[12], qw=J[13], ux=2*(qx*qy-qw*qz), uy=1-2*(qx*qx+qz*qz), uz=2*(qy*qz+qw*qx), b=nz*ux-nx*uz, R=Math.max(1e-3,Math.hypot(uy,b)), d=Math.atan2(b,uy), yT=Math.cos((AM[0]+AM[1]*(2*((r[2]*7.31+r[5]*3.17)%1)-1))*PI/180), e=Math.acos(clamp(yT/R,-1,1));   /* (his back's way up as he leaves the bike (u: a rider leans forward), turned about the kick's own axis n by ph: its height is uy cos ph + b sin ph: the first ph that brings it to the aim's) */
    let ph=d+e; if(ph<0) ph+=2*PI; { let p2=d-e; while(p2<0) p2+=2*PI; if(p2<ph) ph=p2; } const k=clamp(ph/(tilt*te*AM[2]),DIG[ck]?0.65:0.2,1.15);   /* (a front wheel that digs in throws him over the bars whatever his crouch: the turn in the air takes off what is too much) */ for(let e2=0;e2<3;e2++) dw[e2]*=k; P.aim=k; P.aimY=yT; }
  P.S=newSim(); simStart(P.S,{J:J,V:[vR,vy,vl0],twMax:ck==="bars"||ck==="slam"||ck==="case"||ck==="whoops"?0.5:null,r:r,dirt:P.dirt,bike:(t,o)=>bikeAt(P,t,o),posts:c.posts||null,muMin:m0,muMax:m1,maxT:c.down?Math.max(1.7,Math.min(Math.max(3.8,ts+1.1,tA+vk/(G*mu)+0.6),c.down-4.4)):Math.max(3.8,ts+1.1,tA+vk/(G*mu)+0.6),vmax:vR*(1+Math.max(0,S.v[0])),umax:up*1.05,
    X:Xr,Z:to?to.mz:clamp(rdir*Math.min(S.d[1]*w*j(4,0.6),Math.max(0.6,hw+1.0-rdir*lat0))+LC(ts),-hw-1.0-lat0,hw+1.0-lat0),
    kick:{t0:S.t[0],t1:S.t[1],dv:[vF,dv1,vz],dw:dw},aimY:P.aimY,legs:ck==="highside"?0:1,rig:ck==="highside"||ck==="lowside"||ck==="tip"?0:0.5,   /* (2026-12-28: the bike carries the whole of a thrown man, crashsim.js; not where it goes from under him sideways: a tip-over too (carried, he came to lie across his own bike, head and hands in the dirt, in 10 of 180 tip-overs)) */
    let:rdir<0?[S.let[0],S.let[1],S.let[2],S.let[2]]:[S.let[1],S.let[0],S.let[2],S.let[2]]});
  P.ex=Xr+1.2; P.ez=clamp(-side*(hw+4.5),-hw-6,hw+6)-lat0;   /* the way off the track: away from the bike's side (relative to where he went down) */
  return P;
}
/* the falling body goes on: at least to the time t, n ticks more than that (the view asks a little ahead every frame: the work is spread, the fall is always ready before it is seen). When it lies still: where, how (P.rdd, P.rll, P.Jr: the joints as he lies), when (P.rest) */
function bikeRun(P,k){ const B=P.B; if(B.done) return; B.shown=Math.max(B.shown,P.S.i+1); if(!B.run(k)) return; const o=(B.n-1)*7+3; P.end.roll=rollOf(B.tab,o); P.end.yaw=yawOf(B.tab,o); damageOf(P,P.D0); }   /* (it lies: how, and what broke) */
export function fallRun(P,t,n){
  const S=P.S; if(P.ready) return true; const need=Math.ceil(t*60)+1-S.i, go=Math.max(0,need)+(n|0); bikeRun(P,Math.max(16,S.i+go+4-P.B.n)); simRun(S,go);
  if(P.fxT[0]>1e8&&S.first>=0){ P.fxT[0]=S.first; } if(P.fxT[1]>1e8&&S.log.length){ let q=1; for(const e of S.log){ if(q>2) break; if(e.part!=="block"&&e.part!=="hand"&&e.part!=="foot"&&e.t>P.fxT[q-1]+0.22){ P.fxT[q]=e.t; q++; } } if(S.done) for(;q<3;q++) P.fxT[q]=P.fxT[q-1]+0.5; }
  if(!S.done) return false;
  bikeRun(P,999); P.ready=true; P.rest=S.rest; P.Jr=new Float64Array(NJ); simAt(S,S.rest,P.Jr); P.rdd=P.Jr[0]; P.rll=P.Jr[2]; P.ex=P.rdd+1.2; return true;
}

/* the browser is several times slower the first time it runs a piece of code: one fall nobody sees is worked out at the gate, a few ticks a picture, so the first real one of the race costs no picture (race3d.js step) */
let WU=null; const WM=new Float64Array(16);
export function warmUp(){ if(WU===0) return; if(!WU){ WU=build({ck:"bars",v0:11,a:6,side:1,sev:0.5,kind:"remount",hw:5,down:14,gnd:x=>0.2*Math.sin(x*0.7)}); WU.wn=0; return; } if(!WU.ready){ fallRun(WU,0,4); return; }
  const L=layout(WU,14,false); for(let k=0;k<6&&WU.wn<168;k++) sample(WU,L,WU.wn++/12,WM); if(WU.wn>=168) WU=0; }

/* ---------------- the whole sequence on the hold's clock ---------------- */
/* three ways to get up and go on, by how hard it was: fast (bounces up, jogs to the bike), normal, slow (lies still, holds a shoulder, limps) */
const STY={fast:{lie:0.15,lieX:0.25,rise:1.45,sp:3.7,step:1.25,jog:1,lift:1.50,fr:[0.2,0.8],hold:0},normal:{lie:0.45,lieX:0.8,rise:1.85,sp:3.2,step:1.10,jog:0.85,lift:1.90,fr:[0.5,0.5],hold:0},slow:{lie:1.1,lieX:2.0,rise:2.9,sp:2.2,step:0.80,jog:0.45,lift:2.35,fr:[0.85,0.15],hold:1}};   /* (the brief: up, he RUNS to the bike, 3..4 m/s; hurt, he jogs: 2.2 m/s, not a walk (was 1.6, 2026-12-28)) */
const NOTYET={st:STY.normal,name:"normal",ck:"",rest:1e9,t1:1e9,t2:1e9,t3:1e9,t4:1e9,tS:1e9,t5:1e9,t6:1e9,t7:1e9,end:1e9,tf:1e9,n:0,kSt:[1e9,1e9,1e9,1e9],kDn:[1e9,1e9,1e9,1e9],kBt:[1e9,1e9,1e9,1e9],kRe:[1e9,1e9,1e9,1e9],kick:null,wait:true};   /* (the body is still falling: how long he lies and what comes then is laid out as soon as it is still) */
/* his place in the world as he lies, the way up, the way to the bike (once a fall, when the body is still) */
const _o={px:0,py:0,pz:0,th:0}, IDW={map:(x,z,o)=>{ o.px=x; o.pz=z; o.py=0; o.th=0; return o; },gy:()=>0};
const P3J=[0,7,18,21,27,30,36,39,46,49];
function mapJ(J,o,ax,az,py0,q){ const c=Math.cos(o.th), n=Math.sin(o.th), P3=[0,7,18,21,27,30,36,39,46,49]; for(let i=0;i<10;i++){ const k=P3[i], x=J[k]-ax, z=J[k+2]-az; q[k]=o.px+x*c-z*n; q[k+1]=J[k+1]+(o.py-py0); q[k+2]=o.pz+x*n+z*c; } for(let i=0;i<2;i++){ const k=24+i*9, x=J[k], z=J[k+2]; q[k]=x*c-z*n; q[k+1]=J[k+1]; q[k+2]=x*n+z*c; }
  const sy=Math.sin(-o.th/2), cy=Math.cos(o.th/2), Q4=[3,10,14,42,52]; for(let i=0;i<5;i++){ const k=Q4[i], x=J[k], y=J[k+1], z=J[k+2], w=J[k+3]; q[k]=cy*x+sy*z; q[k+1]=cy*y+sy*w; q[k+2]=cy*z-sy*x; q[k+3]=cy*w-sy*y; } return q; }
function prep(P,out){
  if(P.G) return; const W=P.world||(P.world=IDW), J=P.Jr; W.map(J[0],J[2],_o); P.wx=_o.px; P.wz=_o.pz; P.wth=_o.th; P.Jw=mapJ(J,_o,J[0],J[2],P.gnd(J[0],J[2]),new Float64Array(NJ)); if(W.gy) bodyOut(P.Jw,W.gy);   /* (out of the drawn dirt as his last falling picture was: he does not sink into it as he comes to lie) */
  let fw; if(out) fw=Math.atan2(P.ez-P.rll,Math.max(0.5,P.ex-P.rdd)); else { P.st=null; P.path=null; const pa=pathOf(P); fw=pa.len>0.4?pa.hd[0]:1.2; } const h=P.kh*997%1; planRise(P,P.wth+fw,h,STY[styleOf(P.ck,P.sev,out)].rise+0.25);
  /* where he stands then, in the fall's own frame: the walk starts there */
  { const g=P.G.st, dx=g[0]-P.wx, dz=g[1]-P.wz, c=Math.cos(P.wth), n=Math.sin(P.wth); P.st=[P.rdd+dx*c+dz*n,P.rll-dx*n+dz*c]; P.path=null; }
  /* what the fall did to him: the hardest hits by side (the arm he holds, the leg he spares: only a hard fall shows it) */
  const hv=[0,0,0,0]; for(const e of P.S.log){ if(e.i==null||e.part==="block") continue; const i=e.i, L=i===2||i===8||i===9?0:i===3||i===10||i===11?1:i===6||i>=12&&i<=15?2:i===7||i>=16?3:-1; if(L>=0) hv[L]=Math.max(hv[L],e.v*(e.part==="hand"||e.part==="foot"?0.7:1)); } P.hurt={arm:hv[0]>=hv[1]?-1:1,leg:hv[2]>=hv[3]?-1:1,av:Math.max(hv[0],hv[1]),lv:Math.max(hv[2],hv[3])}; }
export function styleOf(ck,sev,out){ if(ck==="tip"||(ck==="lowside"&&sev<0.45)||(ck==="whoops"&&sev<0.3)||(ck==="bars"&&sev<0.25)) return "fast"; if(sev>0.7||(sev>0.38&&(ck==="case"||ck==="highside"||ck==="slam"))||(out&&sev>0.55)) return "slow"; return "normal"; }
/* brief 100 (the CEO: "show them kick starting the bike"): THE KICK-START on the hold's clock. After the bike is up (t4) he swings his leg over it (sw), stands astride with his left foot on the dirt and the right boot on the kick lever's foot bar (pre: he flips the bar out), then
   n strokes: prep (the hips rise on the left leg), drive (the hips drop, the boot rides the lever down: the lever's bottom is kBt), return (the lever springs back); after a failed stroke he bends over the bars and catches his breath (breath); the last stroke fires the engine (tf): a puff, the bike shivers,
   two blips, the lever is tucked in, the left foot goes to its peg, a glance over the shoulder (post), then he rides on (t6, the old riding pose) at exactly the model's moment (down). The times are the sound's too (kickInfo). Quick bounce-up falls kick once in about 1.4 s, the others take 2.2 s or more; the time is taken from the lying first, then a quicker walk, never from the hold. */
const KSTY={fast:{sw:0.60,pre:0.0,prep:0.17,drive:0.14,ret:0.16,post:0.76,bre:0.18,kmin:1.4},normal:{sw:0.78,pre:0.25,prep:0.28,drive:0.20,ret:0.22,post:1.0,bre:0.34,kmin:2.2},slow:{sw:0.92,pre:0.35,prep:0.30,drive:0.22,ret:0.24,post:1.05,bre:0.52,kmin:2.2}};
const breathOf=(i,KS,sev)=>KS.bre*(0.4+0.9*sev)*(i>1?1.25:1);
function kTotal(n,KS,sev){ let k=KS.sw+KS.pre+KS.post; for(let i=0;i<n;i++){ k+=KS.prep+KS.drive; if(i<n-1) k+=KS.ret+breathOf(i+1,KS,sev); } return k; }
/* how many strokes: one for about half of the falls, two for about a third, three or four for the rest; harder falls and long holds more (the stable hash, never Math.random) */
let KFORCE=0; export function kickForce(n){ KFORCE=n|0; }   /* (a test rigs the number of strokes) */
/* 2026-12-27 (the owner: "the kick start only once in a while"): most falls leave the engine running or it catches on its own at the first touch: he lifts the bike, swings on and goes. Only about a third of them (more of the hard ones; never a quick tip-over) stall it and ask for the kick. A stable number of the fall, not the one that counts the strokes */
export function needsKick(kh,sev,ck){ if(KFORCE>0) return true; const x=(clamp(kh,0,1)*7919)%1; return x<(ck==="tip"?0.06:0.10+0.50*clamp(sev,0,1)); }
export function nKicks(kh,sev,avail){ if(KFORCE>0) return KFORCE; const sc=0.72*clamp(kh,0,1)+0.14*clamp(sev,0,1)+0.14*clamp((avail-8)/30,0,1), n=sc<0.43?1:sc<0.71?2:sc<0.86?3:4; return n; }
/* knots (s from the fall): t1 lie ends, t2 on his feet, t3 at the bike, t4 the bike is up (the swing over starts), tS astride, t5 the engine fires, t6 the riding pose takes over, t7 = the hold's end; down = the hold's length (remount) or Infinity (out: t1 lie ends, t2 up, t3 off the track) */
export function layout(P,down,out){
  if(!P.ready) return NOTYET; prep(P,out);
  const nm=styleOf(P.ck,P.sev,out), st=STY[nm], rest=P.rest, key=down+"|"+out, rx=P.rx||0;
  if(P._lk===key) return P._l;
  const L={st:st,name:nm,rest:rest,ck:P.ck,kSt:[1e9,1e9,1e9,1e9],kDn:[1e9,1e9,1e9,1e9],kBt:[1e9,1e9,1e9,1e9],kRe:[1e9,1e9,1e9,1e9],n:0,tS:1e9,tf:1e9,kick:null};
  if(out){ const sev=P.sev, dist=Math.hypot(P.ex-P.st[0],P.ez-P.st[1]); let lie=0.3+0.7*sev, rise=1.5+0.9*sev+rx, walk=dist/(1.15+0.7*(1-sev))+0.6;
    /* the director's crash shot lasts about 5.4 s: he is up, or on his way up, inside it, and walks off the track in his own time */
    { const tot=lie+rise, av=Math.max(2.2,6.4-rest); if(tot>av){ const k=Math.max(0.6,av/tot); lie*=k; rise*=k; } }
    L.t1=rest+lie; L.t2=L.t1+rise; L.w0=L.t2; L.w1=L.t3=L.t2+walk; L.t4=L.t5=L.t6=L.t7=L.t3; L.end=1e9; }
  else {
    const pa=pathOf(P), dist=pa.len+0.4, walk0=pa.len<0.35?0.55:Math.max(0.6,dist/st.sp), avail=down-rest, KS=KSTY[nm], tail=0.25, sev=P.sev;
    let n=needsKick(P.kh,sev,P.ck)?nKicks(P.kh,sev,avail):0; const minOther=st.lie*0.25+(st.rise+rx)*0.6+walk0*0.6+st.lift*0.6+tail*0.6;
    while(n>1&&avail<minOther+kTotal(n,KS,sev)) n--;   /* (n = 0: no kick: kTotal is the swing, the pause astride and the glance; the engine only blips) */
    const Kn=kTotal(n,KS,sev), need=st.lie+st.rise+rx+walk0+st.lift+Kn+tail;
    let lie=st.lie, rise=st.rise+rx, walk=walk0, lift=st.lift, tl=tail, pre=KS.pre, post=KS.post, k=1;
    let s1=0, s2=0;   /* (he stands a moment when he is up and looks for his bike; he looks it over before he bends down) */
    if(avail>=need){   /* TIME TO SPARE. He gets up soon (a small fall: at once): what is left goes into weight (a heavier way up, a slower lift), then into standing and looking, then into the pause before the kick, and only what no man would stand about for into lying there */
      let sl=avail-need; const q=(x,m)=>{ const c=Math.min(sl*x,m); sl-=c; return c; }; rise+=q(0.25,0.45); lift+=q(0.25,0.35); walk+=q(0.3,0.1*walk); lie+=q(0.18,st.lieX); s1=q(0.25,0.5); s2=q(0.35,0.55); pre+=q(0.6,1.4); if(sl>0){ pre+=q(0.35,1.6); lie+=sl; } }
    else { let d=need-avail, c;
      c=Math.min(d,lie*0.75); lie-=c; d-=c;
      if(d>0){ c=Math.min(d,Math.max(walk*0.25,walk-dist/4.3)); walk-=c; d-=c; }   /* (he sprints to it) */
      if(d>0){ c=Math.min(d,pre+0.25*post); const e=Math.min(c,pre); pre-=e; post-=c-e; d-=c; }
      if(d>0){ c=Math.min(d,(rise+lift)*0.4); const w=rise/(rise+lift); rise-=c*w; lift-=c*(1-w); d-=c; }
      if(d>0){ c=Math.min(d,tl*0.4); tl-=c; d-=c; }
      if(d>0){ const tot=lie+rise+walk+lift+Kn-KS.pre+pre-KS.post+post+tl; k=Math.max(0.25,avail/tot); } }
    L.t1=rest+lie*k; L.t2=L.t1+rise*k; L.w0=L.t2+s1; L.w1=L.w0+walk*k; L.t3=L.w1+s2; L.t4=L.t3+lift*k;
    L.sw=KS.sw*k; L.tS=L.t4+L.sw; L.pre=pre*k; L.n=n; L.sev=sev;
    /* the strokes: kSt the prep starts, kDn the drive starts, kBt the lever hits the bottom, kRe the lever is back (the last one does not return: the engine fires) */
    let t=L.tS+L.pre; for(let i=0;i<4;i++){ if(i>=n){ L.kSt[i]=L.kDn[i]=L.kBt[i]=L.kRe[i]=1e9; continue; }
      if(i>0) t+=breathOf(i,KS,sev)*k; L.kSt[i]=t; L.kDn[i]=t+KS.prep*k; L.kBt[i]=L.kDn[i]+KS.drive*k; L.kRe[i]=L.kBt[i]+(i<n-1?KS.ret*k:0); t=L.kRe[i]; }
    L.tf=n>0?L.kBt[n-1]+0.03*k:L.tS+L.pre+0.04*k; L.t5=L.tf; L.post=post*k; L.tPost=(n>0?L.kBt[n-1]:L.tf)+L.post;
    L.t7=down; L.t6=Math.max(L.tPost,down-tl*k); L.end=down;
    L.kick=n>0?{n:n,tb:L.kBt,td:L.kDn,tf:L.tf,t0:L.tS+L.pre,tr:L.t6,post:L.post,end:down}:null;
  }
  P._lk=key; P._l=L; return L;
}
/* his place by the bike (t3 on): the bike's own frame, on its left */
const _s={b:{},r:{},J:new Float64Array(NJ)}, _Jf=new Float64Array(NJ), XB=0.25;   /* (XB: from the last picture of his rising into the walk, and of the walk into taking hold of the bike, in a quarter of a second: his hands went 20 to 58 cm in one picture there) */
function keepJ(P,k,tb,t,J){ if(t>tb||tb-t>0.2) return; const H=P[k]||(P[k]={J:new Float64Array(NJ),tb:0}); H.J.set(J); H.tb=tb; }
/* the kick-start (brief 100): fills r.ksw (the swing over the bike 0..1), r.ks (the lever's stroke 0..1), r.kf (its foot bar out 0..1), r.kh (the hips above / below their rest, m), r.kb (bent over the bars, catching his breath 0..1), r.kfoot (the right boot goes from the lever to its peg),
   r.kseat (sits down), r.kleft (the left foot leaves the dirt for its peg), r.kgl (a glance over his shoulder), r.kbl (the throttle blips 0..1, for the sound and the bike's rock), r.kn (the stroke now: 1..4, 0 none) and the bike's lean, dip, pitch and rock (b.klean, b.kdip, b.kpitch, b.kroll) */
const KUP=0.015, KDN=0.025;
function kickFill(P,L,t,r,b){
  const n=L.n, tS=L.tS, tf=L.tf, pk=Math.max(0.3,L.post), sw=clamp((t-L.t4)/Math.max(0.05,tS-L.t4),0,1); r.ksw=sw;   /* (the swing in even time: the pose eases each of its parts itself (r3d-rider-pose.js poseKick); eased twice the boot went over the seat at 10 m/s; and the swing takes 0.6..0.9 s: crash physics 2026-12-27) */
  let s=0, kh=0, kb=0, dr=0;
  r.kn=0; r.kfoot=0; r.kleft=0; r.kseat=0; r.kgl=0; r.kbl=0;   /* (the pooled sample object is shared by every fallen rider: nothing may be left over from another rider's phase) */
  r.kf=n>0?sst(tS-0.05,tS+0.18,t):0; if(!n) r.kfoot=1;
  { const a=tS+0.15, b=(n>0?L.kSt[0]:tf)-0.15; if(b-a>0.7&&t>a&&t<b) kb=0.75*sst(a,a+0.4,t)*(1-sst(b-0.4,b,t))*(0.8+0.2*Math.sin((t-a)*3.3)); }   /* (2026-12-26: astride it he bends over the bars first: are they straight, are the levers there; and gets his breath) */
  for(let i=0;i<n;i++){
    if(t>=L.kSt[i]&&t<L.kBt[i]){ r.kn=i+1;
      if(t<L.kDn[i]) kh=KUP*sst(L.kSt[i],L.kDn[i],t);
      else { const y=clamp((t-L.kDn[i])/(L.kBt[i]-L.kDn[i]),0,1), e=Math.pow(y,1.25); s=e; kh=KUP-(KUP+KDN)*e; dr=Math.sin(y*PI*0.5+0.0); } }
    else if(t>=L.kBt[i]&&i<n-1&&t<L.kRe[i]){ r.kn=i+1; const z=sst(L.kBt[i],L.kRe[i],t); s=1-Math.pow(z,0.6); kh=-KDN*(1-z); dr=1-z; }
    else if(i<n-1&&t>=L.kRe[i]&&t<L.kSt[i+1]){ const v=(t-L.kRe[i])/Math.max(0.05,L.kSt[i+1]-L.kRe[i]); kb=Math.sin(clamp(v,0,1)*PI); }
  }
  /* the engine fires at tf (the last stroke's bottom): the lever springs back, the boot goes to its peg, the left foot leaves the dirt, he sits down, tucks the lever in, glances back */
  if(t>=(n>0?L.kBt[n-1]:tf)){ const p=clamp((t-tf)/(pk-0.03),0,1); r.kn=n>0&&t<tf+0.06?n:0;
    s=n>0?(t<tf?1:1-sst(tf,tf+0.16,t)):0; kh=n>0?-KDN:0; dr=n>0?(t<tf?1:Math.max(0,1-(t-tf)/0.2)):0;
    r.kfoot=sst(0.15,0.45,p); r.kleft=sst(0.40,0.75,p); r.kseat=sst(0.22,0.70,p); r.kgl=sst(0.55,0.85,p);
    r.kf=n>0?Math.min(r.kf,1-sst(0.30,0.60,p)):0; r.kbl=Math.max(Math.exp(-Math.pow((p-0.16)/0.07,2)),Math.exp(-Math.pow((p-0.34)/0.07,2)));
    b.klean=-0.30*(1-sst(0.30,0.80,p))*sw; kh=n>0?-KDN*(1-r.kseat):0; if(!n) r.kfoot=1;
    b.kroll=0.012*Math.sin((t-tf)*90)*Math.max(0,1-p/0.14); b.kpitch=0.014*r.kbl; }
  else b.klean=-0.30*sw;
  r.ks=s; r.kh=kh; r.kb=kb; b.kdip=0.022*dr; b.kpitch-=0.012*dr;
}
/* the bike at t: b = {dd, lat (from the crash spot), roll, yaw, lift, klean, kdip, kpitch, kroll, q: its turn in the fall's frame [x y z w], y its origin's height} */
const _b7=new Float64Array(7), _q2=new Float64Array(8);
export function bikeState(P,L,t,b){
  const out=L.end>=1e8, q=b.q||(b.q=new Float64Array(4)); bikeTab(P.B,t,_b7); b.dd=_b7[0]; b.y=_b7[1]; b.lat=_b7[2]; for(let k=0;k<4;k++) q[k]=_b7[3+k];
  b.lift=out||t<=L.t3?0:liftOf((t-L.t3)/Math.max(0.05,L.t4-L.t3)); b.roll=b.lift>0||t>P.B.rest?P.end.roll*(1-b.lift):rollOf(q,0); b.yaw=b.lift>0?P.end.yaw+(P.side*0.18-P.end.yaw)*b.lift:yawOf(q,0); b.klean=0; b.kdip=0; b.kpitch=0; b.kroll=0; return b; }
/* the bike's matrix in the world (column-major 4 x 4) from its state: as it falls and lies: its own body's; as it is lifted it turns up over the line of its tyres, its lowest corner on the dirt, and settles onto its two wheels (the height and the pitch of the dirt under them, as the riding
   branch will draw it), so riding on from here starts exactly where the lifted bike stands */
const WB2=0.74, _w={px:0,py:0,pz:0,th:0}, _q=new Float64Array(4), _sb={}, _pb={gy:0,th:0,roll:0};
/* OUT OF THE DIRT, as drawn: the fall is worked out along the track (its x runs along the track's own curve), the bike and the man are drawn rigid; in a tight turn a point a metre
   from the middle lands up to a third of a metre away along the track, on a jump's face 0.1..0.2 m in the dirt. So after the picture is placed: the bike's twelve lowest points (pegs,
   bars, seat, the two tyres) and the man's trunk (hips, back, shoulders, helmet) against the drawn dirt, and both lifted by the deepest (smooth: the dirt is) */
const BLO=(()=>{ const a=[]; for(let k=0;k<BPTS.length;k++) a.push([BPTS[k][0],BPTS[k][1],BPTS[k][2],BPTS[k][3]]); for(const [hx,r] of [[0.74,0.05],[-0.74,0.055]]) for(let j=0;j<12;j++){ const an=j*PI/6; a.push([hx+(0.34-r)*Math.cos(an),0.34+(0.34-r)*Math.sin(an),0,r]); } return a; })(), _li=new Int32Array(12), _lv=new Float64Array(12);
function bikeOut(W,m){ if(!W.gy) return 0; let n=0; const ox=m[12], oz=m[14], g0=W.gy(ox,oz), sx=W.gy(ox+1,oz)-g0, sz=W.gy(ox,oz+1)-g0;   /* (the twelve that stand lowest over the dirt's own plane there: on a jump's face the deepest point is not the lowest one) */
  for(let k=0;k<BLO.length;k++){ const p=BLO[k], x=m[0]*p[0]+m[4]*p[1]+m[8]*p[2], z=m[2]*p[0]+m[6]*p[1]+m[10]*p[2], y=m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13]-p[3]-(g0+sx*x+sz*z); if(n<12){ _li[n]=k; _lv[n]=y; n++; continue; } let w=0; for(let j=1;j<12;j++) if(_lv[j]>_lv[w]) w=j; if(y<_lv[w]){ _li[w]=k; _lv[w]=y; } }
  let d=0; for(let j=0;j<n;j++){ const p=BLO[_li[j]], e=W.gy(m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+ox,m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+oz)-(m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13]-p[3]); if(e>d) d=e; } return d; }
const TRK=[[3,0,-0.006,-0.020,-0.075,0.13],[3,0,-0.006,-0.020,0.075,0.13],[10,7,0.012,0.060,-0.075,0.14],[10,7,0.012,0.060,0.075,0.14],[10,7,0.010,0.205,-0.150,0.086],[10,7,0.010,0.205,0.150,0.086]], _tv=[0,0,0], _tn=[0,0,0];
function qv3(q,k,x,y,z,o){ const a=q[k],b=q[k+1],c=q[k+2],w=q[k+3], tx=2*(b*z-c*y), ty=2*(c*x-a*z), tz=2*(a*y-b*x); o[0]=x+w*tx+b*tz-c*ty; o[1]=y+w*ty+c*tx-a*tz; o[2]=z+w*tz+a*ty-b*tx; return o; }
/* GIVE WAY: a bike that comes through where he is (one riding by, or another one's that slides) knocks him aside, as it is drawn now: the solver runs ahead of the picture
   and cannot know the others' lines (a rider beside a touch can swerve across the fallen man's line). Pushed sideways off it, never along a riding one; he stays where he
   was knocked to while he lies and gets up, and goes back onto his path as he walks. A fast spring (at most 15 g, 6 m/s, 1.2 m in all): never a jump between two pictures (2026-12-28) */
const GWB=[[0,0.59,0,1.02,0.59,0.14],[-0.05,1.27,0,0.50,0.47,0.32]], _gi=new Int32Array(6), _gb=new Float64Array(15*4);
function gBalls(J,o){ let n=0; const put=(x,y,z,r)=>{ o[n*4]=x; o[n*4+1]=y; o[n*4+2]=z; o[n*4+3]=r; n++; };
  for(let k=0;k<4;k++){ const e=TRK[k]; qv3(J,e[0],e[2],e[3],e[4],_tv); put(J[e[1]]+_tv[0],J[e[1]+1]+_tv[1],J[e[1]+2]+_tv[2],e[5]); }
  qv3(J,10,0.008,0.27,0,_tn); qv3(J,14,0.010,0.212,0,_tv); put(J[7]+_tn[0]+_tv[0],J[8]+_tn[1]+_tv[1],J[9]+_tn[2]+_tv[2],0.146);
  for(let s=0;s<2;s++){ const k=18+s*9, l=36+s*10; put(J[k],J[k+1],J[k+2],0.054); put(J[k+3],J[k+4],J[k+5],0.05); put(J[l],J[l+1],J[l+2],0.08); put(J[l+3],J[l+4],J[l+5],0.06); put((J[0]+J[l])/2,(J[1]+J[l+1])/2,(J[2]+J[l+2])/2,0.086); }
  return n; }
function giveWay(P,t,J,tau){ const W=P.world; if(!W||!W.near) return; const S=P.gw||(P.gw={x:0,z:0,vx:0,vz:0,t:t,p0:-1}); let dt=t-S.t; if(dt<-0.01) return;   /* (a look ahead (r3d-after.js): nothing changes) */
  if(dt>0.25){ dt=0; S.vx=S.vz=0; } S.t=t; if(dt>0&&tau<1e8){ const k=Math.exp(-dt/tau); S.x*=k; S.z*=k; }
  const sh=(x,z)=>{ if(x||z) for(let k=0;k<10;k++){ J[P3J[k]]+=x; J[P3J[k]+2]+=z; } }; sh(S.x,S.z);
  const n=W.near(J[0],J[2],_gi), m=W.lb; let px=0, pz=0;
  if(n){ const nb=gBalls(J,_gb); for(let e=0;e<n;e++){ const q=_gi[e], k=q*16, rid=W.rid(q); let bd=0, bx=0, bz=0;
    for(let i=0;i<nb;i++){ const dx=_gb[i*4]-m[k+12], dy=_gb[i*4+1]-m[k+13], dz=_gb[i*4+2]-m[k+14], r=_gb[i*4+3], L=[m[k]*dx+m[k+1]*dy+m[k+2]*dz,m[k+4]*dx+m[k+5]*dy+m[k+6]*dz,m[k+8]*dx+m[k+9]*dy+m[k+10]*dz];
      for(let b=0;b<(rid?2:1);b++){ const B=GWB[b]; if(Math.abs(L[0]-B[0])>B[3]+r||Math.abs(L[1]-B[1])>B[4]+r||Math.abs(L[2]-B[2])>B[5]+r) continue;
        let best=1e9, ux=0, uz=0; for(let a=rid?1:0;a<3;a++){ const cx=m[k+a*4], cz=m[k+a*4+2], f=Math.hypot(cx,cz); if(f<0.5) continue; const u=L[a]-B[a], d=((B[3+a]+r)-Math.abs(u))/f; if(d<best){ best=d; ux=(u<0?-cx:cx)/f; uz=(u<0?-cz:cz)/f; } }
        if(best<1e9&&best>bd){ bd=best; bx=ux; bz=uz; } } }
    px+=bx*bd; pz+=bz*bd; } }
  { const p=Math.hypot(px,pz); if(S.p0<0) S.p0=t<0.1?p:0; const tol=S.p0*Math.max(0,1-t/0.35); if(p>0){ const k=Math.max(0,p-tol)/p; px*=k; pz*=k; } }   /* (the touch itself: the riding pictures hand the fall over with the two already in touch; the fall carries him off that, it is not pushed) */
  if(dt>0){ const h=Math.max(dt,1/120); let wx=px/h, wz=pz/h; const w=Math.hypot(wx,wz); if(w>6){ wx*=6/w; wz*=6/w; } const ex=wx-S.vx, ez=wz-S.vz, e=Math.hypot(ex,ez), A=150*dt; if(e>A){ S.vx+=ex*A/e; S.vz+=ez*A/e; } else { S.vx=wx; S.vz=wz; }
    let mx=S.vx*dt, mz=S.vz*dt; const o=Math.hypot(S.x+mx,S.z+mz); if(o>1.2){ const k=1.2/o; mx=(S.x+mx)*k-S.x; mz=(S.z+mz)*k-S.z; S.vx=S.vz=0; } S.x+=mx; S.z+=mz; sh(mx,mz); } }
function bodyOut(J,gy){ let d=0;
  for(let k=0;k<TRK.length;k++){ const e=TRK[k]; qv3(J,e[0],e[2],e[3],e[4],_tv); const x=J[e[1]]+_tv[0], y=J[e[1]+1]+_tv[1], z=J[e[1]+2]+_tv[2], g=gy(x,z)-(y-e[5]); if(g>d) d=g; }
  qv3(J,10,0.008,0.27,0,_tn); const nx=J[7]+_tn[0], ny=J[8]+_tn[1], nz=J[9]+_tn[2]; qv3(J,14,0.010,0.212,0,_tv); let g=gy(nx+_tv[0],nz+_tv[2])-(ny+_tv[1]-0.146); if(g>d) d=g;
  if(d>0.002) for(let k=0;k<10;k++) J[P3J[k]+1]+=d;
  return d; }
export function bikeMat(P,b,t,m){
  const W=P.world||(P.world=IDW); W.map(b.dd,b.lat,_o); const px=_o.px, pz=_o.pz, gy=_o.py, th=_o.th, q=b.q; let yB=b.y+(gy-P.gnd(b.dd,b.lat)), qx=q[0], qy=q[1], qz=q[2], qw=q[3], roll=b.roll;
  if(b.lift>0){ const wf=W.map(b.dd+WB2,b.lat,_w).py, wr=W.map(b.dd-WB2,b.lat,_w).py, e=b.lift; roll=b.klean+b.kroll+P.end.roll*(1-e); turnYZX(_q2,0,b.klean+b.kroll,P.side*0.18,Math.atan2(wf-wr,2*WB2)+b.kpitch); const s=qx*_q2[0]+qy*_q2[1]+qz*_q2[2]+qw*_q2[3]<0?-1:1; qx=qx*(1-e)+_q2[0]*e*s; qy=qy*(1-e)+_q2[1]*e*s; qz=qz*(1-e)+_q2[2]*e*s; qw=qw*(1-e)+_q2[3]*e*s; const l=1/Math.sqrt(qx*qx+qy*qy+qz*qz+qw*qw); qx*=l; qy*=l; qz*=l; qw*=l;
    const up=(wf+wr)/2; if(e<1){ _q2[4]=qx; _q2[5]=qy; _q2[6]=qz; _q2[7]=qw; const d1=setDown(P,_q2,4,b.dd,b.lat), d=d1+(yB-d1)*(1-sst(0,0.40,e)); yB=d+(up-d)*sst(0.75,1,e); } else yB=up; }   /* (from how deep it lay in the dirt: no hop as he begins to lift) */
  /* into the world: turned with the track's heading there */
  const sn=Math.sin(-th/2), cn=Math.cos(th/2), x=cn*qx+sn*qz, yy=cn*qy+sn*qw, z=cn*qz-sn*qx, w=cn*qw-sn*qy;
  m[0]=1-2*(yy*yy+z*z); m[1]=2*(x*yy+w*z); m[2]=2*(x*z-w*yy); m[3]=0; m[4]=2*(x*yy-w*z); m[5]=1-2*(x*x+z*z); m[6]=2*(yy*z+w*x); m[7]=0; m[8]=2*(x*z+w*yy); m[9]=2*(yy*z-w*x); m[10]=1-2*(x*x+yy*yy); m[11]=0; m[12]=px; m[13]=yB; m[14]=pz; m[15]=1; { const d=bikeOut(W,m); if(d>0){ m[13]+=d; } }
  _pb.gy=gy; _pb.th=th; _pb.roll=roll; return m; }
export const bikeAtNow=_pb;   /* (of the last bikeMat: the dirt's height under it, the track's heading there, its whole roll) */
/* (2026-12-27) HE LOOKS as he lies there: his head comes a little off the dirt (its top turned up to 17 degrees) and he looks round once, to one side and the other, then lays it down again before he gets up (only a lie of 0.8 s or more; none while he stirs) */
function look(P,t,t0,t1,J){ const a=t0+0.3, b=Math.min(t1-0.2,a+1.8); if(b-a<0.5) return; const s=sst(a,a+0.4,t)*(1-sst(b-0.45,b,t)); if(s<=0) return;
  const x=J[14], y=J[15], z=J[16], w=J[17], ux=2*(x*y-w*z), uy=1-2*(x*x+z*z), uz=2*(y*z+w*x), hl=Math.hypot(ux,uz); if(hl<1e-3) return;
  const th=Math.min(0.30*s,Math.atan2(hl,uy)), sn=Math.sin(th/2)/hl, rx=-uz*sn, rz=ux*sn, rw=Math.cos(th/2);   /* (the turn that takes the top of his head towards the sky: lying on his back he lifts his chin to his chest, on his front he lifts his face, on his side he lifts his ear) */
  const qx=rw*x+rx*w-rz*y, qy=rw*y+rz*x-rx*z, qz=rw*z+rx*y+rz*w, qw=rw*w-rx*x-rz*z;   /* (r * q: r turns him in the world) */
  const be=0.42*s*Math.sin(2*PI*(t-a)/(b-a))*(P.kh<0.5?1:-1), sy=Math.sin(be/2), cy=Math.cos(be/2);   /* (then about his own neck: to one side and the other) */
  J[14]=qx*cy-qz*sy; J[15]=qy*cy+qw*sy; J[16]=qz*cy+qx*sy; J[17]=qw*cy-qy*sy; }
/* sample the sequence at t. Returns a reused object {b: bikeState, r: the rider {mode "fall"|"lie"|"rise"|"walk"|"lift"|"stand"|"kick"|"ride", dd, lat (his place in the fall's frame), hy (his hips over the dirt)}, J: his drawn joints in the world (not in "kick" and "ride")}; m = the bike's matrix, filled */
export function sample(P,L,t,m){
  const b=bikeState(P,L,t,_s.b), r=_s.r, out=L.end>=1e8, J=_s.J, W=P.world||(P.world=IDW); r.mode="fall"; r.ksw=0; r.ks=0; r.kf=0; r.kh=0; r.kb=0; r.kfoot=0; r.kseat=0; r.kleft=0; r.kgl=0; r.kbl=0; r.kn=0;
  if(!out&&t>=L.t4&&t<L.t6){ r.mode="kick"; kickFill(P,L,t,r,b); } else if(!out&&t>=L.t6) r.mode="ride";
  bikeMat(P,b,t,m);
  const H=P.hand, sp=H&&H.dn>0&&t<0.2?H.dn*(1-sst(0,0.2,t)):0; b.cmp=sp; if(sp>0) m[13]-=sp;   /* (THE SPRINGS as he goes down: the frame starts as low as the riding picture had it, its forks and shock as far in (b.cmp, drawn by the view), and both come out as his weight leaves the pegs; the wheels stay where the falling bike has them) */
  if(r.mode==="kick"){ const st=sst(0,0.35,r.ksw), xL=0.02-0.12*st, zL=-0.62+0.38*st; r.kgy=W.gy?W.gy(m[12]+m[0]*xL+m[8]*zL,m[14]+m[2]*xL+m[10]*zL):null; }   /* (the dirt under his LEFT boot, which stands beside the bike: r3d-rider-pose.js poseKick plants it there) */
  if(r.mode==="kick"||r.mode==="ride"){ r.dd=b.dd; r.lat=b.lat; r.hy=1; return _s; }
  if(t<=P.rest||!P.ready){ simAt(P.S,t,_Jf); W.map(_Jf[0],_Jf[2],_o); mapJ(_Jf,_o,_Jf[0],_Jf[2],P.gnd(_Jf[0],_Jf[2]),J); if(sp>0) for(let k=0;k<10;k++) J[P3J[k]+1]-=sp; giveWay(P,t,J,1.0); if(W.gy){ bodyOut(J,W.gy); keepAbove(J,W.gy); } r.dd=_Jf[0]; r.lat=_Jf[2]; r.hy=J[1]-_o.py; return _s; }
  if(t<L.t1){ r.mode="lie"; lieAt(P,t,P.rest,L.t1,J); let st=false; if(!out&&L.t1-P.rest>2.4){ /* (a longer lie: he stirs, gets an elbow under him, sinks back once: 2026-12-26) */ const u=(t-P.rest-0.7)/Math.min(1.9,L.t1-P.rest-1.0); if(u>0&&u<1){ riseAt(P,Math.pow(Math.sin(PI*u),2)*0.5*P.G.uA,J,t); st=true; } } if(!st) look(P,t,P.rest,L.t1,J); }
  else if(t<L.t2){ r.mode="rise"; riseAt(P,(t-L.t1)/(L.t2-L.t1),J,t); }
  else { if(!P.W||P.Wk!==P._lk) plan2(P,L,out); if(t<L.t3){ r.mode="walk"; walkAt(P,t,J,false); } else if(out){ r.mode="stand"; walkAt(P,t,J,true); } else { r.mode="lift"; liftAt(P,t,m,J); }
    const H=r.mode==="lift"?P.h3:P.h2, tb=r.mode==="lift"?L.t3:L.t2; if(H&&H.tb===tb&&t>=tb&&t<tb+XB) mixJ(H.J,0,J,0,sst(tb,tb+XB,t),J); }
  if(r.mode!=="lift") giveWay(P,t,J,r.mode==="walk"?(t>L.t3-0.6?0.12:0.45):r.mode==="stand"?0.45:1e9);   /* (lying and getting up he stays where he was knocked to; walking, he goes back onto his path) */
  keepAbove(J,W.gy); if(r.mode==="rise") keepJ(P,"h2",L.t2,t,J); else if(r.mode==="walk"&&!out) keepJ(P,"h3",L.t3,t,J);   /* (nothing of him in the dirt: r3d-getup.js) */
  { const dx=J[0]-P.wx, dz=J[2]-P.wz, c=Math.cos(P.wth), n=Math.sin(P.wth); r.dd=P.rdd+dx*c+dz*n; r.lat=P.rll-dx*n+dz*c; r.hy=J[1]-W.gy(J[0],J[2]); }
  return _s;
}
/* the walk and the lift, when the times are known */
function plan2(P,L,out){
  const W=P.world, st=L.st, sev=P.sev, G=P.G, hurt={arm:st.hold&&(P.hurt.av>2.2||sev>0.72)?P.hurt.arm:0,leg:st.hold&&P.hurt.lv>2.6?P.hurt.leg:0}, bm=(t,m)=>bikeMat(P,bikeState(P,L,t,_sb),t,m);
  if(out){ W.map(P.ex,P.ez,_o); const e=[_o.px,_o.pz], a=[G.st[0],G.st[1]], hd=Math.atan2(e[1]-a[1],e[0]-a[0]), d=[Math.cos(hd),Math.sin(hd)]; P.look=null; planWalk(P,[a,e],{f:[[e[0]+d[1]*0.13,e[1]-d[0]*0.13],[e[0]-d[1]*0.13,e[1]+d[0]*0.13]],h:hd},{t0:L.w0,t1:L.w1,step:0.62,jog:0,hurt:hurt}); }
  else { const pa=pathOf(P), pts=[[G.st[0],G.st[1]]]; for(let i=1;i<pa.v.length;i++){ const a=pa.v[i-1], b=pa.v[i], n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/0.8)); for(let k=1;k<=n;k++){ W.map(a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n,_o); pts.push([_o.px,_o.pz]); } }
    const zl=zlOf(P.end.roll), end=endStance(P,bm,L.t3,zl); P.away=sst(0.3,1.1,P.end.roll); if(pts.length<2) pts.push([pts[0][0]+0.01,pts[0][1]]); { const q=pts[pts.length-1]; q[0]=(end.f[0][0]+end.f[1][0])/2; q[1]=(end.f[0][1]+end.f[1][1])/2; } W.map(P.slideEnd,P.latEnd,_o); P.look=Math.atan2(_o.pz-G.st[1],_o.px-G.st[0]);
    planWalk(P,pts,end,{t0:L.w0,t1:L.w1,step:clamp(0.42+0.22*pa.len/Math.max(0.3,L.w1-L.w0),Math.min(st.step,0.55),1.15),jog:Math.max(st.jog,sst(1.7,2.8,pa.len/Math.max(0.3,L.w1-L.w0))),hurt:hurt,bend:0.21,
      /* (2026-12-26, the CEO: nobody stands there and looks: as soon as he is up he looks for his bike, he goes to it bent forward, and bends over it before he takes hold) */
      mod:(C,t)=>{ const a=sst(L.w1-0.25,L.w1+0.3,t)*(1-sst(L.t3-0.3,L.t3,t)), b=sst(L.t2,L.t2+0.25,t)*(1-sst(L.w0-0.1,L.w0+0.4,t)); C[4]+=0.22*a+0.05*b; C[7]+=0.52*a+0.16*b; C[10]+=0.42*a+0.05*b; C[9]+=0.38*a*Math.sin((t-L.w1)*3.1)+0.5*b*Math.sin((t-L.t2)*3.4); }}); planLift(P,bm,L.t3,L.t4,zl); }
  P.Wk=P._lk; }
