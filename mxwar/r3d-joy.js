/* MOTOCROSS WAR 3D - EVERY WINNER HIS OWN WAY (number 31, the user, 2026-12-26: "Each winner celebrates different. Because every rider is different. Don't make the ending the same ... it's the same wave, it's the same wheelie, it's the same over the
   head ... Every rider reacts different to different circumstances"). VIEW ONLY: places, times, results and saved races never read this file.
   WHAT HE DOES is made up of single real movements: over the last jump (nothing at all, one hand off, both off, both feet off, a whip, a huge one, can-can, nac-nac, heel clicker, superman), on the way (before the line when he is far ahead, right after
   it, after the trick: ACTS below), a wheelie of four kinds, or he STOPS (a doughnut, the back wheel spinning, a bow, hands on the helmet, hung over the bars, both arms to the stands), and a few things on his lap of honour.
   WHO AND HOW decide (choose()): the man (r3d-riding.js: quiet or a showman, aggressive, smooth, how he whips it; Jeremy McGrath's nac-nac from 1993 on, Rick Johnson's feet off, Jett Lawrence's burnouts), the year (no nac-nac before 1993, no superman
   before 1998, no heel clicker before 1990), and HOW HE WON: a heat (a nod), a title, his first win, back from a fall or from far behind, by half a bike length, over the man he has bad blood with, by a mile, one more of many, at home.
   Seeded by the race, so the TV and a replay show the same; never what the last two winners did nor what he did himself last time (KEEP: a short list on the device, one line a race).
   The second and third and the others: homeAct(): most of them do nothing at all.
   createJoy(o) -> J: watch(tm, ct), begin(S, tm), over(t, clear), mode(have), air(t, clear), wheel(), stop(), commit(), tick(dt, c), state(i, r, st), ground(i, hd), info(). The poses: TRK.joy (k 20 and up: r3d-rider-pose.js gesture()), airPose() (r3d-finish.js).
   Nothing is allocated per frame. */
import {clamp,sstep} from "./r3d-util.js";
import {TRK} from "./r3d-rider-pose.js";
import {styleOf,digit,manOf} from "./r3d-riding.js";
const GL=typeof window!=="undefined"?window:globalThis, PI=Math.PI, TAU=PI*2, lerp=(a,b,t)=>a+(b-a)*t;

/* ================ THE MOVEMENTS on the ground. n the pose's number, e how big a feeling it is (0 a nod .. 3 he explodes), d its seconds, h hands off the bars, q 1: a quiet man does it too, w 1: only for a showman, st how he sits (0) or stands (1),
   on: where it fits (w on the way at race pace, a after the trick, p before the line, h on the lap of honour) ================ */
export const ACTS={
  fist:   {n:44,e:1.5,d:2.2,h:1,on:"wah"},  punch:  {n:20,e:2.0,d:1.6,h:1,q:1,on:"wap"},     both:   {n:21,e:2.8,d:2.2,h:2,st:1,on:"ap"},   point:  {n:22,e:1.4,d:2.6,h:1,q:1,st:0.6,on:"wah"},
  helmet: {n:23,e:1.0,d:1.9,h:1,q:1,on:"wah"},  tank:   {n:24,e:1.7,d:1.7,h:1,q:1,st:0,on:"wa"}, wings:  {n:25,e:2.2,d:2.8,h:2,st:1,on:"ah"},  nod:    {n:26,e:0.2,d:2.6,h:0,q:1,st:0,on:"wah"},
  shake:  {n:27,e:0.8,d:2.6,h:0,q:1,st:0,on:"wa"},   belief: {n:28,e:2.6,d:3.0,h:2,st:0,on:"a"},    hang:   {n:29,e:2.2,d:3.0,h:0,q:1,st:0,on:"a"},  bow:    {n:30,e:1.8,d:2.7,h:2,w:1,st:0,on:"a"},
  thumb:  {n:31,e:0.8,d:1.9,h:1,q:1,on:"wah"},   crowd:  {n:32,e:1.6,d:2.4,h:1,st:0.8,on:"wah"},  legs:   {n:35,e:1.9,d:2.0,h:0,st:0,on:"wah"},   surf:   {n:34,e:2.3,d:3.0,h:1,w:1,st:1,on:"a"},
  chest:  {n:36,e:1.8,d:1.8,h:1,on:"wa"},   ear:    {n:37,e:1.8,d:2.3,h:1,w:1,st:0.7,on:"wah"},   lasso:  {n:39,e:2.1,d:2.4,h:1,w:1,st:1,on:"wah"},  yes:    {n:41,e:1.9,d:1.7,h:1,q:1,st:0.3,on:"wap"},
  look:   {n:4, e:0.6,d:1.6,h:0,q:1,on:"p"},    tall:   {n:42,e:0.7,d:2.4,h:0,q:1,st:1,on:"wph"},   wave:   {n:1, e:0.9,d:2.4,h:1,on:"h"},    arm:    {n:3, e:0.3,d:2.0,h:1,q:1,on:"h"} };
/* over a jump: t the air he needs (s), c the height over the dirt (m), y the first year it was seen */
const AIR={ plain:{e:0.1,t:0,c:0,y:0,q:1}, onehand:{e:1.0,t:0.74,c:0.3,y:0,q:1}, nohand:{e:2.2,t:0.80,c:0.45,y:1975}, nofoot:{e:1.9,t:0.86,c:0.6,y:1978}, whip:{e:1.5,t:0.80,c:0.5,y:1990,q:1}, whipbig:{e:2.4,t:1.05,c:1.2,y:1993},
  cancan:{e:1.9,t:0.94,c:0.8,y:1985}, nac:{e:2.1,t:0.92,c:0.95,y:1993}, heel:{e:2.5,t:1.12,c:1.2,y:1984}, superman:{e:2.8,t:1.12,c:1.2,y:1998} };
const WHEEL={ short:{e:0.9,len:9,up:0.44}, long:{e:2.0,len:40,up:0.66}, hand:{e:2.3,len:24,up:0.60}, plainw:{e:1.4,len:20,up:0.56} };
/* he stops: d the seconds he stands there, act what his body does, turn: the bike turns under him */
const STOP={ donut:{e:2.4,d:4.3,turn:1,w0:1.3}, burn:{e:2.2,d:3.2,turn:2,w0:1.2}, bows:{e:1.9,d:3.0,act:"bow",w:1}, bel:{e:2.6,d:3.4,act:"belief"}, hung:{e:2.3,d:3.6,act:"hang",q:1}, arms:{e:2.2,d:3.0,act:"both"} };
const CLS={ heat:0.35, routine:0.8, far:1.6, plain:1.5, close:2.7, first:2.8, title:2.9, back:2.5, blood:2.3, home:2.2 };

