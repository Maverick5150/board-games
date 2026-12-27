/* MOTOCROSS WAR 3D - EVERY RIDER HIS OWN RIDING STYLE (number 19; the CEO, 2026-12-23, brief 95: "Each rider must have their own way of racing and that can develop as the season progresses").
   VIEW ONLY. Where a rider is, how fast he goes, when he falls and every result stay the model's; this file says HOW HE LOOKS WHILE HE DOES IT, and it is the same man in every race (the old pose style came from the rider's seat index: the man on
   the gate's third place sat like that, whoever he was).
   THE TRAITS (0..1): ag aggression (attacks: elbows up and out, low over the bars, quick onto the pegs), sm smoothness (soaks up the track, little movement; the rest are looser), cn corner craft, wp whoops (high: skims them, hips back and light on the
   front; low: bounces through), sc how low he scrubs a jump, wh how he whips it, ft fitness late in a race, fl how often he is on the ground. From r3d-riding.js (what people who watched the real man wrote, number 29) where it holds a number;
   a man it has nothing about is seeded from his name, the same every time (the very formulas of r3d-lines.js: his line through a turn and his body in it come from one man). Derived: bd (how bold over a jump: he sinks deeper before it and flies
   lower over it, or stays tall and safe), ins (a diver, in and forward with the leg out early, or an outside railer, sat up on the outer edge with the elbows up), lo (loose or planted).
   DEVELOPMENT (season.js keeps it, G.sty): a small list of six steps from what happened to him in the races so far, at most +-0.15 each; traitsOf(name, dev) adds it. A young rider's steps are bigger (the caller says).
   poseStyle(T, name) -> the numbers r3d-rider-pose.js reads (rig.sty). Pure, no THREE; allocation only when a rider is made. */