/* ================ THE BODY (bike frame: +X forward, +Y up, +Z right; the pose's own pitch comes in and goes back out: more = further forward) ================ */
function arm(o,L,e,f,up,out,p0,p1){ const i=L?0:1, k=i*3, rt=L?-out:out; o.rel[i]=e; o.relS[i]=1; o.relT[k]=f; o.relT[k+1]=up*o.uy-rt*o.uz; o.relT[k+2]=up*o.uz+rt*o.uy; o.relP[k]=p0; o.relP[k+1]=p1; o.relP[k+2]=L?-1:1; }
function foot(o,i,e,bx,by,bz,x,y,z){ const u=(1-e)*(1-e), v=2*e*(1-e), w=e*e; o.foot[i]=u*o.foot[i]+v*bx+w*x; o.foot[i+1]=u*o.foot[i+1]+v*by+w*y; o.foot[i+2]=u*o.foot[i+2]+v*bz+w*z; }
TRK.joy=function(P,o,g,e,stand,pt){
  const t=g.t, k=g.k; let a, b;
  if(k===20){ /* one hard punch: the arm is cocked, then thrown up, held, let down */ a=sstep(0.34,0.46,t); b=1-sstep(1.0,1.5,t); a*=b; arm(o,true,e,lerp(-0.04,0.20,a),lerp(-0.06,0.56,a),lerp(0.19,0.05,a),-0.7,-0.6); pt=lerp(pt,0.46-0.24*a,e*0.8); P[1]+=0.05*a*e; o.hpitch-=0.16*a*e; o.yaw+=lerp(0.14,-0.10,a)*e; }
  else if(k===21){ /* both fists up in a V */ a=Math.abs(Math.sin(t*5.2))*0.05; arm(o,true,e,0.05,0.50+a,0.24,-0.3,0.1); arm(o,false,e,0.05,0.50+a,0.24,-0.3,0.1); pt=lerp(pt,0.10,e*0.9); o.hpitch-=0.26*e; P[1]+=0.04*e; }
  else if(k===22){ /* he points at the sky and looks up: still, no pumping */ arm(o,true,e,0.06,0.59,-0.02,-0.3,-0.1); pt=lerp(pt,0.20,e*0.8); o.hpitch-=0.52*e; }
  else if(k===23){ /* a finger to the helmet, two taps */ a=t>0.5&&t<1.5?Math.abs(Math.sin((t-0.5)*TAU)):0; arm(o,true,e,0.10,0.23,0.02+0.09*a,0.1,-0.35); pt=lerp(pt,0.30,e*0.7); o.hpitch+=0.10*e; o.hyaw+=0.12*e; }
  else if(k===24){ /* he slaps the tank: good girl */ a=Math.pow(Math.abs(Math.sin(t*5.4)),0.8); o.rel[0]=e; o.relS[0]=0; o.relT[0]=0.20+0.06*a; o.relT[1]=1.00+0.44*a; o.relT[2]=-0.14-0.16*a; o.relP[0]=-0.6; o.relP[1]=0.3; o.relP[2]=-1; pt=lerp(pt,0.52,e*0.8); o.hpitch+=0.24*e; o.hyaw+=0.10*e; }
  else if(k===25){ /* arms wide like a plane, tilting */ a=Math.sin(t*2.3)*0.5; arm(o,true,e,0.0,0.07+a*0.34,0.55,-0.4,-0.2); arm(o,false,e,0.0,0.07-a*0.34,0.55,-0.4,-0.2); o.roll+=a*0.36*e; pt=lerp(pt,0.14,e*0.9); o.hpitch-=0.10*e; P[1]+=0.03*e; }
  else if(k===26){ /* a slow nod, twice, and nothing else */ a=Math.sin(clamp(t-0.3,0,1.9)/0.95*PI); o.hpitch+=(0.06+0.42*a*a)*e; pt=lerp(pt,0.34,e*0.5); }
  else if(k===27){ /* he shakes his head */ o.hyaw+=0.52*Math.sin(t*4.4)*sstep(0.2,0.6,t)*e; o.hpitch+=0.34*e; pt=lerp(pt,0.40,e*0.5); }
  else if(k===28){ /* both hands on the helmet: he cannot believe it */ arm(o,true,e,0.05,0.35,-0.07,0.1,0.35); arm(o,false,e,0.05,0.35,-0.07,0.1,0.35); o.hyaw+=0.36*Math.sin(t*3.4)*sstep(0.5,0.9,t)*e; pt=lerp(pt,0.16+0.10*Math.sin(t*1.7),e*0.9); o.hpitch+=0.10*e; }
  else if(k===29){ /* he falls over the bars, spent: breathing */ pt=lerp(pt,1.10+0.035*Math.sin(t*5.6),e); o.hpitch+=1.05*e; P[0]+=0.03*e; P[1]-=0.02*e; }
  else if(k===30){ /* a bow to the stands, once, slowly */ a=sstep(0.55,1.15,t)*(1-sstep(1.75,2.35,t)); arm(o,true,e,lerp(0.02,-0.12,a),lerp(0.06,-0.05,a),0.53,-0.4,-0.3); arm(o,false,e,lerp(0.02,0.24,a),lerp(0.06,-0.28,a),lerp(0.53,-0.10,a),-0.4,-0.6); pt=lerp(pt,lerp(0.02,1.12,a),e); o.hpitch+=0.70*a*e; }
  else if(k===31){ /* a thumb up to somebody at the fence, held still */ arm(o,true,e,0.34,0.13,0.28,-0.2,-1.0); pt=lerp(pt,0.36,e*0.5); o.hyaw+=0.52*e; }
  else if(k===32){ /* "you, you and you": the arm goes along the stands */ a=sstep(0.3,1.7,t); arm(o,true,e,lerp(0.46,-0.16,a),0.17,lerp(0.32,0.55,a),-0.3,-0.4); o.hyaw+=lerp(0.35,1.0,a)*e; o.yaw+=0.22*a*e; pt=lerp(pt,0.24,e*0.8); }
  else if(k===34){ /* up on the seat with both boots, one hand on the bar, the other out */ foot(o,0,e,-0.10,0.95,-0.42,-0.02,1.10,-0.085); foot(o,3,e,-0.40,0.95,0.42,-0.30,1.10,0.085); P[0]=lerp(P[0],-0.26,e); P[1]=lerp(P[1],1.62,e); pt=lerp(pt,1.02,e); a=Math.sin(t*3.1)*0.05; arm(o,true,e,-0.24,0.40+a,0.36,-0.4,0.0); o.trk=e; o.kneeOut=lerp(o.kneeOut,0.8,e); o.kneeAim*=1-e; }
  else if(k===35){ /* both legs off the pegs, straight out */ a=Math.sin(t*3.3)*0.04; foot(o,0,e,-0.02,0.50,-0.45,0.20,0.62+a,-0.70); foot(o,3,e,-0.02,0.50,0.45,0.20,0.62-a,0.70); o.trk=e; o.kneeAim*=1-e; o.kneeOut=lerp(o.kneeOut,0.9,e); o.toe[0]=lerp(o.toe[0],-0.4,e); o.toe[1]=lerp(o.toe[1],-0.4,e); pt=lerp(pt,0.16,e*0.7); o.hpitch-=0.08*e; }
  else if(k===36){ /* a fist on his own chest */ a=Math.pow(Math.abs(Math.sin(t*5.4)),0.8); arm(o,true,e,0.17+0.15*a,-0.15,-0.15+0.07*a,-0.3,-0.9); pt=lerp(pt,0.20,e*0.8); o.hpitch-=0.08*e; }
  else if(k===37){ /* a hand behind the ear: louder */ arm(o,true,e,0.03,0.25,0.06,-0.4,0.1); o.hyaw-=0.42*e; o.hroll=(o.hroll||0); o.roll-=0.16*e; o.yaw+=0.24*e; pt=lerp(pt,0.30,e*0.8); }
  else if(k===39){ /* the arm goes round over his head */ a=t*8.4; arm(o,true,e,0.05+0.15*Math.cos(a),0.51,0.05+0.15*Math.sin(a),-0.5,0.0); pt=lerp(pt,0.18,e*0.8); o.hpitch-=0.18*e; }
  else if(k===41){ /* "yes!": the elbow pulled back hard, twice */ a=t<0.95?sstep(0.42,0.54,t)*(1-sstep(0.72,0.92,t)):sstep(1.02,1.14,t); arm(o,true,e,lerp(0.30,0.02,a),lerp(0.16,-0.20,a),lerp(0.06,0.13,a),-1,-0.3); pt=lerp(pt,0.34+0.16*a,e*0.8); o.hpitch+=0.14*a*e; o.yaw+=0.16*a*e; }
  else if(k===44){ /* THE FIST PUMP: the fist goes up over the helmet, then is pulled down hard and driven back up, two or three times (the elbow folds, the forearm comes in), and stays up a moment before the hand goes back */
    const u=(t-0.32)/0.40, m=g.s>0?3:2, c=u>=0&&u<m?u-Math.floor(u):0; a=u>=0&&u<m?(c<0.30?sstep(0,0.30,c):1-sstep(0.30,1,c)):0;
    arm(o,true,e,lerp(0.04,0.13,a),lerp(0.57,0.27,a),lerp(0.10,0.21,a),-0.45,lerp(0.15,-0.55,a)); pt=lerp(pt,0.20+0.10*a,e*0.85); P[1]+=0.04*e; o.hpitch-=(0.22-0.12*a)*e; o.yaw+=0.10*a*e; }
  else if(k===42){ /* up on the pegs, tall, both hands on the bars, looking round */ pt=lerp(pt,0.12,e*0.7); o.hyaw+=0.60*Math.sin(t*1.9)*e; o.hpitch-=0.08*e; P[1]+=0.04*e; }
  return pt; };

/* the body in the air (r3d-finish.js TRK.fn): Q = {pp, pr, py: the pelvis' own pitch, roll, yaw}; s the side the lens is on */
export function airPose(k,P,o,e,s,Q){
  if(k==="onehand"){ /* the left hand flung back and out */ P[0]=lerp(P[0],-0.20,e); P[1]=lerp(P[1],1.12,e); o.pitch=lerp(o.pitch,0.22,e); o.rel[0]=e; o.relS[0]=0; o.relT[0]=-0.62; o.relT[1]=1.86; o.relT[2]=-0.62; o.relP[0]=-0.4; o.relP[1]=-0.1; o.relP[2]=-1; o.yaw=lerp(o.yaw,0.30,e); o.hyaw=lerp(o.hyaw,0.35,e); o.kneeAim=lerp(o.kneeAim,1,e); }
  else if(k==="nofoot"){ /* both boots off the pegs, the legs kicked out */ P[0]=lerp(P[0],-0.16,e); P[1]=lerp(P[1],1.16,e); Q.pp=lerp(Q.pp,-0.10,e); Q.pr*=1-e; o.pitch=lerp(o.pitch,0.42,e); foot(o,0,e,-0.15,0.62,-0.55,-0.30,0.86,-0.80); foot(o,3,e,-0.15,0.62,0.55,-0.30,0.86,0.80); o.kneeAim*=1-e; o.kneeOut=lerp(o.kneeOut,1.1,e); o.toe[0]=lerp(o.toe[0],0.7,e); o.toe[1]=lerp(o.toe[1],0.7,e); }
  else if(k==="cancan"){ /* one leg over the tank to the side of the lens */ const L=s>0, i=L?0:3; P[0]=lerp(P[0],-0.26,e); P[1]=lerp(P[1],1.20,e); P[2]=lerp(P[2],s*0.10,e); Q.pp=lerp(Q.pp,-0.22,e); Q.py=-s*0.28*e; Q.pr=lerp(Q.pr,s*0.12,e); o.pitch=lerp(o.pitch,0.30,e); o.hpitch=lerp(o.hpitch,-0.10,e); foot(o,i,e,0.30,1.70,-s*0.10,0.36,1.24,s*0.80); o.kneeAim=lerp(o.kneeAim,0.2,e); o.kneeU=0.5*e; o.toe[L?0:1]=lerp(o.toe[L?0:1],0.5,e); }
}
export const airBike=(k,A,e,s,c)=>{ if(k==="whip"){ const b=clamp(0.56+(c.t-0.62)*1.1,0.56,1)*clamp(0.84+(c.clr||0)*0.25,0.84,1)*AW.wd; A.roll=s*1.08*b*e; A.yaw=-s*0.62*b*AW.wy*e; A.pz=0.05*e; }   /* (a whip: how far he lays it is his own, AW.wd, and how far its tail swings out, AW.wy) */
  else if(k==="whipbig"){ const b=clamp((c.t-0.6)/0.5,0.8,1)*(0.5+0.5*AW.wd); A.roll=s*1.26*b*e; A.yaw=-s*0.86*b*AW.wy*e; A.pz=0.03*e; } else if(k==="nofoot"){ A.roll=s*0.62*e; A.yaw=-s*0.40*e; A.pz=0.05*e; } else if(k==="cancan"){ A.roll=s*0.20*e; A.yaw=-s*0.12*e; A.pz=0.09*e; } else if(k==="onehand"){ A.roll=s*0.24*e; A.yaw=-s*0.14*e; A.pz=0.05*e; } else return false; return true; };

/* ================ THE WHOLE TRICK IN THE AIR (r3d-finish.js TRK.fn hands it here; the winner only, while his trick is out). P the pelvis, Rp its frame, o the pose's targets (r3d-rider-pose.js), all in the bike's frame (+X forward, +Y up,
   +Z right); k = {k the trick, a how far out it is (0..1), x where in the flight he is (0 the lip, 1 the back wheel down), cs the side the lens is on, ro / yw the bike's own roll and yaw of the trick (rad)}.
   As a man's body can do it (the CEO: "physics and motion, the natural flow of things"): the BIKE is thrown and the MAN stays over it: in a whip the bike lies down under him while his chest and head stay up, his eyes on the
   landing (it was the whole man lying down with the bike). A hand lets go after the lip and is back on its grip by three quarters of the flight, a boot back on its peg a little after: both before the wheels touch (they came back at
   the touch-down). Each man his own way (AW, from begin(): how far he lays a whip and swings its tail, where his free arm goes, how he looks). Nothing is allocated. ================ */
export const AW={wd:1,wy:1,h:0.3,g:0.6,f:0.5};   /* (exported for the test bench) */
const R1=new Float64Array(9), R2=new Float64Array(9), R3=new Float64Array(9);
function mm(A,B,O){ for(let r=0;r<3;r++) for(let c=0;c<3;c++) O[r*3+c]=A[r*3]*B[c]+A[r*3+1]*B[3+c]+A[r*3+2]*B[6+c]; }
function frame(Rp,pitch,roll,yaw){ let c=Math.cos(-pitch), s=Math.sin(-pitch); R1[0]=c; R1[1]=-s; R1[2]=0; R1[3]=s; R1[4]=c; R1[5]=0; R1[6]=0; R1[7]=0; R1[8]=1; c=Math.cos(roll); s=Math.sin(roll); R2[0]=1; R2[1]=0; R2[2]=0; R2[3]=0; R2[4]=c; R2[5]=-s; R2[6]=0; R2[7]=s; R2[8]=c; mm(R2,R1,R3);
  c=Math.cos(yaw); s=Math.sin(yaw); R1[0]=c; R1[1]=0; R1[2]=s; R1[3]=0; R1[4]=1; R1[5]=0; R1[6]=-s; R1[7]=0; R1[8]=c; mm(R1,R3,Rp); }