import {styleOf,digit} from "./r3d-riding.js";
const cl=(x,a,b)=>x<a?a:x>b?b:x;
function fnv(s){ let h=2166136261>>>0; s=String(s||""); for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619)>>>0; } return h>>>0; }   /* (course.js hash: the same function) */
export const DEVK=["ag","sm","cn","wp","sc","ft"];   /* the six traits that develop (G.sty rows are in this order) */
const BASE=new Map();
/* the ERA (round 3): a man nobody wrote about rides like his time (before the nineties nobody scrubbed or whipped, the whoops were ridden seated and bouncing); only the numbers the table does not hold move. year 0 = no era. (styles.js: the same) */
const eraOf=y=>y>0?cl((y-1972)/53,0,1):1;
function base(name,year){
  const yb=year>0?Math.round(year/3):0, ck=name+"|"+yb; let B=BASE.get(ck); if(B) return B;
  const sty=styleOf(name), hm=fnv("man|"+(name||"")), q=n=>((hm>>>n)&255)/255, d=i=>digit(sty,i), e=year>0?eraOf(year):1;
  B={ag:d(0)?d(0)/10:0.30+0.5*q(3), sm:d(1)?d(1)/10:0.30+0.5*q(9), cn:d(4)?d(4)/10:(0.35+0.4*q(15))*(0.82+0.18*e), wp:d(3)?d(3)/10:0.15+(0.15+0.5*q(21))*(0.55+0.45*e), sc:d(5)?(d(5)-1)/9:q(1)*(0.12+0.88*e), wh:d(6)?(d(6)-1)/9:q(5)*(0.10+0.90*e), ft:d(7)?d(7)/10:0.3+0.5*q(11), fl:d(10)?d(10)/10:0.25+0.4*q(17), nz:q(23), real:!!sty, e};
  BASE.set(ck,B); return B;
}
function derive(T){
  T.bd=cl(0.50*T.sc+0.30*T.ag+0.20*T.fl,0,1);
  T.ins=cl(0.5+0.55*(T.ag-T.sm)+0.5*(T.nz-0.5),0,1);
  T.lo=cl(0.55*(1-T.sm)+0.25*T.fl+0.20*T.ag,0,1);
  return T;
}
/* the traits of a man at a time of the season; dev = [ag, sm, cn, wp, sc, ft] steps or null */
export function traitsOf(name,dev,year){
  const B=base(name||"",year), T={ag:B.ag,sm:B.sm,cn:B.cn,wp:B.wp,sc:B.sc,wh:B.wh,ft:B.ft,fl:B.fl,nz:B.nz,real:B.real,e:B.e,bd:0,ins:0,lo:0};
  if(dev) for(let i=0;i<DEVK.length;i++){ const k=DEVK[i], v=+dev[i]||0; if(v) T[k]=cl(T[k]+cl(v,-0.15,0.15),0,1); }
  return derive(T);
}
/* the pose numbers of rig.sty: a rider's own noise (his name) on top of what he is; the ranges are the old pose style's (r3d-rider-pose.js riderStyle), so no man is outside what the rig was tuned for */
export const SPREAD=1.35, SPREAD_REAL=1.85;
export function poseStyle(T,name,PT){
  const hm=fnv("pose|"+(name||"")), g=n=>((hm>>>n)&255)/255-0.5, h2=fnv("pose2|"+(name||"")), g2=n=>((h2>>>n)&255)/255-0.5, h3=fnv("pose3|"+(name||"")), g3=n=>((h3>>>n)&255)/255-0.5, sp=PT&&PT.sp!=null?PT.sp:1, bar=PT&&PT.bar!=null?PT.bar:0, fsk=PT&&PT.fsk!=null?PT.fsk:0.5;
  const K=T.real?SPREAD_REAL:SPREAD, ag=(T.ag-0.5)*K, sm=(T.sm-0.5)*K, wp=(T.wp-0.5)*K, ins=(T.ins-0.5)*K, bd=(T.bd-0.5)*K;   /* (round 2: the men the research wrote about ride further from the average than the field: 1.7 against 1.25 (round 1: 1.0 for all)) */
  const ev=(T.e!=null?T.e:1)-0.5;   /* the era (round 3): in the seventies a man sat taller and stiffer on a bike with little travel, today he is long over the front with his elbows up and out: 1978 does not ride like 2024 */
  /* (package 4: crouch and pitch about half as far apart as before: the men written about stood up to 22 cm lower with the chest 0.25 rad further over the bars, which folded their arms to 50 degrees with the shoulders at the grips' height) */
  return {flare:cl(1.0+0.55*ag+0.30*g(1)+0.14*ev,0.72,1.42), crouch:(-0.10*ag+0.04*g(2)-0.03*ev)*sp, pitch:(0.22*ag+0.10*g(3)+0.05*ev)*sp+bar, lag:cl(0.215-0.17*T.ag+0.10*g(4),0.05,0.22), head:0.10*g(5), up:cl(0.98+0.45*ag+0.20*g(6),0.82,1.32),
    hip:0.07*g(7)*sp, knee:0.10*g(8)*sp, absorb:cl(0.96+0.16*sm+0.10*wp+0.06*g(9),0.86,1.14), shift:cl(1.0-0.30*sm+0.15*g(10),0.8,1.25), bob:cl(1.0-0.45*sm+0.20*g(11),0.6,1.35), look:0.04+0.07*(g(12)+0.5), fwdSit:(0.03*ins+0.03*g(13))*fsk,
    /* number 19: the whoops (hips back, hips down), the turn (forward in it, sat up on the outer edge, the hips out, the leg out: how far, how fast), how loose he is, how deep he sinks before a jump and how low he flies over it */
    whB:cl(0.08+0.16*wp,0.0,0.2), whD:cl(0.045+0.08*wp,0,0.12), inF:cl(0.045+0.12*ins,0,0.12), sitK:cl(1.0-1.0*ins-0.3*ev,0.3,1.7), hbZ:cl(0.03-0.05*ins,0,0.06), legK:cl(0.95+0.75*ins,0.6,1.6), legQ:cl(0.8+0.9*ins,0.6,1.8), loose:cl(0.5+1.7*T.lo,0.5,2.2), pre:cl(0.7+0.8*T.bd,0.6,1.6), air:1, airH:cl(-0.22*bd,-0.08,0.08), airP:cl(0.34*bd,-0.14,0.14), tire:cl(1.1-T.ft,0.1,1),
    /* package 4 ("20 men at the start: not two alike"; a fresh look: "every rider has the same pose, the same on both sides: same upright back, same arm spread, same level head"): stO = how much more (or less) he stands than the
       model's middle values (the start straight's 0.75), rch = his arms' reach (m: an attacker is shorter, low over the bars with the elbows bent; a smooth man sits taller), eLR = one elbow hangs lower than the other (m, + = the left),
       hLk = where he looks (rad below the horizon), hRo = his head's own tilt, tro = his shoulders' own tilt (rad) */
    stO:cl(0.12*ag-0.06*sm+0.30*g2(0),-0.22,0.22), rch:cl(-0.022*ag+0.014*sm+0.05*g2(8),-0.05,0.02), eLR:0.04*g2(16), hLk:0.10*g2(24), hRo:0.10*g3(0), tro:0.05*g3(8)};   /* tire: how much of the late laps' tiredness shows on him (r3d-rider-pose.js st.tir: 0 .. 1 over the last half of a race) */
}