/* a hand off its grip: e how far, (x, y, z) where: from his own shoulder (sh) or in the bike's frame; (a, b, c) the elbow's way */
function free(o,L,e,sh,x,y,z,a,b,c){ const i=L?0:1, j=i*3; o.rel[i]=e; o.relS[i]=sh?1:0; o.relT[j]=x; o.relT[j+1]=y; o.relT[j+2]=z; o.relP[j]=a; o.relP[j+1]=b; o.relP[j+2]=c; }
export function airTrick(P,Rp,o,k){
  const e=k.a; if(!(e>0.0005)) return false; const w=k.k, s=k.cs||1, x=k.x, kx=x!=null&&x===x;
  /* the hands' time and the boots' time in the flight (an old caller without x: the trick's own) */
  const h=kx?Math.min(1,sstep(0.05,0.24,x)*(1-sstep(0.52,0.74,x))*1.0):e, l=kx?sstep(0.06,0.30,x)*(1-sstep(0.56,0.80,x)):e;
  let pp=o.pitch*(o.pvS||0.28), pr=o.roll*0.30, py=0; o.trk=e;
  if(w==="whip"||w==="whipbig"){ const ro=k.ro||0, yw=k.yw||0, big=w==="whipbig";
    /* the world's up as the laid-down bike sees it: the chest comes back toward it, the head further (the eyes nearly level); the hips go over to the high side and up: the legs push the bike away under him */
    const T=-ro*(big?0.52:0.58); pr=pr*(1-e)+T*0.40; o.roll=o.roll*(1-e)+T*0.86; o.hroll=(o.hroll||0)*(1-e)-ro*0.30;
    P[1]+=0.05*e; P[2]-=Math.sin(ro)*0.09;
    /* his chest stays square to where he flies, the head looks at the landing (the bike's nose turned away under him) */
    o.yaw-=yw*0.42; o.hyaw-=yw*0.55; py=-yw*0.12; o.hpitch+=0.10*e*sstep(0.35,0.7,kx?x:0.5);
    o.kneeAim=lerp(o.kneeAim,0.6,e); }
  else if(w==="onehand"){ /* the left hand (the right one keeps the gas): his own way, straight back and out, out and up to the people, or up to the sky; the chest turns after it a little */
    const v=AW.h, L=AW.f<0.3||s<0, z=L?-1:1; P[1]+=0.04*e;   /* (the hand on the lens's side, as most do it for the people there; a few always the left: the right keeps the gas) */
    if(v<0.45) free(o,L,h,1,-0.40,0.05,0.47*z,-0.30,-0.40,z); else if(v<0.8) free(o,L,h,1,-0.12,0.30,0.54*z,-0.20,-0.30,z); else free(o,L,h,1,-0.06,0.58,0.20*z,-0.35,0.10,z);
    o.yaw-=0.16*h*z; o.hyaw-=(v<0.45?0.10:0.30)*h*z; o.hpitch-=(v<0.8?0.06:0.20)*h; o.kneeAim=lerp(o.kneeAim,1,e); }
  else if(w==="nohand"){ /* both hands off: the knees hold the tank, he sits up straight; the arms wide out to the sides, or up in a V, or back like wings; and both back on the grips before he lands */
    const v=AW.g; P[0]=lerp(P[0],-0.30,e); P[1]=lerp(P[1],1.10,e); P[2]=lerp(P[2],0,e); pp=lerp(pp,-0.10,e); pr*=1-e; o.pitch=lerp(o.pitch,0.04,h); o.roll*=1-0.6*e; o.hpitch-=0.14*h;
    if(v<0.5){ free(o,true,h,1,-0.06,0.12,-0.60,-0.30,-0.45,-1); free(o,false,h,1,-0.06,0.12,0.60,-0.30,-0.45,1); }
    else if(v<0.8){ free(o,true,h,1,-0.10,0.52,-0.30,-0.35,0.05,-1); free(o,false,h,1,-0.10,0.52,0.30,-0.35,0.05,1); }
    else { free(o,true,h,1,-0.36,0.16,-0.48,-0.55,-0.25,-1); free(o,false,h,1,-0.36,0.16,0.48,-0.55,-0.25,1); }
    o.kneeAim=lerp(o.kneeAim,1,e); o.kneeOut=lerp(o.kneeOut,0.06,e); }
  else if(w==="nofoot"){ /* both boots off the pegs, the legs kicked out wide and a little back; the arms pull him over the bars; the boots find the pegs again */
    P[0]=lerp(P[0],-0.16,e); P[1]=lerp(P[1],1.16,e); pp=lerp(pp,-0.10,e); pr*=1-e; o.pitch=lerp(o.pitch,0.42,e);
    foot(o,0,l,-0.15,0.62,-0.55,-0.30,0.86,-0.80); foot(o,3,l,-0.15,0.62,0.55,-0.30,0.86,0.80); o.kneeAim*=1-l; o.kneeOut=lerp(o.kneeOut,1.1,l); o.toe[0]=lerp(o.toe[0],0.7,l); o.toe[1]=lerp(o.toe[1],0.7,l); }
  else if(w==="cancan"){ /* one leg over the tank to the side of the lens and out, then back over */
    const L=s>0, i=L?0:3; P[0]=lerp(P[0],-0.26,e); P[1]=lerp(P[1],1.20,e); P[2]=lerp(P[2],s*0.10,e); pp=lerp(pp,-0.22,e); py=-s*0.28*e; pr=lerp(pr,s*0.12,e); o.pitch=lerp(o.pitch,0.30,e); o.hpitch=lerp(o.hpitch,-0.10,e);
    foot(o,i,l,0.30,1.70,-s*0.10,0.36,1.24,s*0.80); o.kneeAim=lerp(o.kneeAim,0.2,l); o.kneeU=0.5*l; o.toe[L?0:1]=lerp(o.toe[L?0:1],0.5,l); }
  else if(w==="nac"){ /* the nac-nac: one leg over the back of the seat to the far side, the body turned to the people, the head over the shoulder */
    const L=s>0, i=L?0:3, j=L?0:1; P[0]=lerp(P[0],-0.36,e); P[1]=lerp(P[1],1.26,e); P[2]=lerp(P[2],s*0.17,e); pp=lerp(pp,0.62,e); pr=lerp(pr,-s*0.32,e); py=s*0.75*e; o.pitch=lerp(o.pitch,0.72,e); o.roll=lerp(o.roll,s*0.22,e); o.hpitch=lerp(o.hpitch,-0.85,e); o.hyaw=lerp(o.hyaw,-s*0.55,e); o.yaw=lerp(o.yaw,-s*0.45,e);
    foot(o,i,l,-1.20,2.00,-s*0.42,-0.86,1.04,s*0.72); o.kneeAim=lerp(o.kneeAim,0.25,l); o.kneeB=0.5*l; o.toe[j]=lerp(o.toe[j],0.75,l); }
  else if(w==="heel"){ /* the heel clicker: both boots up and forward over the arms, the heels knocked together in front of the plate, the body back */
    P[0]=lerp(P[0],-0.20,e); P[1]=lerp(P[1],1.14,e); P[2]=lerp(P[2],0,e); pp=lerp(pp,-0.30,e); pr*=1-e; o.pitch=lerp(o.pitch,0.12,e); o.roll*=1-0.7*e; o.hpitch=lerp(o.hpitch,0.14,e);
    const c=1-0.05*Math.sin(clamp((l-0.8)*5,0,1)*PI); foot(o,0,l,0.36,1.02,-0.92,0.50,1.50,-0.075*c); foot(o,3,l,0.36,1.02,0.92,0.50,1.50,0.075*c); o.kneeAim*=1-l; o.kneeOut=lerp(o.kneeOut,1.5,l); o.kneeB=0.55*l; o.kneeU=0.35*l; o.toe[0]=lerp(o.toe[0],-0.55,l); o.toe[1]=lerp(o.toe[1],-0.55,l); o.toeOut=lerp(o.toeOut,0.1,l); }
  else if(w==="superman"){ /* the body out behind the bike, the hands on the bars, the boots off the back */
    P[0]=lerp(P[0],-0.68,e); P[1]=lerp(P[1],1.60,e); P[2]=lerp(P[2],0,e); pp=lerp(pp,1.22,e); pr*=1-e; o.pitch=lerp(o.pitch,0.26,e); o.roll*=1-e; o.hpitch=lerp(o.hpitch,-1.02,e);
    foot(o,0,l,-0.80,0.98,-0.62,-1.50,1.70,-0.10); foot(o,3,l,-0.80,0.98,0.62,-1.50,1.70,0.10); o.kneeAim*=1-l; o.kneeB=0.9*l; o.kneeU=-0.9*l; o.toe[0]=lerp(o.toe[0],1.15,l); o.toe[1]=lerp(o.toe[1],1.15,l); }
  else if(w!=="plain") { o.trk=0; return false; }
  frame(Rp,pp,pr,py); return true; }

/* ================ what the last winners did: one line a race on this device, the last 40 ================ */
const KEEP="bg_mxwar_joy", MEM={l:null};
function mem(){ if(MEM.l) return MEM.l; let l=null; try{ l=JSON.parse(GL.localStorage.getItem(KEEP)||"null"); }catch(e){ l=null; } MEM.l=Array.isArray(l)?l.filter(x=>x&&typeof x.k==="string"&&Array.isArray(x.a)):[]; return MEM.l; }
function keep(k,n,a,m){ const l=mem(), i=l.findIndex(x=>x.k===k), v={k:k,n:n,a:a,m:m}; if(i>=0) l[i]=v; else l.push(v); while(l.length>40) l.shift(); try{ GL.localStorage.setItem(KEEP,JSON.stringify(l)); }catch(e){} }

const SMALL={heat:1,semi:1,qual:1,lcq:1}, OK_=(a,b)=>a.indexOf(b)>=0;
/* how he won: read from the race's record and the season (nothing is written there) */
export function howWon(q){
  const s=q.season, id=q.id, wins=[]; let titled=false, home=false, blood=false;
  if(s){ const add=r=>{ if(r&&r.res&&r.res.length&&!SMALL[r.kind]) wins.push(r.res[0]); }; (s.results||[]).forEach(R=>(R.races||[]).forEach(add)); if(s.round) (s.round.races||[]).forEach(add);
    const cal=s.cal&&s.cal[Math.min(s.ri||0,s.cal.length-1)]||{}; if(q.man&&q.man.home&&q.man.home===cal.state) home=true;
    try{ if(!SMALL[q.kind]&&s.cal&&s.round){ const last=s.round.races.filter(r=>!SMALL[r.kind]).pop(), P=s.pts||{}, left=s.cal.slice((s.ri||0)+1).filter(c=>c.title!==false).length; if(last&&last.key===s.rkey){ let b=0; for(const x in P) if(x!==id&&P[x]>b) b=P[x]; const mine=P[id]||0; if(mine>0&&(s.ri||0)>=3&&mine+25-b-(left?0:22)>26*left) titled=true; } } }catch(e){}
    try{ const RV=GL.MXWar&&GL.MXWar.Rivals; if(RV&&RV.on(s)&&q.next){ const p=RV.pair(s,id,q.next); if(p&&RV.heat(p)>=0.45&&RV.kindOf(p)==="blood") blood=true; } }catch(e){} }
  let streak=0; for(let i=wins.length-1;i>=0&&wins[i]===id;i--) streak++; const had=wins.indexOf(id)>=0;
  const R=s&&s.riders&&s.riders[id]||{}, first=!!s&&!had&&(R.kind==="human"?wins.length>=1:wins.length>=3&&!(R.realWins>0));
  if(q.kind==="lcq") return {c:"close",streak}; if(SMALL[q.kind]) return {c:"heat",streak};
  const c=titled?"title":first?"first":q.fell?"back":blood?"blood":q.gap<0.9?"close":q.worst>=9?"back":streak>=3?"routine":q.gap>7?"far":home?"home":streak>=2&&q.gap>3?"routine":"plain"; return {c,streak,home}; }

export function createJoy(o){
  const V=o.view, Co=()=>GL.MXWar.Course, worst=new Int16Array(64), G={k:0,e:0,t:0,s:1,rx:1,hon:0}, GR={roll:0,yaw:0,x:0,z:0,on:false}, A={k:"",a:null,t:0,d:0,e:0,off:false,slot:""};
  let S=null, W=null, P=null, wT=-1e9, z=0, cal=0, H=null, stopT=-1, tq=0, hs=0.9, fi=0;
  const rn=()=>{ z=(z+0x6D2B79F5)>>>0; let x=Math.imul(z^(z>>>15),z|1); x^=x+Math.imul(x^(x>>>7),x|61); return ((x^(x>>>14))>>>0)/4294967296; };
  const near=(e,E)=>Math.exp(-(e-E)*(e-E)/0.62);
  function pick(L){ let s=0; for(const x of L) s+=x[1]; if(!(s>0)) return L.length?L[0][0]:""; let u=rn()*s; for(const x of L){ u-=x[1]; if(u<=0) return x[0]; } return L[L.length-1][0]; }
  const old=(k,m)=>{ let q=1; if(W.near.indexOf(k)>=0) q*=0.004; if(W.own.indexOf(k)>=0) q*=0.02; if(W.far.indexOf(k)>=0) q*=0.45; return q*(m||1); };
  function reset(){ back(); S=null; W=null; P=null; H=null; stopT=-1; A.k=""; A.a=null; A.e=0; G.k=0; G.e=0; GR.on=false; worst.fill(0); wT=-1e9; }
  /* the race, once a second from the second lap on: how far back was each man? */
  function watch(tm,ct){ if(ct-wT<1000&&ct>=wT) return; wT=ct; const rs=V.rs; for(let i=0;i<rs.length&&i<64;i++){ const r=rs[i]; if(r.mpr>1&&r.cr<900&&r.cr>worst[i]) worst[i]=r.cr; } }

  /* ---------------- 4.6 s before his flag: who is he, how does he win it ---------------- */
  function begin(S0,tm){
    S=S0; H=null; stopT=-1; A.k=""; A.a=null; A.e=0; GR.on=false; const i=S.w, r=V.rs[i], rc=o.rc()||{}, race=o.race()||{}, me=(race.riders||[]).find(x=>x.s===S.seat)||{}, name=me.name||"", man=manOf(name), sty=styleOf(name), year=race.year||2025, K=Co();
    let n2=-1, m2=-1e9; for(let q=0;q<V.rs.length;q++){ const x=V.rs[q]; if(q===i||x.gone||x.crash||x.mpr==null) continue; if(x.mpr>m2){ m2=x.mpr; n2=q; } } const gap=n2<0?99:Math.max(0,(r.mpr-m2)*tm.p), seat=rc.r&&rc.r[S.seat], sn=o.season(), id=seat?seat.id:null;
    const how=howWon({season:sn,id,kind:rc.kind||"main",next:n2>=0&&rc.r&&rc.r[V.rs[n2].seat]?rc.r[V.rs[n2].seat].id:null,gap,fell:!!(tm.r[S.seat]&&tm.r[S.seat].cr>0),worst:worst[i],man});
    const hm=K.hash("joy|"+(name||S.seat)), key=(sn?sn.sid+"|"+sn.ri+"|"+(sn.rkey||""):"")+"|"+o.key()+"|"+Math.round(tm.flag); z=K.hash(key+"|"+(name||S.seat))>>>0; for(let q=0;q<3;q++) rn();
    const show=man&&man.show||[2,3,3,4,2,3,5,3,2,4][hm%10], agg=digit(sty,0)||3+(hm>>>5)%6, L=mem(), at=L.findIndex(x=>x.k===key), B=at>=0?L.slice(0,at):L, big=B.filter(x=>x.m), mine=B.filter(x=>x.n===name).slice(-1).concat(big.filter(x=>x.n===name).slice(-1)), fl=x=>x.reduce((a,b)=>a.concat(b.a),[]);
    W={name,year,man,show,agg,smooth:digit(sty,1),whip:digit(sty,6),c:how.c,home:how.home,gap,key,E:clamp(CLS[how.c]+(show-3)*0.32+(rn()-0.5)*0.9,0,3.1),near:fl(B.slice(-2).concat(big.slice(-2))),own:fl(mine),far:fl(B.slice(-6,-2).concat(big.slice(-5,-2))),used:[],m:SMALL[rc.kind]?0:1}; P={pre:"",way:"",after:"",wheel:"",stop:"",hon:[],air:"",over:""}; const F=GL.__mxJoy; W.f=F||null; AW.wd=W.whip?0.80+0.045*W.whip:0.90+0.2*(((hm>>>4)%61)/61); AW.wy=0.85+0.3*(((hm>>>7)%53)/53); AW.h=((hm>>>3)%97)/97; AW.g=((hm>>>13)%89)/89; AW.f=((hm>>>19)%83)/83;   /* (the trick in the air, his own way: airTrick(), airBike()) */
    /* before the line: only the man who has it won, or one who has been waiting for this */
    if(how.c==="far"||how.c==="routine"&&gap>5||gap>9) P.pre=rn()<0.80?act("p",W.E):""; else if(gap>3.5&&rn()<0.35) P.pre=act("p",W.E); if(gap<1.6) P.pre="";
    P.way=W.c==="heat"&&rn()<0.45?"":act("w",W.E); hs=[0,0.9,0.9,0.4][(hm>>>9)&3]; if(F){ if(F.pre!=null) P.pre=F.pre; if(F.way!=null) P.way=F.way; } }
  /* a movement for a place: near to what he feels, right for the man, not what was just seen */
  function act(on,E){ const L=[]; for(const k in ACTS){ const a=ACTS[k]; if(!OK_(a.on,on)||W.used.indexOf(k)>=0||W.year<1978&&(k==="surf"||k==="ear"||k==="lasso")) continue; let w=near(a.e,E)*old(k); if(a.w&&W.show<4) w*=W.show===3?0.12:0; if(W.show<=2&&!a.q) w*=0.12; if(W.agg>=7&&(k==="punch"||k==="yes"||k==="chest")) w*=2; if(W.c==="home"&&(k==="crowd"||k==="ear"||k==="thumb")) w*=3; if(W.c==="blood"&&(k==="punch"||k==="look"||k==="ear")) w*=2.5; if((W.c==="first"||W.c==="back")&&(k==="belief"||k==="hang"||k==="shake")) w*=1.7; if(W.c==="title"&&(k==="both"||k==="point"||k==="hang"||k==="belief")) w*=2; if(w>1e-6) L.push([k,w]); }
    const k=pick(L); if(k) W.used.push(k); return k; }
  const LOW={whip:[0.66,0.30],onehand:[0.63,0.25]};   /* (the short finish-line jumps of some stadiums: a small whip, one hand off, fit there too) */
  const airList=(t,c,E,not,low)=>{ const L=[]; for(const k in AIR){ const a=AIR[k], q=low&&LOW[k]; if(t<(q?q[0]:a.t)||c<(q?q[1]:a.c)||W.year<a.y||k===not) continue; let w=near(a.e,E)*old(k); if(W.show<=2&&!a.q) w*=0.25; if(k==="nac"&&W.name==="Jeremy McGrath"||k==="nofoot"&&W.name==="Rick Johnson"||k==="whipbig"&&W.name==="James Stewart"||k==="cancan"&&W.name==="Damon Bradshaw"||k==="whip"&&W.name==="Ricky Carmichael") w=Math.max(w,0.05)*14;   /* (number 29, each looked up: McGrath's nac-nac, Johnson's feet off, Stewart's bike laid flat, Bradshaw's can-can that answered the nac-nac, Carmichael's whip) */ if(k==="whip"||k==="whipbig") w*=W.whip?0.4+W.whip*0.22:1; if(k==="plain") w*=W.c==="heat"?3:0.7; L.push([k,w]); } return L; };
  /* over the line itself, in front of the lens: a trick, always (the CEO, 2026-12-27: "You don't get to see the full bike trick at the finish line"), but not in a photo finish nor in every heat: "" = he just jumps it */
  function over(t,c){ if(W.f&&W.f.over!=null) return P.over=W.f.over; if(W.gap<0.35||W.c==="heat"&&rn()<0.25) return P.over=""; const L=airList(t,c,W.E,"plain",true), k=L.length?pick(L):""; if(k) W.used.push(k); return P.over=k; }
  /* what the track after the line allows: a jump {t, c}, a straight for a wheelie, a place to stop */
  function mode(h){ const F=W.f; if(F&&F.mode) return F.mode; const L=[], E=W.E, big=h.air?Math.min(1.6,0.5+h.air.t*0.7):0; if(h.air) L.push(["air",2.6*big*(W.c==="heat"?0.5:1)]); if(h.wheel) L.push(["wheel",(h.air?0.8:1.4)*(E<0.4?0.4:1)*(W.near.some(x=>WHEEL[x])?0.12:1)]);
    if(h.stop){ let w=3.8*sstep(0.9,2.3,E)*(W.gap<1.2?0.7:1)*(W.near.some(x=>STOP[x])?0.35:1); if(!h.air) w*=1.5; if(W.name==="Jett Lawrence") w*=2.2; if(W.c==="title"||W.c==="first") w*=1.9; L.push(["stop",w]); } L.push(["none",W.c==="heat"?3:W.c==="routine"?1.2:E<1.2?0.9:0.45]); return pick(L); }
  function air(t,c){ if(W.f&&W.f.air) return P.air=W.f.air; let L=airList(t,c,W.E,P.over); const M=L.filter(x=>x[0]!=="plain"); if(M.length) L=M; const k=pick(L)||"onehand"; W.used.push(k); return P.air=k; }
  function wheel(){ if(W.f&&W.f.wheel) return P.wheel=W.f.wheel; const L=[]; for(const k in WHEEL) L.push([k,near(WHEEL[k].e,W.E)*old(k)*(k==="long"&&W.smooth>=7?1.8:1)]); const k=pick(L); W.used.push(k); return P.wheel=k; }
  function stop(){ if(W.f&&W.f.stop) return P.stop=W.f.stop; const L=[]; for(const k in STOP){ const a=STOP[k]; if(a.w&&W.show<4) continue; let w=near(a.e,W.E)*old(k,a.w0)*(a.act?old(a.act):1); if(W.show<=2&&!a.q) w*=0.3; if(k==="burn"&&W.name==="Jett Lawrence") w=Math.max(w,0.05)*8; L.push([k,w]); } const k=pick(L); W.used.push(k); if(STOP[k].act) W.used.push(STOP[k].act); return P.stop=k; }
  /* the choice is made: what comes after the trick, what he does on his lap of honour; and it is written down for the winners after him */
  function commit(){ const F=W.f, E=W.E; if(P.stop){ P.after=""; } else P.after=rn()<(W.c==="heat"?0.35:E<0.8?0.55:0.92)?act("a",E+0.15):""; if(F&&F.after!=null) P.after=F.after; if(P.after&&P.after===P.way) P.after="";
    const n=W.c==="heat"?rn()<0.5?1:0:E<1?1:E<2?2:3; P.hon=[]; for(let q=0;q<n;q++){ const k=act("h",E*0.75); if(k) P.hon.push(k); } if(F&&F.hon) P.hon=F.hon; const a=[P.pre,P.over,P.way,P.air,P.wheel,P.stop,P.after,STOP[P.stop]&&STOP[P.stop].act].concat(P.hon).filter(Boolean); keep(W.key,W.name,a,W.m); hN=0; hT=2.5+4*rn(); }
  let hN=0, hT=3;

  /* ---------------- his clock. c = {fin: the finish show still has him, t (s from the flag), calm (s of road without a lip or a bend ahead), lean, air, ta (s since the trick was over, -1), tj (s to the trick), X, u, v} ---------------- */
  function play(k,slot,d){ const a=ACTS[k]; if(!a) return false; A.k=k; A.a=a; A.t=0; A.d=d||a.d; A.e=0; A.off=false; A.slot=slot; G.k=a.n; G.t=0; G.s=rn()<0.5?-1:1; return true; }
  function tick(dt,c){ if(!W||!P||!(dt>0)) return; if(dt>0.2) dt=0.2;
    if(A.k){ A.t+=dt; G.t=A.t; const need=A.a.h>1?0.34:A.a.h?0.30:0.12, bad=!A.halt&&(c.air||c.calm<need||(A.a.h>1?c.lean>0.30:c.lean>0.62)); if(bad) A.off=true; const on=!A.off&&A.t<A.d-0.34; A.e=clamp(A.e+(on?dt/(A.k==="surf"?0.55:0.30):-dt/(A.k==="surf"?0.45:0.30)),0,1); if(!on&&A.e<=0){ A.k=""; A.a=null; A.halt=false; G.k=0; } G.e=A.e; }
    else { G.e=0; G.k=0; A.halt=false; let k="", slot="", d=0; const room=q=>{ const a=ACTS[q]; return a&&!c.air&&c.calm>Math.min(1.5,a.d*0.6)&&c.lean<(a.h>1?0.22:0.45); };
      if(c.fin){ if(P.pre&&c.t>-2.6&&c.t<-0.9&&room(P.pre)){ k=P.pre; P.pre=""; slot="pre"; d=Math.min(ACTS[k].d,c.calm-0.2); } else if(P.way&&c.t>(c.open?c.lo?-clamp(W.gap-0.45,0.5,1.3):-0.5:0.30)&&(seen||c.t>1.8)&&c.tj>1.15&&room(P.way)&&!(c.lo&&Math.min(ACTS[P.way].d,c.calm-0.15,c.tE)<1.2)){ k=P.way; P.way=""; slot="way"; d=Math.min(ACTS[k].d,c.tj-0.35,c.calm-0.15,c.lo?c.tE:9); } else if(P.wheel==="hand"&&c.wheel&&c.X>0.20&&c.X<0.35&&!H){ k=W.agg>=7?"fist":W.show>=4?"crowd":"thumb"; H=1; slot="wheel"; d=1.7; A.halt=true; } }
      else if(P.stop&&stopT>=0){ const q=STOP[P.stop]; if(q.act&&stopT>0.15&&P.sd!==1){ P.sd=1; k=q.act; slot="stop"; d=q.d-0.2; A.halt=true; } }
      else if(P.way&&c.ta>(seen?0.25:3)&&c.ta<8&&!c.park&&room(P.way)){ k=P.way; P.way=""; slot="after"; d=Math.min(ACTS[k].d,c.calm+0.1); }   /* (the trick came too soon after the line: then he does it now) */
      else if(P.after&&c.ta>(seen?0.35:3)&&c.ta<9&&!holding()&&room(P.after)){ k=P.after; P.after=""; slot="after"; d=Math.min(ACTS[k].d,c.calm+0.1); }
      else if(c.u>6&&hN<P.hon.length&&!holding()){ if((hT-=dt)<0&&room(P.hon[hN])&&c.calm>1.6){ k=P.hon[hN++]; slot="honour"; hT=5+7*rn(); } }
      if(k&&!(d<0.75&&d>0)) play(k,slot,d); }
    if(stopT>=0&&P.stop){ stopT+=dt; if(stopT>STOP[P.stop].d){ stopT=-2; P.done=true; home(); } } }
  /* he stops: the place (metres after the line) belongs to r3d-exit.js, which brakes him into it; there() when he stands */
  let seen=false;   /* (is a lens on him that shows what he does? r3d-finish.js) */
  /* his mechanic runs out to him, the pit board up, and pats his back (only when the rider stands and does not turn the bike round). He is one of the men with a board (r3d-crew.js draws him): one nobody sees just now is put behind the blocks beside the place,
     as far out as there is a free way in, and stays there when the rider has gone; the next race puts him back */
  let mech=null; const M0={x:0,z:0,th:0};
  function send(){ const cr=V.world&&V.world.crew, C=V.C, q=STOP[P.stop]; back(); if(!cr||!cr.free||!q||q.turn) return; const K=Co(), f=K.frame(C,K.wrap(C,P.at),{}), sd=P.side||1, l=sd*Math.max(0,f.hw-1.6), c=Math.cos(f.th), s=Math.sin(f.th), at=(o,a)=>[f.x-s*o+c*a,f.z+c*o+s*a], T=at(l+sd*0.62,-0.98); let S0=null;
    for(const u of [9,7.5,6,5,4]){ for(const a of [-7,-5,-9,-3,0,3]){ const B=at(l+sd*u,a); if(cr.free(B[0],B[1],T[0],T[1])){ S0=B; break; } } if(S0) break; } if(!S0) return; for(const p of cr.people) if(p.k==="board"&&!p.job&&!(p.see>0)){ mech=p; break; } if(!mech) return; const p=mech; M0.x=p.x0; M0.z=p.z0; M0.th=p.th0; p.x=p.x0=S0[0]; p.z=p.z0=S0[1]; p.th=p.th0=Math.atan2(T[1]-S0[1],T[0]-S0[0]); p.yG=NaN; p.hop=0; p.v=0; p.run=1; p.mine=1; p.hid=0; p.tx=T[0]; p.tz=T[1]; p.wait=clamp(P.at/8.2+0.4-Math.hypot(T[0]-S0[0],T[1]-S0[1])/5,0.3,9); }
  function home(){ if(mech){ mech.run=0; mech.tx=mech.x0; mech.tz=mech.z0; mech.wait=0.6; } }
  function back(){ if(mech){ const p=mech; p.run=0; p.x=p.tx=p.x0=M0.x; p.z=p.tz=p.z0=M0.z; p.th=p.th0=M0.th; p.yG=NaN; mech=null; p.mine=0; } }
  function halt(x){ P.at=x; stopT=-1; P.done=false; P.sd=0; send(); } const holding=()=>!!(P&&P.stop&&P.at!=null&&!P.done); function there(){ if(stopT===-1&&holding()) stopT=0; }
  function giveUp(){ home(); if(P){ P.done=true; if(stopT>=0) stopT=-2; } }

  /* the bike under him while he stands: he turns it round its front wheel (toward the edge of the track: the others ride past on the other side), or lets the back wheel spin */
  function spin(){ if(!(stopT>=0)||!P||!P.stop) return 0; const q=STOP[P.stop], u=stopT/q.d; if(q.turn===1) return TAU*2*sstep(0.04,0.96,u)*(P.side||1); if(q.turn===2) return 0.46*Math.sin(u*TAU*2.5)*sstep(0.03,0.2,u)*(1-sstep(0.82,0.97,u)); return 0; }
  function ground(i,hd){ if(!S||i!==S.w||!(stopT>=0)||!P.stop) return null; const q=STOP[P.stop], u=stopT/q.d, env=sstep(0.0,0.10,u)*(1-sstep(0.88,1,u)), f=spin(), h=hd+f; GR.roll=0; GR.yaw=-f; let a=0.62, b=0.35;
    if(q.turn===1){ const s=P.side||1; GR.roll=s*0.50*env; const px=a*Math.cos(hd)-b*s*Math.sin(hd), pz=a*Math.sin(hd)+b*s*Math.cos(hd), qx=a*Math.cos(h)-b*s*Math.sin(h), qz=a*Math.sin(h)+b*s*Math.cos(h); GR.x=px-qx; GR.z=pz-qz; }
    else if(q.turn===2){ a=0.72; GR.roll=0.10*env*(P.side||1); GR.x=a*(Math.cos(hd)-Math.cos(h)); GR.z=a*(Math.sin(hd)-Math.sin(h)); }
    else { GR.roll=-0.085*env; GR.x=GR.z=0; } return GR; }
  function state(i,r,st){ if(!S||i!==S.w||!W) return; st.dig=0; if(st.trk&&st.trk.a>0.001) return;
    if(stopT>=0&&P.stop){ const q=STOP[P.stop], u=stopT/q.d, env=sstep(0,0.08,u)*(1-sstep(0.90,1,u)), s=q.turn?P.side||1:-1; st.dab=s*env; st.dabH=0.3; if(q.turn){ st.th+=spin(); st.throttle=Math.max(st.throttle||0,env); st.slip=Math.max(st.slip||0,env*0.95); st.roost=st.slip*8; st.dig=env*(q.turn===1?0.75:1); r.spinR+=env*(q.turn===1?0.5:0.8); if(q.turn===1) st.steer=clamp(-s*0.35*env,-0.6,0.6); } }
    if(A.k&&A.e>0.001){ st.trk=null; st.ges=G; st.toOK=false; if(A.a.st!=null&&!(stopT>=0)) st.stand=lerp(st.stand||0,A.a.st,Math.min(1,A.e*1.5)); } else if(st.ges&&st.ges!==G&&st.ges.k) st.ges=null; }
  return {reset,watch,begin,over,mode,air,wheel,stop,commit,tick,state,ground,halt,there,holding,giveUp,get at(){ return P?P.at:null; },set side(s){ if(P) P.side=s; },set seen(v){ seen=v; },get standing(){ return stopT>=0; },get acting(){ return A.k?A.slot:""; },get stand(){ return hs; },get e(){ return W?W.E:1; },get gap(){ return W?W.gap:0; },WHEEL,STOP,
    get way(){ return !!(P&&P.way); },get more(){ return !!(P&&(P.after||P.way)); },wheelOf:()=>P?WHEEL[P.wheel]||null:null,clear:()=>{ if(A.k){ A.off=true; } },
    info:()=>W?{c:W.c,name:W.name,show:W.show,E:+W.E.toFixed(2),gap:+W.gap.toFixed(2),plan:Object.assign({},P),now:A.k,slot:A.slot,e:+A.e.toFixed(2),stopT:+stopT.toFixed(2),year:W.year,mech:mech?+Math.hypot(mech.x-mech.tx,mech.z-mech.tz).toFixed(1):null}:null};
}

/* ================ THE OTHERS on their way home (r3d-exit.js gest): what the man of rank rk (0 = the winner) does next: [pose number, seconds] or null = nothing. Real life: most men look for the way out ================
   u 0..1 a seeded number, n how many things he has done already, sad: he lost a place at the end or fell, top: second or third */
export function homeAct(rk,u,v,n,sad){
  if(rk===1){ if(n===0) return u<0.26?[5,3.0]:u<0.46?[24,1.0]:u<0.64?[27,2.4]:u<0.76?[4,1.5]:u<0.86?[31,1.7]:null; return n===1&&v<0.35?(u<0.5?[3,1.8]:[7,3.2]):null; }
  if(rk===2){ if(n===0) return sad?(u<0.5?[5,3.0]:u<0.8?[27,2.3]:null):u<0.24?[26,2.3]:u<0.40?[41,1.6]:u<0.52?[2,1.5]:u<0.66?[31,1.7]:u<0.78?[24,1.3]:null; return n===1&&v<0.35?(u<0.5?[3,1.8]:[7,3.0]):null; }
  if(sad&&n===0) return u<0.42?[5,3.2]:u<0.66?[27,2.2]:u<0.78?[24,0.9]:null;
  if(n>1||v>(n?0.16:0.34)) return null;   /* (two men in three do nothing at all) */
  return u<0.34?[3,1.8]:u<0.62?[7,3.0]:u<0.76?[4,1.5]:u<0.84?[26,2.0]:u<0.92?[31,1.6]:rk<8?[1,1.6]:null; }
